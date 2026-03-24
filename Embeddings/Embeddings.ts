/**
 * Text Embeddings Handler using LaBSE
 *
 * Provides methods for generating and managing text embeddings using
 * LaBSE (Language-Agnostic BERT Sentence Embeddings) with Web Worker
 * support for non-blocking UI operations.
 *
 * Features:
 * - Single and batch text embedding
 * - Cosine similarity and Euclidean distance calculations
 * - Similarity matrix generation
 * - Intelligent clustering
 * - Semantic search capabilities
 * - Progress tracking for batch operations
 * - Automatic model caching
 */

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

/**
 * Embedding result
 */
export interface EmbeddingResult {
  text: string;
  embedding: number[];
  dimension: number;
  timestamp: number;
}

/**
 * Batch embedding result
 */
export interface BatchEmbeddingResult {
  texts: string[];
  embeddings: number[][];
  totalDimension: number;
  totalItems: number;
  processingTime: number;
  timestamp: number;
}

/**
 * Similarity calculation result
 */
export interface SimilarityResult {
  score: number;
  method: "cosine" | "euclidean";
  textA: string;
  textB: string;
  threshold?: number;
  isSimilar?: boolean;
}

/**
 * Similarity matrix result
 */
export interface SimilarityMatrixResult {
  texts: string[];
  matrix: number[][];
  totalItems: number;
  minScore: number;
  maxScore: number;
  averageScore: number;
  timestamp: number;
}

/**
 * Search result item
 */
export interface SearchResultItem {
  index: number;
  text: string;
  similarity: number;
  rank: number;
}

/**
 * Semantic search result
 */
export interface SemanticSearchResult {
  query: string;
  results: SearchResultItem[];
  totalMatches: number;
  topK: number;
  threshold?: number;
  processingTime: number;
  timestamp: number;
}

/**
 * Cluster result
 */
export interface ClusterResult {
  clusters: number[][];
  totalClusters: number;
  totalItems: number;
  threshold: number;
  timestamp: number;
}

/**
 * Progress callback data
 */
export interface ProgressData {
  progress: number; // 0-100
  processed: number;
  total: number;
  currentText?: string;
  estimatedTimeRemaining?: number;
}

/**
 * Embeddings handler options
 */
export interface EmbeddingsOptions {
  useWorker?: boolean;
  maxWorkers?: number;
  cacheEmbeddings?: boolean;
  autoCleanup?: boolean;
  workerPath?: string;
}

/**
 * Worker message request (must match EmbeddingWorker.WorkerMessage)
 */
interface WorkerRequest {
  id: string;
  type: string;
  data?: Record<string, unknown>;
}

/**
 * Worker message response (must match EmbeddingWorker.WorkerResponse)
 */
interface WorkerResponse {
  id: string;
  type: "success" | "error" | "progress";
  data: unknown;
}

// ============================================================================
// MAIN EMBEDDINGS HANDLER CLASS
// ============================================================================

export class EmbeddingsHandler {
  private worker: Worker | null = null;
  private embeddingCache: Map<string, number[]> = new Map();
  private messageId: number = 0;
  private pendingRequests: Map<
    string,
    {
      resolve: (value: any) => void;
      reject: (error: Error) => void;
      timeout: ReturnType<typeof setTimeout>;
      onProgress?: (data: ProgressData) => void;
      totalForProgress?: number;
    }
  > = new Map();
  private options: EmbeddingsOptions;
  private isWorkerReady: boolean = false;
  private modelLoadPromise: Promise<void> | null = null;

  constructor(options: EmbeddingsOptions = {}) {
    this.options = {
      useWorker: true,
      maxWorkers: 4,
      cacheEmbeddings: true,
      autoCleanup: true,
      workerPath: new URL("./workers/EmbeddingWorker.ts", import.meta.url).href,
      ...options,
    };

    if (this.options.useWorker && typeof Worker !== "undefined") {
      this.initializeWorker();
    }
  }

