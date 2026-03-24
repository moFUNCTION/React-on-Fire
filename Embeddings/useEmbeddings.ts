/**
 * React Hook for Text Embeddings
 *
 * Provides convenient React integration for text embeddings
 * with state management and progress tracking
 */

import { useState, useCallback, useRef, useEffect } from "react";
import {
  EmbeddingsHandler,
  type EmbeddingResult,
  type BatchEmbeddingResult,
  type SimilarityResult,
  type SemanticSearchResult,
  type ClusterResult,
  type EmbeddingsOptions,
  type ProgressData,
} from "./Embeddings";

/**
 * Hook state
 */
export interface UseEmbeddingsState<T = any> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  progress: number; // 0-100 for batch operations
}

/**
 * useEmbeddings hook
 *
 * @param options - Handler options
 * @returns Hook interface
 *
 * @example
 * const embeddings = useEmbeddings();
 * const [result, embed] = embeddings.useEmbed();
 * await embed("hello world");
 */
export function useEmbeddings(options?: EmbeddingsOptions) {
  const handlerRef = useRef<EmbeddingsHandler | null>(null);

  // Initialize handler synchronously so it exists before any callback runs
  if (!handlerRef.current) {
    handlerRef.current = new EmbeddingsHandler(options);
  }

  const handler = handlerRef.current;

  // Update handler options when they change (handler uses initial options only)
  useEffect(() => {
    return () => {
      // Optional: cleanup on unmount
      // handlerRef.current?.cleanup();
    };
  }, []);

  // =========================================================================
  // SINGLE EMBED HOOK
  // =========================================================================

  function useEmbed(): [
    UseEmbeddingsState<EmbeddingResult>,
    (text: string) => Promise<EmbeddingResult>,
  ] {
    const [state, setState] = useState<UseEmbeddingsState<EmbeddingResult>>({
      data: null,
      loading: false,
      error: null,
      progress: 0,
    });

    const embed = useCallback(async (text: string) => {
      const h = handlerRef.current;
      if (!h) throw new Error("Embeddings handler not initialized");
      setState({ data: null, loading: true, error: null, progress: 0 });
      try {
        const result = await h.embed(text);
        setState({ data: result, loading: false, error: null, progress: 100 });
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setState({ data: null, loading: false, error, progress: 0 });
        throw error;
      }
    }, []);

    return [state, embed];
  }

  // =========================================================================
  // BATCH EMBED HOOK
  // =========================================================================

  function useBatchEmbed(): [
    UseEmbeddingsState<BatchEmbeddingResult>,
    (texts: string[]) => Promise<BatchEmbeddingResult>,
  ] {
    const [state, setState] = useState<
      UseEmbeddingsState<BatchEmbeddingResult>
    >({
      data: null,
      loading: false,
      error: null,
      progress: 0,
    });

    const embedBatch = useCallback(async (texts: string[]) => {
      const h = handlerRef.current;
      if (!h) throw new Error("Embeddings handler not initialized");
      setState({ data: null, loading: true, error: null, progress: 0 });
      try {
        const result = await h.embedBatch(
          texts,
          (progress: ProgressData) => {
            setState((prev) => ({
              ...prev,
              progress: progress.progress,
            }));
          },
        );
        setState({ data: result, loading: false, error: null, progress: 100 });
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setState({ data: null, loading: false, error, progress: 0 });
        throw error;
      }
    }, []);

    return [state, embedBatch];
  }

  // =========================================================================
  // SIMILARITY HOOK
  // =========================================================================

  function useSimilarity(): [
    UseEmbeddingsState<SimilarityResult>,
    (
      textA: string,
      textB: string,
      threshold?: number,
    ) => Promise<SimilarityResult>,
  ] {
    const [state, setState] = useState<UseEmbeddingsState<SimilarityResult>>({
      data: null,
      loading: false,
      error: null,
      progress: 0,
    });

    const similarity = useCallback(
      async (textA: string, textB: string, threshold?: number) => {
        const h = handlerRef.current;
        if (!h) throw new Error("Embeddings handler not initialized");
        setState({ data: null, loading: true, error: null, progress: 0 });
        try {
          const result = await h.similarity(textA, textB, threshold);
          setState({
            data: result,
            loading: false,
            error: null,
            progress: 100,
          });
          return result;
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          setState({ data: null, loading: false, error, progress: 0 });
          throw error;
        }
      },
      [],
    );

    return [state, similarity];
  }

  // =========================================================================
  // SEMANTIC SEARCH HOOK
  // =========================================================================

  function useSearch(): [
    UseEmbeddingsState<SemanticSearchResult>,
    (
      query: string,
      corpus: string[],
      topK?: number,
    ) => Promise<SemanticSearchResult>,
  ] {
    const [state, setState] = useState<
      UseEmbeddingsState<SemanticSearchResult>
    >({
      data: null,
      loading: false,
      error: null,
      progress: 0,
    });

    const search = useCallback(
      async (query: string, corpus: string[], topK: number = 5) => {
        const h = handlerRef.current;
        if (!h) throw new Error("Embeddings handler not initialized");
        setState({ data: null, loading: true, error: null, progress: 0 });
        try {
          const result = await h.search(query, corpus, topK);
          setState({
            data: result,
            loading: false,
            error: null,
            progress: 100,
          });
          return result;
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          setState({ data: null, loading: false, error, progress: 0 });
          throw error;
        }
      },
      [],
    );

    return [state, search];
  }

  // =========================================================================
  // CLUSTERING HOOK
  // =========================================================================

  function useCluster(): [
    UseEmbeddingsState<ClusterResult>,
    (texts: string[], threshold?: number) => Promise<ClusterResult>,
  ] {
    const [state, setState] = useState<UseEmbeddingsState<ClusterResult>>({
      data: null,
      loading: false,
      error: null,
      progress: 0,
    });

    const cluster = useCallback(
      async (texts: string[], threshold: number = 0.7) => {
        const h = handlerRef.current;
        if (!h) throw new Error("Embeddings handler not initialized");
        setState({ data: null, loading: true, error: null, progress: 0 });
        try {
          const result = await h.cluster(texts, threshold);
          setState({
            data: result,
            loading: false,
            error: null,
            progress: 100,
          });
          return result;
        } catch (err) {
          const error = err instanceof Error ? err : new Error(String(err));
          setState({ data: null, loading: false, error, progress: 0 });
          throw error;
        }
      },
      [],
    );

    return [state, cluster];
  }

  // =========================================================================
  // RETURN HOOK INTERFACE
  // =========================================================================

  return {
    useEmbed,
    useBatchEmbed,
    useSimilarity,
    useSearch,
    useCluster,
    handler,
  };
}

