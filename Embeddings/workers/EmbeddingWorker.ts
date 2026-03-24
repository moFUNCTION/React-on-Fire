/**
 * Web Worker for LaBSE Text Embeddings
 *
 * Runs text embedding calculations on a separate thread to prevent UI freezing.
 * Handles model loading, embedding generation, and similarity calculations.
 */

// Define types for better type safety
interface WorkerMessage {
  id: string;
  type: string;
  data?: any;
}

interface WorkerResponse {
  id: string;
  type: "success" | "error" | "progress";
  data: any;
}

let model: any = null;
let isLoading = false;
let loadError: string | null = null;
let transformersModule: any = null;

/**
 * Load the transformers library
 */
async function loadTransformersLibrary() {
  if (transformersModule) return transformersModule;

  try {
    console.log("Importing @xenova/transformers...");

    // Try dynamic import
    transformersModule = await import("@xenova/transformers");

    // Verify the module loaded correctly
    if (!transformersModule || !transformersModule.pipeline) {
      throw new Error("Transformers module did not load correctly");
    }

    console.log("Transformers library loaded successfully");
    return transformersModule;
  } catch (error: any) {
    console.error("Failed to load transformers library:", error);
    throw new Error(`Failed to import @xenova/transformers: ${error.message}`);
  }
}

/**
 * Load the LaBSE model from Hugging Face
 * Uses @xenova/transformers library
 */
async function loadModel() {
  if (model) return model;

  if (isLoading) {
    // Wait for loading to complete
    while (isLoading && !model && !loadError) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (loadError) throw new Error(loadError);
    return model;
  }

  isLoading = true;
  try {
    // Load transformers library first
    const transformers = await loadTransformersLibrary();
    const { pipeline, env } = transformers;

    console.log("Configuring transformers environment...");

    // Configure environment to use remote models only
    env.allowLocalModels = false;
    env.allowRemoteModels = true;
    env.useBrowserCache = true;

    // Configure WASM backend
    if (env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.wasmPaths =
        "https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/";
    }

    console.log("Loading LaBSE model from HuggingFace...");

    // Initialize feature extraction pipeline for embeddings
    model = await pipeline("feature-extraction", "Xenova/LaBSE", {
      local_files_only: false,
      revision: "main",
      quantized: true,
    });

    console.log("LaBSE model loaded successfully");
    isLoading = false;
    loadError = null;
    return model;
  } catch (error: any) {
    console.error("Failed to load model:", error);
    isLoading = false;
    loadError = error.message || String(error);
    model = null;
    transformersModule = null; // Reset module too

    let errorMsg = `Failed to load LaBSE model: ${error.message || String(error)}`;

    if (errorMsg.includes("registerBackend")) {
      errorMsg +=
        "\n\n⚠️ The transformers library is not loading correctly in the worker. " +
        "This usually means:\n" +
        "1. @xenova/transformers is not installed (run: npm install @xenova/transformers)\n" +
        "2. Your bundler is not configured to handle worker imports\n" +
        "3. The module is being loaded in an incompatible environment";
    } else if (
      errorMsg.includes("<!doctype") ||
      errorMsg.includes("is not valid JSON")
    ) {
      errorMsg +=
        "\n\n⚠️ Model files are being loaded from local dev server. Check your Vite/bundler config.";
    }

    throw new Error(errorMsg);
  }
}

/**
 * Convert embedding tensor to array format
 */
function tensorToArray(tensor: any): number[] {
  if (!tensor) {
    throw new Error("Tensor is null or undefined");
  }

  if (Array.isArray(tensor)) {
    if (Array.isArray(tensor[0])) {
      return tensor[0];
    }
    return tensor;
  }

  if (tensor.data) {
    return Array.from(tensor.data);
  }

  if (typeof tensor.tolist === "function") {
    const result = tensor.tolist();
    return Array.isArray(result[0]) ? result[0] : result;
  }

  if (typeof tensor.array === "function") {
    const result = tensor.array();
    return Array.isArray(result[0]) ? result[0] : result;
  }

  throw new Error("Unable to convert tensor to array");
}

/**
 * Generate embedding for a single text
 */
async function generateEmbedding(text: string): Promise<number[]> {
  const mdl = await loadModel();

  const cleanedText = text?.trim() || "";
  if (!cleanedText) {
    return new Array(768).fill(0);
  }

  try {
    const output = await mdl(cleanedText, {
      pooling: "mean",
      normalize: true,
    });

    return tensorToArray(output);
  } catch (error: any) {
    throw new Error(
      `Failed to generate embedding: ${error.message || String(error)}`,
    );
  }
}

/**
 * Generate embeddings for multiple texts
 */
async function generateBatchEmbeddings(
  texts: string[],
  onProgress?: (progress: number) => void,
): Promise<number[][]> {
  const mdl = await loadModel();

  if (!Array.isArray(texts)) {
    throw new Error("texts must be an array");
  }

  const embeddings: number[][] = [];
  const totalTexts = texts.length;

  if (totalTexts === 0) {
    return embeddings;
  }

  for (let i = 0; i < totalTexts; i++) {
    const cleanedText = texts[i]?.trim() || "";

    let embedding: number[];
    if (!cleanedText) {
      embedding = new Array(768).fill(0);
    } else {
      try {
        const output = await mdl(cleanedText, {
          pooling: "mean",
          normalize: true,
        });
        embedding = tensorToArray(output);
      } catch (error: any) {
        console.error(`Failed to generate embedding for text ${i}:`, error);
        embedding = new Array(768).fill(0);
      }
    }

    embeddings.push(embedding);

    if (onProgress && (i % 5 === 0 || i === totalTexts - 1)) {
      onProgress(Math.round(((i + 1) / totalTexts) * 100));
    }
  }

  return embeddings;
}

