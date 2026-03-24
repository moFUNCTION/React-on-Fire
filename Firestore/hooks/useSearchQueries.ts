import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
} from "react";
import type { DocumentSnapshot } from "firebase/firestore";
import { CollectionHandler } from "../helpers/CollectionHandler";
import type {
  CollectionData,
  FirestoreOperator,
  WhereQuery,
} from "../helpers/CollectionHandler";
import { useConfigProvider } from "../../Provider/ConfigProvider";
import { hasUndefinedWhereValue } from "./useStableCollectionQueries";

// ============================================================================
// TYPES
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SearchValue = any;

interface SearchState {
  data: DocumentSnapshot[];
  loading: boolean;
  error: string | null;
  page: number;
}

type SearchAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: DocumentSnapshot[] }
  | { type: "FETCH_ERROR"; payload: string }
  | { type: "NEXT_PAGE" }
  | { type: "PREVIOUS_PAGE" }
  | { type: "PAGE_RESET" };

const INITIAL_STATE: SearchState = {
  data: [],
  loading: false,
  error: null,
  page: 0,
};

const searchReducer = (
  state: SearchState,
  action: SearchAction,
): SearchState => {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        data: action.payload,
        loading: false,
        error: null,
      };
    case "FETCH_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "NEXT_PAGE":
      return { ...state, page: state.page + 1 };
    case "PREVIOUS_PAGE":
      return { ...state, page: state.page - 1 };
    case "PAGE_RESET":
      return { ...state, page: 0 };
    default:
      return state;
  }
};

// ============================================================================
// BASE CONFIGURATION
// ============================================================================

interface BaseSearchConfig {
  collectionName: string;
  isCollectionGroup?: boolean;
  pageSize?: number;
  /**
   * When true, search actions return empty results without hitting Firestore
   * (same idea as `isDependantLoading` in `useCollectionWithPagination`).
   */
  isDependantLoading?: boolean;
  onError?: (error: Error) => void;
}

function skipSearchWhileDepsLoading(
  dispatch: Dispatch<SearchAction>,
  totalCountRef: MutableRefObject<number>,
  isDependantLoading?: boolean,
): boolean {
  if (!isDependantLoading) return false;
  dispatch({ type: "PAGE_RESET" });
  dispatch({ type: "FETCH_SUCCESS", payload: [] });
  totalCountRef.current = 0;
  return true;
}

// ============================================================================
// SEARCH HOOKS
// ============================================================================

/**
 * Hook for simple field search with pagination
 */