/**
 * Simple embed hook
 *
 * @example
 * const { data, loading, error } = useSimpleEmbed("hello");
 */
export function useSimpleEmbed(text: string, skip = false) {
  const { useEmbed } = useEmbeddings();
  const [state, embed] = useEmbed();

  useEffect(() => {
    if (!skip && text) {
      embed(text);
    }
  }, [text, skip, embed]);

  return state;
}

/**
 * Simple batch embed hook
 *
 * @example
 * const { data, loading } = useSimpleBatchEmbed(texts);
 */
export function useSimpleBatchEmbed(texts: string[], skip = false) {
  const { useBatchEmbed } = useEmbeddings();
  const [state, embedBatch] = useBatchEmbed();

  useEffect(() => {
    if (!skip && texts.length > 0) {
      embedBatch(texts);
    }
  }, [JSON.stringify(texts), skip, embedBatch]);

  return state;
}

/**
 * Simple search hook
 *
 * @example
 * const { data, loading } = useSimpleSearch("query", corpus);
 */
export function useSimpleSearch(query: string, corpus: string[], skip = false) {
  const { useSearch } = useEmbeddings();
  const [state, search] = useSearch();

  useEffect(() => {
    if (!skip && query && corpus.length > 0) {
      search(query, corpus);
    }
  }, [query, JSON.stringify(corpus), skip, search]);

  return state;
}