/**
 * Calculate cosine similarity between two embeddings
 */
function cosineSimilarity(embA: number[], embB: number[]): number {
  if (!Array.isArray(embA) || !Array.isArray(embB)) {
    throw new Error("Both embeddings must be arrays");
  }

  if (embA.length !== embB.length) {
    throw new Error(
      `Embeddings must have the same dimension (got ${embA.length} and ${embB.length})`,
    );
  }

  if (embA.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < embA.length; i++) {
    const a = embA[i] || 0;
    const b = embB[i] || 0;
    dotProduct += a * b;
    normA += a * a;
    normB += b * b;
  }

  normA = Math.sqrt(normA);
  normB = Math.sqrt(normB);

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (normA * normB);
}

/**
 * Calculate Euclidean distance between two embeddings
 */
function euclideanDistance(embA: number[], embB: number[]): number {
  if (!Array.isArray(embA) || !Array.isArray(embB)) {
    throw new Error("Both embeddings must be arrays");
  }

  if (embA.length !== embB.length) {
    throw new Error(
      `Embeddings must have the same dimension (got ${embA.length} and ${embB.length})`,
    );
  }

  let sum = 0;
  for (let i = 0; i < embA.length; i++) {
    const diff = (embA[i] || 0) - (embB[i] || 0);
    sum += diff * diff;
  }

  return Math.sqrt(sum);
}

/**
 * Calculate similarity matrix for batch embeddings
 */
function similarityMatrix(embeddings: number[][]): number[][] {
  if (!Array.isArray(embeddings)) {
    throw new Error("embeddings must be an array");
  }

  const matrix: number[][] = [];

  for (let i = 0; i < embeddings.length; i++) {
    matrix[i] = [];
    for (let j = 0; j < embeddings.length; j++) {
      matrix[i][j] = cosineSimilarity(embeddings[i], embeddings[j]);
    }
  }

  return matrix;
}

/**
 * Main message handler
 */
self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const { id, type, data } = event.data;

  if (!id || !type) {
    self.postMessage({
      id: id || "unknown",
      type: "error",
      data: {
        message: "Invalid message: id and type are required",
      },
    } as WorkerResponse);
    return;
  }

  try {
    let result: any;

    switch (type) {
      case "init": {
        await loadModel();
        result = { status: "ready", modelLoaded: true };
        break;
      }

      case "embed": {
        if (!data || typeof data.text !== "string") {
          throw new Error("text parameter is required and must be a string");
        }
        const { text } = data;
        result = await generateEmbedding(text);
        break;
      }

      case "embedBatch": {
        if (!data || !Array.isArray(data.texts)) {
          throw new Error("texts parameter is required and must be an array");
        }
        const { texts, reportProgress } = data;

        result = await generateBatchEmbeddings(
          texts,
          reportProgress
            ? (progress: number) => {
                self.postMessage({
                  id,
                  type: "progress",
                  data: { progress },
                } as WorkerResponse);
              }
            : undefined,
        );
        break;
      }

      case "similarity": {
        if (!data || !data.embA || !data.embB) {
          throw new Error("embA and embB parameters are required");
        }
        const { embA, embB } = data;
        result = cosineSimilarity(embA, embB);
        break;
      }

      case "similarityMatrix": {
        if (!data || !Array.isArray(data.embeddings)) {
          throw new Error(
            "embeddings parameter is required and must be an array",
          );
        }
        const { embeddings } = data;
        result = similarityMatrix(embeddings);
        break;
      }

      case "distance": {
        if (!data || !data.embA || !data.embB) {
          throw new Error("embA and embB parameters are required");
        }
        const { embA, embB } = data;
        result = euclideanDistance(embA, embB);
        break;
      }

      case "findMostSimilar": {
        if (!data || !data.embedding || !Array.isArray(data.embeddings)) {
          throw new Error("embedding and embeddings parameters are required");
        }
        const { embedding, embeddings, topK = 5 } = data;

        const similarities = embeddings.map((emb: number[], idx: number) => ({
          index: idx,
          similarity: cosineSimilarity(embedding, emb),
        }));

        similarities.sort(
          (
            a: { index: number; similarity: number },
            b: { index: number; similarity: number },
          ) => b.similarity - a.similarity,
        );
        result = similarities.slice(0, Math.max(1, topK));
        break;
      }

      case "clusterize": {
        if (!data || !Array.isArray(data.embeddings)) {
          throw new Error(
            "embeddings parameter is required and must be an array",
          );
        }
        const { embeddings, threshold = 0.7 } = data;
        const clusters: number[][] = [];
        const assigned = new Set<number>();

        for (let i = 0; i < embeddings.length; i++) {
          if (assigned.has(i)) continue;

          const cluster = [i];
          assigned.add(i);

          for (let j = i + 1; j < embeddings.length; j++) {
            if (assigned.has(j)) continue;

            const sim = cosineSimilarity(embeddings[i], embeddings[j]);
            if (sim >= threshold) {
              cluster.push(j);
              assigned.add(j);
            }
          }

          clusters.push(cluster);
        }

        result = clusters;
        break;
      }

      case "cleanup": {
        model = null;
        isLoading = false;
        loadError = null;
        transformersModule = null;
        result = { status: "cleaned" };
        break;
      }

      default:
        throw new Error(`Unknown message type: ${type}`);
    }

    self.postMessage({
      id,
      type: "success",
      data: result,
    } as WorkerResponse);
  } catch (error: any) {
    self.postMessage({
      id,
      type: "error",
      data: {
        message: error.message || String(error),
        stack: error.stack,
      },
    } as WorkerResponse);
  }
};

self.onerror = (error) => {
  console.error("Worker error:", error);
};

export {};