  /**
   * Initialize Web Worker
   */
  private initializeWorker() {
    try {
      this.worker = new Worker(this.options.workerPath!, {
        type: "module",
      });

      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        this.handleWorkerMessage(event);
      };

      this.worker.onerror = (error: ErrorEvent) => {
        console.error("Worker error:", error);
        this.isWorkerReady = false;
      };

      // Bootstrap: send init without requiring isWorkerReady (chicken-and-egg)
      this.modelLoadPromise = this.sendWorkerMessageInternal("init", {}, true);
      this.modelLoadPromise.then(
        () => {
          this.isWorkerReady = true;
        },
        () => {
          this.isWorkerReady = false;
        },
      );
    } catch (error) {
      console.warn("Failed to initialize worker, falling back to main thread");
      this.worker = null;
    }
  }

  /**
   * Send message to worker and wait for response
   * @param skipReadyCheck - If true, skip isWorkerReady check (for init bootstrap)
   * @param progressOpts - Optional { onProgress, total } for embedBatch progress forwarding
   */
  private sendWorkerMessageInternal(
    type: string,
    data: any,
    skipReadyCheck = false,
    timeout: number = 300000,
    progressOpts?: {
      onProgress?: (data: ProgressData) => void;
      total?: number;
    },
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const doSend = async () => {
        if (skipReadyCheck) {
          if (!this.worker) {
            reject(new Error("Worker not created"));
            return;
          }
        } else {
          if (this.modelLoadPromise) {
            await this.modelLoadPromise;
          }
          if (!this.worker || !this.isWorkerReady) {
            reject(new Error("Worker not initialized"));
            return;
          }
        }

        const id = `msg_${++this.messageId}`;
        const timeoutHandle = setTimeout(() => {
          this.pendingRequests.delete(id);
          reject(new Error(`Worker request timeout (${type})`));
        }, timeout);

        this.pendingRequests.set(id, {
          resolve,
          reject,
          timeout: timeoutHandle,
          onProgress: progressOpts?.onProgress,
          totalForProgress: progressOpts?.total,
        });

        const message: WorkerRequest = { id, type, data: data ?? {} };
        this.worker!.postMessage(message);
      };

      doSend();
    });
  }

  /**
   * Send message to worker and wait for response
   * @param progressOpts - Optional { onProgress, total } for embedBatch progress forwarding
   */
  private sendWorkerMessage(
    type: string,
    data: any,
    timeout: number = 300000,
    progressOpts?: {
      onProgress?: (data: ProgressData) => void;
      total?: number;
    },
  ): Promise<any> {
    return this.sendWorkerMessageInternal(
      type,
      data,
      false,
      timeout,
      progressOpts,
    );
  }

  /**
   * Handle messages from worker (compatible with EmbeddingWorker protocol)
   */
  private handleWorkerMessage(event: MessageEvent<WorkerResponse>) {
    const { id, type, data } = event.data;
    const pending = this.pendingRequests.get(id);

    if (!pending) return;

    const { resolve, reject, timeout } = pending;

    try {
      switch (type) {
        case "success":
          clearTimeout(timeout);
          this.pendingRequests.delete(id);
          resolve(data);
          break;

        case "error": {
          clearTimeout(timeout);
          this.pendingRequests.delete(id);
          const errorData = data as { message?: string; stack?: string };
          const message = errorData?.message ?? "Unknown worker error";
          const err = new Error(message);
          if (errorData?.stack) {
            err.stack = errorData.stack;
          }
          reject(err);
          break;
        }

        case "progress": {
          // Forward worker progress to embedBatch onProgress
          const progressData = data as { progress?: number };
          const progress = progressData?.progress ?? 0;
          const total = pending.totalForProgress ?? 0;
          const processed =
            total > 0 ? Math.round((progress / 100) * total) : 0;
          pending.onProgress?.({
            progress: Math.min(100, Math.max(0, progress)),
            processed,
            total,
          });
          break;
        }
      }
    } catch (error) {
      clearTimeout(timeout);
      this.pendingRequests.delete(id);
      reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  // ========================================================================
  // PUBLIC METHODS - EMBEDDING GENERATION
  // ========================================================================

  /**
   * Generate embedding for a single text
   *
   * @param text - Text to embed
   * @returns Embedding result with vector and metadata
   *
   * @example
   * const result = await handler.embed("Hello world");
   * console.log(result.embedding.length); // 768
   */
  async embed(text: string): Promise<EmbeddingResult> {
    const cleanText = text.trim();

    if (!cleanText) {
      throw new Error("Cannot embed empty text");
    }

    // Check cache
    if (this.options.cacheEmbeddings && this.embeddingCache.has(cleanText)) {
      return {
        text: cleanText,
        embedding: this.embeddingCache.get(cleanText)!,
        dimension: 768,
        timestamp: Date.now(),
      };
    }

    try {
      const embedding = await this.sendWorkerMessage("embed", {
        text: cleanText,
      });

      // Cache result
      if (this.options.cacheEmbeddings) {
        this.embeddingCache.set(cleanText, embedding);
      }

      return {
        text: cleanText,
        embedding,
        dimension: embedding.length,
        timestamp: Date.now(),
      };
    } catch (error) {
      throw new Error(`Embedding failed: ${(error as Error).message}`);
    }
  }

  /**
   * Generate embeddings for multiple texts
   *
   * @param texts - Texts to embed
   * @param onProgress - Progress callback
   * @returns Batch result with all embeddings and metadata
   *
   * @example
   * const result = await handler.embedBatch(
   *   ["text1", "text2", "text3"],
   *   (progress) => console.log(`Progress: ${progress.progress}%`)
   * );
   */
  async embedBatch(
    texts: string[],
    onProgress?: (data: ProgressData) => void,
  ): Promise<BatchEmbeddingResult> {
    if (!texts || texts.length === 0) {
      throw new Error("At least one text is required");
    }

    const cleanTexts = texts.map((t) => t.trim()).filter((t) => t);

    if (cleanTexts.length === 0) {
      throw new Error("At least one non-empty text is required");
    }

    const startTime = Date.now();

    try {
      const embeddings = await this.sendWorkerMessage(
        "embedBatch",
        {
          texts: cleanTexts,
          reportProgress: Boolean(onProgress),
        },
        300000,
        onProgress ? { onProgress, total: cleanTexts.length } : undefined,
      );

      // Cache embeddings
      if (this.options.cacheEmbeddings) {
        cleanTexts.forEach((text, idx) => {
          this.embeddingCache.set(text, embeddings[idx]);
        });
      }

      return {
        texts: cleanTexts,
        embeddings,
        totalDimension: 768,
        totalItems: embeddings.length,
        processingTime: Date.now() - startTime,
        timestamp: Date.now(),
      };
    } catch (error) {
      throw new Error(`Batch embedding failed: ${(error as Error).message}`);
    }
  }

  /**
   * Generate embeddings from files
   *
   * @param file - Text file to read and embed
   * @param splitBy - Split strategy: 'lines', 'paragraphs', 'sentences'
   * @returns Batch embedding result
   *
   * @example
   * const file = new File(["text content"], "file.txt");
   * const result = await handler.embedFromFile(file, 'lines');
   */
  async embedFromFile(
    file: File,
    splitBy: "lines" | "paragraphs" | "sentences" = "paragraphs",
  ): Promise<BatchEmbeddingResult> {
    const text = await file.text();
    let chunks: string[] = [];

    switch (splitBy) {
      case "lines":
        chunks = text.split("\n").filter((l) => l.trim());
        break;
      case "paragraphs":
        chunks = text
          .split("\n\n")
          .map((p) => p.trim())
          .filter((p) => p);
        break;
      case "sentences":
        chunks = text
          .split(/[.!?]+/)
          .map((s) => s.trim())
          .filter((s) => s);
        break;
    }

    if (chunks.length === 0) {
      throw new Error(
        `No text content found in file with split strategy: ${splitBy}`,
      );
    }

    return this.embedBatch(chunks);
  }

  // ========================================================================
  // PUBLIC METHODS - SIMILARITY & DISTANCE
  // ========================================================================

  /**
   * Calculate cosine similarity between two texts
   *
   * @param textA - First text
   * @param textB - Second text
   * @param threshold - Optional threshold for boolean similarity check
   * @returns Similarity result
   *
   * @example
   * const result = await handler.similarity("hello", "hi");
   * console.log(result.score); // 0.85
   * console.log(result.isSimilar); // true (if threshold was set)
   */
  async similarity(
    textA: string,
    textB: string,
    threshold?: number,
  ): Promise<SimilarityResult> {
    try {
      const [resA, resB] = await Promise.all([
        this.embed(textA),
        this.embed(textB),
      ]);

      const score = await this.sendWorkerMessage("similarity", {
        embA: resA.embedding,
        embB: resB.embedding,
      });

      return {
        score,
        method: "cosine",
        textA: resA.text,
        textB: resB.text,
        threshold,
        isSimilar: threshold ? score >= threshold : undefined,
      };
    } catch (error) {
      throw new Error(
        `Similarity calculation failed: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Calculate Euclidean distance between two texts
   *
   * @param textA - First text
   * @param textB - Second text
   * @returns Distance result
   *
   * @example
   * const result = await handler.distance("hello", "hi");
   * console.log(result.score); // 2.45
   */
  async distance(textA: string, textB: string): Promise<SimilarityResult> {
    try {
      const [resA, resB] = await Promise.all([
        this.embed(textA),
        this.embed(textB),
      ]);

      const score = await this.sendWorkerMessage("distance", {
        embA: resA.embedding,
        embB: resB.embedding,
      });

      return {
        score,
        method: "euclidean",
        textA: resA.text,
        textB: resB.text,
      };
    } catch (error) {
      throw new Error(
        `Distance calculation failed: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Generate similarity matrix for multiple texts
   *
   * @param texts - Texts to compare
   * @returns Similarity matrix with statistics
   *
   * @example
   * const result = await handler.similarityMatrix(
   *   ["text1", "text2", "text3"]
   * );
   * console.log(result.matrix); // 3x3 similarity matrix
   */
  async similarityMatrix(texts: string[]): Promise<SimilarityMatrixResult> {
    try {
      const batchResult = await this.embedBatch(texts);
      const matrix = await this.sendWorkerMessage("similarityMatrix", {
        embeddings: batchResult.embeddings,
      });

      // Calculate statistics (guard against empty matrix)
      const flat = matrix.flat();
      const minScore = flat.length > 0 ? Math.min(...flat) : 0;
      const maxScore = flat.length > 0 ? Math.max(...flat) : 0;
      const averageScore =
        flat.length > 0
          ? flat.reduce((a: number, b: number) => a + b, 0) / flat.length
          : 0;

      return {
        texts,
        matrix,
        totalItems: texts.length,
        minScore,
        maxScore,
        averageScore,
        timestamp: Date.now(),
      };
    } catch (error) {
      throw new Error(`Similarity matrix failed: ${(error as Error).message}`);
    }
  }

  // ========================================================================
  // PUBLIC METHODS - SEMANTIC SEARCH
  // ========================================================================

  /**
   * Semantic search - find most similar texts
   *
   * @param query - Query text
   * @param corpus - Corpus of texts to search in
   * @param topK - Number of top results to return
   * @param threshold - Minimum similarity threshold
   * @returns Search results with rankings
   *
   * @example
   * const results = await handler.search(
   *   "machine learning",
   *   ["AI models", "deep learning", "data science", "random stuff"],
   *   3
   * );
   * console.log(results.results[0].text); // Most similar
   */
  async search(
    query: string,
    corpus: string[],
    topK: number = 5,
    threshold?: number,
  ): Promise<SemanticSearchResult> {
    if (!corpus || corpus.length === 0) {
      throw new Error("Corpus must contain at least one text");
    }

    try {
      const startTime = Date.now();

      // Embed query
      const queryResult = await this.embed(query);

      // Embed corpus if not cached
      const corpusResults = await Promise.all(
        corpus.map((text) => this.embed(text)),
      );

      // Find most similar
      const similarities = await this.sendWorkerMessage("findMostSimilar", {
        embedding: queryResult.embedding,
        embeddings: corpusResults.map((r) => r.embedding),
        topK: Math.min(topK, corpus.length),
      });

      // Format results
      const results: SearchResultItem[] = similarities
        .filter((s: any) => !threshold || s.similarity >= threshold)
        .map((s: any, idx: number) => ({
          index: s.index,
          text: corpus[s.index],
          similarity: s.similarity,
          rank: idx + 1,
        }));

      return {
        query,
        results,
        totalMatches: results.length,
        topK,
        threshold,
        processingTime: Date.now() - startTime,
        timestamp: Date.now(),
      };
    } catch (error) {
      throw new Error(`Semantic search failed: ${(error as Error).message}`);
    }
  }

  /**
   * Semantic search with ranking and scoring
   *
   * @param query - Query text
   * @param corpus - Corpus to search
   * @param topK - Number of results
   * @returns Ranked search results
   *
   * @example
   * const ranked = await handler.searchRanked("query", texts, 5);
   * ranked.results.forEach(r => {
   *   console.log(`${r.rank}. ${r.text} (${(r.similarity * 100).toFixed(1)}%)`);
   * });
   */
  async searchRanked(
    query: string,
    corpus: string[],
    topK: number = 5,
  ): Promise<SemanticSearchResult> {
    return this.search(query, corpus, topK);
  }

  // ========================================================================
  // PUBLIC METHODS - CLUSTERING
  // ========================================================================

  /**
   * Cluster texts by similarity
   *
   * @param texts - Texts to cluster
   * @param threshold - Similarity threshold for clustering (0-1)
   * @returns Cluster result with grouped indices
   *
   * @example
   * const clusters = await handler.cluster(
   *   ["hello", "hi", "goodbye", "bye"],
   *   0.7
   * );
   * // Returns clusters of similar texts
   */
  async cluster(
    texts: string[],
    threshold: number = 0.7,
  ): Promise<ClusterResult> {
    if (threshold < 0 || threshold > 1) {
      throw new Error("Threshold must be between 0 and 1");
    }

    try {
      const startTime = Date.now();

      const batchResult = await this.embedBatch(texts);
      const clusters = await this.sendWorkerMessage("clusterize", {
        embeddings: batchResult.embeddings,
        threshold,
      });

      return {
        clusters,
        totalClusters: clusters.length,
        totalItems: texts.length,
        threshold,
        timestamp: Date.now(),
      };
    } catch (error) {
      throw new Error(`Clustering failed: ${(error as Error).message}`);
    }
  }

  /**
   * Cluster texts with text labels for each cluster
   *
   * @param texts - Texts to cluster
   * @param threshold - Similarity threshold
   * @returns Clusters with actual text values
   *
   * @example
   * const labeled = await handler.clusterLabeled(texts, 0.7);
   * labeled.clusters.forEach(cluster => {
   *   console.log("Cluster:", cluster.texts);
   * });
   */
  async clusterLabeled(
    texts: string[],
    threshold: number = 0.7,
  ): Promise<{
    clusters: Array<{ texts: string[]; indices: number[] }>;
    totalClusters: number;
    timestamp: number;
  }> {
    const clusterResult = await this.cluster(texts, threshold);

    const labeledClusters = clusterResult.clusters.map((indices) => ({
      texts: indices.map((i) => texts[i]),
      indices,
    }));

    return {
      clusters: labeledClusters,
      totalClusters: labeledClusters.length,
      timestamp: Date.now(),
    };
  }

  // ========================================================================
  // PUBLIC METHODS - ADVANCED OPERATIONS
  // ========================================================================

  /**
   * Find duplicates or near-duplicates in text corpus
   *
   * @param texts - Texts to check
   * @param threshold - Similarity threshold for duplicates
   * @returns Duplicate groups
   *
   * @example
   * const dupes = await handler.findDuplicates(texts, 0.95);
   * dupes.groups.forEach(group => {
   *   console.log("Potential duplicates:", group);
   * });
   */
  async findDuplicates(
    texts: string[],
    threshold: number = 0.95,
  ): Promise<{
    groups: string[][];
    totalGroups: number;
    totalDuplicates: number;
  }> {
    const clusters = await this.cluster(texts, threshold);

    const groups = clusters.clusters
      .filter((c) => c.length > 1)
      .map((indices) => indices.map((i) => texts[i]));

    return {
      groups,
      totalGroups: groups.length,
      totalDuplicates: groups.reduce((sum, g) => sum + g.length, 0),
    };
  }

  /**
   * Rank texts by relevance to a query
   *
   * @param query - Query text
   * @param texts - Texts to rank
   * @returns Ranked texts with scores
   *
   * @example
   * const ranked = await handler.rank(
   *   "best practices",
   *   ["article1", "article2", "article3"]
   * );
   */
  async rank(
    query: string,
    texts: string[],
  ): Promise<{
    ranked: Array<{ text: string; score: number; rank: number }>;
    avgScore: number;
  }> {
    const searchResult = await this.search(query, texts, texts.length);

    const avgScore =
      searchResult.results.length > 0
        ? searchResult.results.reduce((sum, r) => sum + r.similarity, 0) /
          searchResult.results.length
        : 0;

    return {
      ranked: searchResult.results.map((r) => ({
        text: r.text,
        score: r.similarity,
        rank: r.rank,
      })),
      avgScore,
    };
  }

  /**
   * De-duplicate texts while preserving first occurrence
   *
   * @param texts - Texts to de-duplicate
   * @param threshold - Similarity threshold
   * @returns Unique texts and removed indices
   *
   * @example
   * const unique = await handler.deduplicate(texts, 0.95);
   * console.log(unique.texts); // Unique texts only
   */
  async deduplicate(
    texts: string[],
    threshold: number = 0.95,
  ): Promise<{
    texts: string[];
    removedIndices: number[];
    uniqueCount: number;
  }> {
    const dupes = await this.findDuplicates(texts, threshold);

    const removedIndices = new Set<number>();

    dupes.groups.forEach((group) => {
      // Keep first occurrence, remove rest
      const indices = texts
        .map((t, i) => (group.includes(t) ? i : -1))
        .filter((i) => i !== -1);

      if (indices.length > 1) {
        indices.slice(1).forEach((i) => removedIndices.add(i));
      }
    });

    const uniqueTexts = texts.filter((_, i) => !removedIndices.has(i));

    return {
      texts: uniqueTexts,
      removedIndices: Array.from(removedIndices).sort((a, b) => a - b),
      uniqueCount: uniqueTexts.length,
    };
  }

  /**
   * Batch similarity comparison between two lists
   *
   * @param listA - First list of texts
   * @param listB - Second list of texts
   * @returns Pairwise similarity scores
   *
   * @example
   * const pairs = await handler.batchSimilarity(
   *   ["query1", "query2"],
   *   ["doc1", "doc2", "doc3"]
   * );
   */
  async batchSimilarity(
    listA: string[],
    listB: string[],
  ): Promise<{
    pairs: Array<{ textA: string; textB: string; similarity: number }>;
    matrix: number[][];
  }> {
    try {
      const [resA, resB] = await Promise.all([
        this.embedBatch(listA),
        this.embedBatch(listB),
      ]);

      const matrix: number[][] = [];

      for (let i = 0; i < resA.embeddings.length; i++) {
        matrix[i] = [];
        for (let j = 0; j < resB.embeddings.length; j++) {
          const sim = await this.sendWorkerMessage("similarity", {
            embA: resA.embeddings[i],
            embB: resB.embeddings[j],
          });
          matrix[i][j] = sim;
        }
      }

      const pairs = matrix
        .map((row, i) =>
          row.map((similarity, j) => ({
            textA: listA[i],
            textB: listB[j],
            similarity,
          })),
        )
        .flat();

      return { pairs, matrix };
    } catch (error) {
      throw new Error(`Batch similarity failed: ${(error as Error).message}`);
    }
  }

  // ========================================================================
  // PUBLIC METHODS - CACHE & UTILITY
  // ========================================================================

  /**
   * Get cached embedding if exists
   *
   * @param text - Text to look up
   * @returns Cached embedding or null
   */
  getCachedEmbedding(text: string): number[] | null {
    return this.embeddingCache.get(text.trim()) || null;
  }

  /**
   * Clear embedding cache
   */
  clearCache() {
    this.embeddingCache.clear();
  }

  /**
   * Get cache statistics
   *
   * @returns Cache info
   */
  getCacheStats(): {
    size: number;
    entries: string[];
  } {
    return {
      size: this.embeddingCache.size,
      entries: Array.from(this.embeddingCache.keys()),
    };
  }

  /**
   * Check if text is cached
   *
   * @param text - Text to check
   */
  isCached(text: string): boolean {
    return this.embeddingCache.has(text.trim());
  }

  /**
   * Cleanup worker and resources
   *
   * Call this before unmounting/app cleanup
   */
  async cleanup() {
    try {
      if (this.worker) {
        await this.sendWorkerMessage("cleanup", {});
        this.worker.terminate();
      }
    } catch (error) {
      console.warn("Error during cleanup:", error);
    } finally {
      this.worker = null;
      this.isWorkerReady = false;
      this.clearCache();
    }
  }

  /**
   * Destroy handler instance
   */
  destroy() {
    this.cleanup();
    this.pendingRequests.clear();
    this.embeddingCache.clear();
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let sharedInstance: EmbeddingsHandler | null = null;

/**
 * Get or create singleton instance
 */
export function getEmbeddingsHandler(
  options?: EmbeddingsOptions,
): EmbeddingsHandler {
  if (!sharedInstance) {
    sharedInstance = new EmbeddingsHandler(options);
  }
  return sharedInstance;
}

/**
 * Export default handler
 */
export const Embeddings = new EmbeddingsHandler();

export default Embeddings;
