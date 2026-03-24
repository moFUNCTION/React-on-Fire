# Embeddings Service

Text embeddings using LaBSE (Language-Agnostic BERT Sentence Embeddings) with Web Worker support. Provides embedding generation, similarity, semantic search, and clustering.

## Features

- Single and batch text embedding
- Cosine similarity and Euclidean distance
- Similarity matrix generation
- Semantic search
- Text clustering
- Duplicate detection
- Embedding cache
- Web Worker support (off main thread)
- Input validation (empty text, corpus, file chunks)

---

## Setup

No Firebase setup. Works standalone.

```tsx
import {
  Embeddings,
  useEmbeddings,
  useSimpleEmbed,
  useSimpleSearch,
} from "@repo/react-fire";
```

---

## Static API (Embeddings)

Use for non-React or script-style usage:

```ts
import { Embeddings } from "@repo/react-fire";

// Single embedding
const result = await Embeddings.embed("Hello world");
// { text, embedding: number[], dimension: 768, timestamp }

// Batch embeddings
const batch = await Embeddings.embedBatch(["text1", "text2"]);
// { texts, embeddings, totalItems, processingTime }

// Similarity
const sim = await Embeddings.similarity("hello", "hi");
// { score: 0.85, method: "cosine", isSimilar?: boolean }

// Semantic search
const search = await Embeddings.search(
  "machine learning",
  ["AI", "deep learning", "data science"],
  5
);
// { query, results: [{ index, text, similarity, rank }], totalMatches }

// Clustering
const clusters = await Embeddings.cluster(["a", "b", "c", "d"], 0.7);
// { clusters: number[][], totalClusters, totalItems }
```

---

## useEmbeddings Hook

Factory hook that returns specialized sub-hooks. The handler is initialized **synchronously** on first render so callbacks can run immediately (e.g. from `useEffect` in simple hooks).

```tsx
const embeddings = useEmbeddings({
  useWorker: true,
  cacheEmbeddings: true,
});

// Single embed
const [embedState, embed] = embeddings.useEmbed();
await embed("hello world");

// Batch embed (onProgress callback available)
const [batchState, embedBatch] = embeddings.useBatchEmbed();
await embedBatch(["a", "b", "c"]);

// Similarity
const [simState, similarity] = embeddings.useSimilarity();
await similarity("text A", "text B", 0.7);

// Semantic search (corpus must have at least one text)
const [searchState, search] = embeddings.useSearch();
await search("query", corpus, 5);

// Clustering
const [clusterState, cluster] = embeddings.useCluster();
await cluster(texts, 0.7);
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `useWorker` | `boolean` | `true` | Use Web Worker |
| `maxWorkers` | `number` | `4` | Max workers |
| `cacheEmbeddings` | `boolean` | `true` | Cache embeddings |
| `autoCleanup` | `boolean` | `true` | Cleanup on unmount |
| `workerPath` | `string` | — | Custom worker path |

> **Note:** Options are applied only when the handler is first created. Changing options later does not update an existing handler.

---

## Simple Hooks

Auto-run when inputs change:

```tsx
// Single embed
const { data, loading, error } = useSimpleEmbed("hello world", false);

// Batch embed
const { data, loading } = useSimpleBatchEmbed(["a", "b", "c"]);

// Search
const { data } = useSimpleSearch("query", corpus, false);
```

Third argument `skip` disables execution.

---

## EmbeddingsHandler Methods

| Method | Description |
|--------|-------------|
| `embed(text)` | Single embedding. Throws if text is empty after trim. |
| `embedBatch(texts, onProgress?)` | Batch embeddings. Throws if all texts are empty after trim. |
| `embedFromFile(file, splitBy?)` | Embed from file (lines/paragraphs/sentences). Throws if no chunks found. |
| `similarity(textA, textB, threshold?)` | Cosine similarity |
| `distance(textA, textB)` | Euclidean distance |
| `similarityMatrix(texts)` | Pairwise similarity matrix. Safely handles empty arrays. |
| `search(query, corpus, topK?, threshold?)` | Semantic search. Throws if corpus is empty. |
| `searchRanked(query, corpus, topK)` | Ranked semantic search |
| `cluster(texts, threshold)` | Cluster by similarity (threshold 0–1) |
| `clusterLabeled(texts, threshold)` | Clusters with text labels |
| `findDuplicates(texts, threshold)` | Find near-duplicates |
| `rank(query, texts)` | Rank texts by relevance |
| `deduplicate(texts, threshold)` | Remove duplicates |
| `batchSimilarity(listA, listB)` | Pairwise similarity between two lists |
| `getCachedEmbedding(text)` | Get cached embedding |
| `clearCache()` | Clear cache |
| `cleanup()` | Terminate worker and cleanup |

---

## Types

| Type | Description |
|------|-------------|
| `EmbeddingResult` | `{ text, embedding, dimension, timestamp }` |
| `BatchEmbeddingResult` | `{ texts, embeddings, totalDimension, totalItems, processingTime, timestamp }` |
| `SimilarityResult` | `{ score, method, textA, textB, threshold?, isSimilar? }` |
| `SearchResultItem` | `{ index, text, similarity, rank }` |
| `SemanticSearchResult` | `{ query, results: SearchResultItem[], totalMatches, topK, threshold?, processingTime, timestamp }` |
| `SimilarityMatrixResult` | `{ texts, matrix, totalItems, minScore, maxScore, averageScore, timestamp }` |
| `ClusterResult` | `{ clusters, totalClusters, totalItems, threshold, timestamp }` |
| `ProgressData` | `{ progress, processed, total, currentText?, estimatedTimeRemaining? }` |

---

## Singleton

```ts
import { getEmbeddingsHandler } from "@repo/react-fire";

const handler = getEmbeddingsHandler({ cacheEmbeddings: true });
```

> **Note:** Options are only applied on the first call. Subsequent calls return the existing instance.

---

## Error Handling

Methods validate inputs and throw descriptive errors:

- **`embed`**: `"Cannot embed empty text"`
- **`embedBatch`**: `"At least one non-empty text is required"` (when all texts trim to empty)
- **`search`**: `"Corpus must contain at least one text"`
- **`embedFromFile`**: `"No text content found in file with split strategy: {splitBy}"`
- **`cluster`**: `"Threshold must be between 0 and 1"` (when threshold is out of range)

---

## Notes

- Model runs in a Web Worker when possible; falls back to main thread if Worker fails
- Embedding dimension is 768 (LaBSE)
- Similarity scores are typically 0–1 for cosine
- Handler initializes synchronously so simple hooks work on first render
- Empty arrays and edge cases are handled safely (e.g. `similarityMatrix` with no texts)
