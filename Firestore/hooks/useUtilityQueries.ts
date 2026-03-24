import { useCallback, useMemo, useReducer } from "react";
import { CollectionHandler } from "../helpers/CollectionHandler";
import { useConfigProvider } from "../../Provider/ConfigProvider";
import type {
  CollectionData,
  QueryOptions,
} from "../helpers/CollectionHandler";

// ============================================================================
// TYPES
// ============================================================================

interface UtilityState {
  data: any;
  loading: boolean;
  error: Error | null;
  count: number;
}

type UtilityAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: any; count?: number }
  | { type: "FETCH_ERROR"; payload: Error }
  | { type: "RESET" };

const initialState: UtilityState = {
  data: null,
  loading: false,
  error: null,
  count: 0,
};

const utilityReducer = (
  state: UtilityState,
  action: UtilityAction
): UtilityState => {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        data: action.payload,
        count: action.count || 0,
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

interface BaseUtilityConfig {
  collectionName: string;
  isCollectionGroup?: boolean;
  onError?: (error: Error) => void;
}

interface UseUtilityConfig extends BaseUtilityConfig {}

/**
 * Hook for checking if collection has documents
 */
export const useCheckCollectionExists = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const check = useCallback(async () => {
    try {
      dispatch({ type: "FETCH_START" });
      const exists = await collectionHandler.hasDocuments();
      dispatch({ type: "FETCH_SUCCESS", payload: exists });
      return exists;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err });
      onError?.(err);
      throw err;
    }
  }, [collectionHandler, onError]);

  return {
    exists: state.data,
    loading: state.loading,
    error: state.error,
    check,
  };
};

/**
 * Hook for getting collection size/count
 */
export const useGetCollectionSize = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const getSize = useCallback(async () => {
    try {
      dispatch({ type: "FETCH_START" });
      const size = await collectionHandler.getCollectionSize();
      dispatch({ type: "FETCH_SUCCESS", payload: size });
      return size;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err });
      onError?.(err);
      throw err;
    }
  }, [collectionHandler, onError]);

  return {
    size: state.data,
    loading: state.loading,
    error: state.error,
    getSize,
  };
};

/**
 * Hook for getting distinct values for a field
 */
export const useGetDistinctValues = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const getDistinct = useCallback(
    async (field: string, pageSize = 100) => {
      try {
        dispatch({ type: "FETCH_START" });
        const values = await collectionHandler.getDistinctValues(
          field,
          pageSize
        );
        dispatch({
          type: "FETCH_SUCCESS",
          payload: values,
          count: values.length,
        });
        return values;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError]
  );

  return {
    values: state.data || [],
    count: state.count,
    loading: state.loading,
    error: state.error,
    getDistinct,
  };
};

/**
 * Hook for getting documents with specific fields
 */
export const useGetDocumentsWithFields = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const getWithFields = useCallback(
    async (fields: string[], pageSize: number = 100, startAfterDoc?: any) => {
      try {
        dispatch({ type: "FETCH_START" });
        const docs = await collectionHandler.getDocumentsWithFields(
          fields,
          pageSize,
          startAfterDoc
        );
        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs,
          count: docs.length,
        });
        return docs;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError]
  );

  return {
    documents: state.data || [],
    loading: state.loading,
    error: state.error,
    getWithFields,
  };
};

/**
 * Hook for exporting collection as JSON
 */
export const useExportCollectionAsJSON = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const exportAsJSON = useCallback(
    async (pageSize: number = 100, startAfterDoc?: any) => {
      try {
        dispatch({ type: "FETCH_START" });
        const jsonString = await collectionHandler.exportAsJSON(
          pageSize,
          startAfterDoc
        );
        dispatch({ type: "FETCH_SUCCESS", payload: jsonString });
        return jsonString;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError]
  );

  return {
    json: state.data,
    loading: state.loading,
    error: state.error,
    exportAsJSON,
  };
};

/**
 * Hook for generic query with conditions and ordering
 */
export const useGenericQuery = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const query = useCallback(
    async (options: QueryOptions) => {
      try {
        dispatch({ type: "FETCH_START" });
        const docs = await collectionHandler.queryDocuments(options);
        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs,
          count: docs.length,
        });
        return docs;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError]
  );

  return {
    documents: state.data || [],
    count: state.count,
    loading: state.loading,
    error: state.error,
    query,
  };
};

/**
 * Hook for getting documents with range query
 */
export const useGetDocumentsInRange = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const getInRange = useCallback(
    async (
      field: string,
      startValue: any,
      endValue: any,
      pageSize: number = 100,
      startAfterDoc?: any
    ) => {
      try {
        dispatch({ type: "FETCH_START" });
        const docs = await collectionHandler.getDocumentsInRange(
          field,
          startValue,
          endValue,
          pageSize,
          startAfterDoc
        );
        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs,
          count: docs.length,
        });
        return docs;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError]
  );

  return {
    documents: state.data || [],
    count: state.count,
    loading: state.loading,
    error: state.error,
    getInRange,
  };
};

/**
 * Hook for getting ordered documents
 */
export const useGetOrderedDocuments = ({
  collectionName,
  isCollectionGroup = false,
  onError,
}: UseUtilityConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(utilityReducer, initialState);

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

  const getOrdered = useCallback(
    async (
      field: string,
      direction: "asc" | "desc" = "asc",
      pageSize: number = 100,
      startAfterDoc?: any
    ) => {
      try {
        dispatch({ type: "FETCH_START" });
        const docs = await collectionHandler.getDocumentsOrderedBy(
          field,
          direction,
          pageSize,
          startAfterDoc
        );
        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs,
          count: docs.length,
        });
        return docs;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        throw err;
      }
    },
    [collectionHandler, onError]
  );

  return {
    documents: state.data || [],
    count: state.count,
    loading: state.loading,
    error: state.error,
    getOrdered,
  };
};
