import { useCallback, useMemo, useReducer } from "react";
import type { Firestore } from "firebase/firestore";
import { CollectionHandler } from "../helpers/CollectionHandler";
import type { BatchOperationResult } from "../helpers/CollectionHandler";
import { useConfigProvider } from "../../Provider/ConfigProvider";

// ============================================================================
// TYPES
// ============================================================================

interface BatchState {
  loading: boolean;
  error: Error | null;
  result: BatchOperationResult | null;
  processedCount: number;
}

type BatchAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: BatchOperationResult }
  | { type: "FETCH_ERROR"; payload: Error }
  | { type: "RESET" };

const initialState: BatchState = {
  loading: false,
  error: null,
  result: null,
  processedCount: 0,
};

const batchReducer = (state: BatchState, action: BatchAction): BatchState => {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        result: action.payload,
        processedCount: action.payload.processedCount,
        loading: false,
      };
    case "FETCH_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "RESET":
      return initialState;
    default:
      return state;
  }
};

// ============================================================================
// HOOKS
// ============================================================================

interface BaseBatchConfig {
  firestore: Firestore;
  collectionName: string;
  isCollectionGroup?: boolean;
  onError?: (error: Error) => void;
  onSuccess?: (result: BatchOperationResult) => void;
}

interface UseBatchUpdateConfig extends BaseBatchConfig {}

/**
 * Hook for batch updating documents
 */
export const useBatchUpdate = ({
  collectionName,
  isCollectionGroup = false,
  onError,
  onSuccess,
}: UseBatchUpdateConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(batchReducer, initialState);

  // Create CollectionHandler instance
  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup]
  );

  const batchUpdate = useCallback(
    async (updates: Array<{ docId: string; data: any }>) => {
      try {
        if (!updates || updates.length === 0) {
          throw new Error("At least one update is required");
        }

        dispatch({ type: "FETCH_START" });

        const result = await collectionHandler.batchUpdateDocuments(updates);

        dispatch({ type: "FETCH_SUCCESS", payload: result });

        if (result.success) {
          onSuccess?.(result);
        } else {
          const error = new Error(result.error || "Batch update failed");
          dispatch({ type: "FETCH_ERROR", payload: error });
          onError?.(error);
        }

        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError, onSuccess]
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  return {
    batchUpdate,
    loading: state.loading,
    error: state.error,
    result: state.result,
    processedCount: state.processedCount,
    reset,
  };
};

/**
 * Hook for batch deleting documents
 */
export const useBatchDelete = ({
  collectionName,
  isCollectionGroup = false,
  onError,
  onSuccess,
}: UseBatchUpdateConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(batchReducer, initialState);

  // Create CollectionHandler instance
  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup]
  );

  const batchDelete = useCallback(
    async (docIds: string[]) => {
      try {
        if (!docIds || docIds.length === 0) {
          throw new Error("At least one document ID is required");
        }

        dispatch({ type: "FETCH_START" });

        const result = await collectionHandler.batchDeleteDocuments(docIds);

        dispatch({ type: "FETCH_SUCCESS", payload: result });

        if (result.success) {
          onSuccess?.(result);
        } else {
          const error = new Error(result.error || "Batch delete failed");
          dispatch({ type: "FETCH_ERROR", payload: error });
          onError?.(error);
        }

        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError, onSuccess]
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  return {
    batchDelete,
    loading: state.loading,
    error: state.error,
    result: state.result,
    processedCount: state.processedCount,
    reset,
  };
};

interface BatchCreateResult {
  success: boolean;
  createdIds: string[];
  error?: string;
}

interface BatchCreateState {
  loading: boolean;
  error: Error | null;
  result: BatchCreateResult | null;
  createdIds: string[];
}

type BatchCreateAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: BatchCreateResult }
  | { type: "FETCH_ERROR"; payload: Error }
  | { type: "RESET" };

const batchCreateReducer = (
  state: BatchCreateState,
  action: BatchCreateAction
): BatchCreateState => {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        result: action.payload,
        createdIds: action.payload.createdIds,
        loading: false,
      };
    case "FETCH_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "RESET":
      return { ...initialCreateState };
    default:
      return state;
  }
};

const initialCreateState: BatchCreateState = {
  loading: false,
  error: null,
  result: null,
  createdIds: [],
};

/**
 * Hook for batch creating documents
 */
export const useBatchCreate = ({
  collectionName,
  isCollectionGroup = false,
  onError,
  onSuccess,
}: UseBatchUpdateConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(batchCreateReducer, initialCreateState);

  // Create CollectionHandler instance
  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup]
  );

  const batchCreate = useCallback(
    async (documents: Array<{ docId?: string; data: any }>) => {
      try {
        if (!documents || documents.length === 0) {
          throw new Error("At least one document is required");
        }

        dispatch({ type: "FETCH_START" });

        const result = await collectionHandler.batchCreateDocuments(documents);

        dispatch({ type: "FETCH_SUCCESS", payload: result });

        if (result.success) {
          onSuccess?.(result as any);
        } else {
          const error = new Error(result.error || "Batch create failed");
          dispatch({ type: "FETCH_ERROR", payload: error });
          onError?.(error);
        }

        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError, onSuccess]
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  return {
    batchCreate,
    loading: state.loading,
    error: state.error,
    result: state.result,
    createdIds: state.createdIds,
    reset,
  };
};