export const useSearchByField = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    value: SearchValue;
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (field: string, value: SearchValue) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, value });

        const docs = await collectionHandler.searchByField(
          field,
          value,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments([
          { field, operator: "==", value },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByField(
        searchParams.field,
        searchParams.value,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByField(
        searchParams.field,
        searchParams.value,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for prefix search with pagination
 */
export const useSearchByPrefix = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    prefix: string;
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (field: string, prefix: string) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, prefix });

        const docs = await collectionHandler.searchByPrefix(
          field,
          prefix,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        // Get count using where query
        const count = await collectionHandler.countDocuments([
          { field, operator: ">=", value: prefix },
          { field, operator: "<", value: prefix + "\uf8ff" },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByPrefix(
        searchParams.field,
        searchParams.prefix,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByPrefix(
        searchParams.field,
        searchParams.prefix,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for numeric range search with pagination
 */
export const useSearchByNumericRange = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    minValue: number;
    maxValue: number;
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (field: string, minValue: number, maxValue: number) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, minValue, maxValue });

        const docs = await collectionHandler.searchByNumericRange(
          field,
          minValue,
          maxValue,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments([
          { field, operator: ">=", value: minValue },
          { field, operator: "<=", value: maxValue },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByNumericRange(
        searchParams.field,
        searchParams.minValue,
        searchParams.maxValue,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByNumericRange(
        searchParams.field,
        searchParams.minValue,
        searchParams.maxValue,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for date range search with pagination
 */
export const useSearchByDateRange = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    startDate: Date;
    endDate: Date;
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (field: string, startDate: Date, endDate: Date) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, startDate, endDate });

        const docs = await collectionHandler.searchByDateRange(
          field,
          startDate,
          endDate,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments([
          { field, operator: ">=", value: startDate },
          { field, operator: "<=", value: endDate },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByDateRange(
        searchParams.field,
        searchParams.startDate,
        searchParams.endDate,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.searchByDateRange(
        searchParams.field,
        searchParams.startDate,
        searchParams.endDate,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for comparison operator search (>, <, !=) with pagination
 */
export const useSearchByComparison = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    value: SearchValue;
    operator: ">" | "<" | "!=";
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const executeSearch = useCallback(
    async (field: string, value: SearchValue, operator: ">" | "<" | "!=") => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, value, operator });

        let docs: CollectionData[] = [];

        if (operator === ">") {
          docs = await collectionHandler.searchGreaterThan(
            field,
            value,
            pageSize,
          );
        } else if (operator === "<") {
          docs = await collectionHandler.searchLessThan(field, value, pageSize);
        } else {
          docs = await collectionHandler.searchNotEqual(field, value, pageSize);
        }

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments([
          { field, operator: operator as any, value },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      let docs: CollectionData[] = [];
      if (searchParams.operator === ">") {
        docs = await collectionHandler.searchGreaterThan(
          searchParams.field,
          searchParams.value,
          pageSize,
          lastDoc as any as DocumentSnapshot,
        );
      } else if (searchParams.operator === "<") {
        docs = await collectionHandler.searchLessThan(
          searchParams.field,
          searchParams.value,
          pageSize,
          lastDoc as any as DocumentSnapshot,
        );
      } else {
        docs = await collectionHandler.searchNotEqual(
          searchParams.field,
          searchParams.value,
          pageSize,
          lastDoc as any as DocumentSnapshot,
        );
      }

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      let docs: CollectionData[] = [];
      if (searchParams.operator === ">") {
        docs = await collectionHandler.searchGreaterThan(
          searchParams.field,
          searchParams.value,
          pageSize,
        );
      } else if (searchParams.operator === "<") {
        docs = await collectionHandler.searchLessThan(
          searchParams.field,
          searchParams.value,
          pageSize,
        );
      } else {
        docs = await collectionHandler.searchNotEqual(
          searchParams.field,
          searchParams.value,
          pageSize,
        );
      }

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    searchGreaterThan: (field: string, value: SearchValue) =>
      executeSearch(field, value, ">"),
    searchLessThan: (field: string, value: SearchValue) =>
      executeSearch(field, value, "<"),
    searchNotEqual: (field: string, value: SearchValue) =>
      executeSearch(field, value, "!="),
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for advanced search with multiple conditions with pagination
 */
export const useAdvancedSearch = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<Array<{
    field: string;
    operator: FirestoreOperator;
    value: SearchValue;
  }> | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (
      searchConfigs: Array<{
        field: string;
        operator: FirestoreOperator;
        value: SearchValue;
      }>,
    ) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        const whereQueries: WhereQuery[] = searchConfigs.map((config) => ({
          field: config.field,
          operator: config.operator,
          value: config.value,
        }));

        if (hasUndefinedWhereValue(whereQueries)) {
          dispatch({ type: "PAGE_RESET" });
          dispatch({ type: "FETCH_SUCCESS", payload: [] });
          totalCountRef.current = 0;
          setSearchParams(null);
          return;
        }

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams(searchConfigs);

        const docs = await collectionHandler.advancedSearch(
          searchConfigs,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments(whereQueries);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.advancedSearch(
        searchParams,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.advancedSearch(
        searchParams,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for searching with array contains with pagination
 */
export const useSearchByArrayContains = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    value: SearchValue;
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (field: string, value: SearchValue) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, value });

        const docs = await collectionHandler.getDocumentsWithArrayContains(
          field,
          value,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments([
          { field, operator: "array-contains", value },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.getDocumentsWithArrayContains(
        searchParams.field,
        searchParams.value,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.getDocumentsWithArrayContains(
        searchParams.field,
        searchParams.value,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};

/**
 * Hook for searching with multiple values (OR condition) with pagination
 */
export const useSearchByOrCondition = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  isDependantLoading = false,
  onError,
}: BaseSearchConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(searchReducer, INITIAL_STATE);
  const [searchParams, setSearchParams] = useState<{
    field: string;
    values: SearchValue[];
  } | null>(null);
  const totalCountRef = useRef<number>(0);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const search = useCallback(
    async (field: string, values: SearchValue[]) => {
      try {
        if (skipSearchWhileDepsLoading(dispatch, totalCountRef, isDependantLoading))
          return;

        dispatch({ type: "PAGE_RESET" });
        dispatch({ type: "FETCH_START" });
        setSearchParams({ field, values });

        const docs = await collectionHandler.getDocumentsWithOrCondition(
          field,
          values,
          pageSize,
        );

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as any[],
        });

        const count = await collectionHandler.countDocuments([
          { field, operator: "in", value: values },
        ]);
        totalCountRef.current = count;

        console.warn(`SEARCH PROCESS RENDER ${collectionName}`);
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : String(error);
        dispatch({ type: "FETCH_ERROR", payload: errorMessage });
        onError?.(error instanceof Error ? error : new Error(errorMessage));
      }
    },
    [collectionHandler, pageSize, onError, collectionName, isDependantLoading],
  );

  const handleGetNextPage = useCallback(async () => {
    if (!searchParams || state.data.length === 0) return;

    try {
      const lastDoc = state.data[state.data.length - 1];

      dispatch({ type: "NEXT_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.getDocumentsWithOrCondition(
        searchParams.field,
        searchParams.values,
        pageSize,
        lastDoc as any as DocumentSnapshot,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, state.data, pageSize, collectionHandler, onError]);

  const handleGetPreviousPage = useCallback(async () => {
    if (!searchParams) return;

    try {
      dispatch({ type: "PREVIOUS_PAGE" });
      dispatch({ type: "FETCH_START" });

      const docs = await collectionHandler.getDocumentsWithOrCondition(
        searchParams.field,
        searchParams.values,
        pageSize,
      );

      dispatch({
        type: "FETCH_SUCCESS",
        payload: docs as any[],
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      dispatch({ type: "FETCH_ERROR", payload: errorMessage });
      onError?.(error instanceof Error ? error : new Error(errorMessage));
    }
  }, [searchParams, pageSize, collectionHandler, onError]);

  const pagesCount = useMemo(() => {
    return totalCountRef.current > 0
      ? Math.ceil(totalCountRef.current / pageSize)
      : 0;
  }, [totalCountRef.current, pageSize]);

  const isDisabledNext = useMemo(() => {
    return (
      pagesCount <= state.page + 1 || state.error !== null || state.loading
    );
  }, [pagesCount, state.page, state.error, state.loading]);

  const isDisabledPrev = useMemo(() => {
    return state.page === 0;
  }, [state.page]);

  const resetSearch = useCallback(() => {
    dispatch({ type: "PAGE_RESET" });
    dispatch({ type: "FETCH_SUCCESS", payload: [] });
    setSearchParams(null);
    totalCountRef.current = 0;
  }, []);

  return {
    data: state.data.map((doc: any) => ({ ...doc, id: doc.id })),
    loading: state.loading,
    error: state.error,
    page: state.page,
    pagesCount,
    count: { count: totalCountRef.current },
    isDisabledNext,
    isDisabledPrev,
    search,
    handleGetNextPage,
    handleGetPreviousPage,
    resetSearch,
  };
};
