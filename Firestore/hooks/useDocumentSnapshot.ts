import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import type { DocumentData } from "../helpers/Document";
import { useConfigProvider } from "../../Provider/ConfigProvider";

// ============================================================================
// TYPES
// ============================================================================

export interface UseDocumentSnapshotConfig {
  collectionName: string;
  documentId: string | null;
  enabled?: boolean;
  onError?: (error: Error) => void;
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook for real-time document subscription using Firestore onSnapshot.
 * Subscribes to document changes and updates state automatically.
 * Note: onError is stored in a ref to avoid subscription churn when callback identity changes.
 */
export const useDocumentSnapshot = ({
  collectionName,
  documentId,
  enabled = true,
  onError,
}: UseDocumentSnapshotConfig) => {
  const { firestore } = useConfigProvider();
  const [data, setData] = useState<DocumentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  useEffect(() => {
    if (!documentId || !enabled || !collectionName) {
      setData(null);
      setLoading(false);
      return;
    }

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
        onErrorRef.current?.(errorObj);
      }
    );

    return () => unsubscribe();
  }, [firestore, collectionName, documentId, enabled]);

  return {
    data,
    loading,
    error,
  };
};
