import { useCallback, useEffect, useState } from "react";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import type { DocumentData } from "../helpers/Document";
import { useConfigProvider } from "../../Provider/ConfigProvider";

// ============================================================================
// TYPES
// ============================================================================

export interface UseDocumentConfig {
  collectionName: string;
  documentId: string | null;
  /** Subscribe to real-time updates. Default: false */
  subscribe?: boolean;
  /** Only fetch when enabled. Default: true */
  enabled?: boolean;
  onError?: (error: Error) => void;
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook for fetching a single document with optional real-time subscription.
 * Use for one-time fetch or live updates.
 */
export const useDocument = ({
  collectionName,
  documentId,
  subscribe = false,
  enabled = true,
  onError,
}: UseDocumentConfig) => {
  const { firestore } = useConfigProvider();
  const [data, setData] = useState<DocumentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchDocument = useCallback(async () => {
    if (!documentId || !collectionName) {
      setData(null);
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      setError(null);
      const docRef = doc(firestore, collectionName, documentId);
      const snapshot = await getDoc(docRef);

      if (snapshot.exists()) {
        const result = { id: snapshot.id, ...snapshot.data() } as DocumentData;
        setData(result);
        return result;
      }
      setData(null);
      return null;
    } catch (err) {
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj);
      onError?.(errorObj);
      throw errorObj;
    } finally {
      setLoading(false);
    }
  }, [firestore, collectionName, documentId, onError]);

  useEffect(() => {
    if (!documentId || !enabled || !collectionName) {
      setData(null);
      setLoading(false);
      return;
    }

    if (subscribe) {
      setLoading(true);
      setError(null);

      const docRef = doc(firestore, collectionName, documentId);

      const unsubscribe = onSnapshot(
        docRef,
        (snapshot) => {
          if (snapshot.exists()) {
            setData({ id: snapshot.id, ...snapshot.data() } as DocumentData);
          } else {
            setData(null);
          }
          setLoading(false);
        },
        (err) => {
          const errorObj = err instanceof Error ? err : new Error(String(err));
          setError(errorObj);
          setLoading(false);
          onError?.(errorObj);
        }
      );

      return () => unsubscribe();
    }

    fetchDocument();
  }, [
    firestore,
    collectionName,
    documentId,
    enabled,
    subscribe,
    fetchDocument,
  ]);

  return {
    data,
    loading,
    error,
    refetch: fetchDocument,
  };
};
