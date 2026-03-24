/**
 * Text Embeddings Module
 *
 * Comprehensive text embeddings using LaBSE with Web Worker support.
 * All heavy computations run off the main thread to prevent UI freezing.
 *
 * Usage:
 * ```typescript
 * import { Embeddings } from 'shared';
 *
 * // Basic embedding
 * const result = await Embeddings.embed("Hello world");
 *
 * // Semantic search
 * const searchResults = await Embeddings.search(
 *   "machine learning",
 *   ["AI models", "deep learning", "data science"]
 * );
 *
 * // React integration
 * const { useSearch } = useEmbeddings();
 * const [result, search] = useSearch();
 * await search("query", corpus);
 * ```
 */

// Core handler
export {
  EmbeddingsHandler,
  Embeddings,
  getEmbeddingsHandler,
} from "./Embeddings";

// Types
export type {
  EmbeddingResult,
  BatchEmbeddingResult,
  SimilarityResult,
  SimilarityMatrixResult,
  SearchResultItem,
  SemanticSearchResult,
  ClusterResult,
  ProgressData,
  EmbeddingsOptions,
} from "./Embeddings";

// React hooks
export {
  useEmbeddings,
  useSimpleEmbed,
  useSimpleBatchEmbed,
  useSimpleSearch,
} from "./useEmbeddings";

export type { UseEmbeddingsState } from "./useEmbeddings";
