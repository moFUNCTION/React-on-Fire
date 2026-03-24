import {
  collection,
  collectionGroup,
  endBefore,
  getDocs,
  limit,
  limitToLast,
  onSnapshot,
  orderBy,
  or as OrQuery,
  query,
  startAfter,
  where,
  type DocumentSnapshot,
  type Firestore,
  type Query,
} from "firebase/firestore";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import type {
  WhereQuery,
  OrderByQuery,
  CollectionData,
} from "../helpers/CollectionHandler";
import { CollectionHandler } from "../helpers/CollectionHandler";
import { useConfigProvider } from "../../Provider/ConfigProvider";
import {
  hasUndefinedWhereValue,
  useStableOrderByQueries,
  useStableWhereQueries,
} from "./useStableCollectionQueries";

// ============================================================================
// TYPES
// ============================================================================

interface UseCollectionWithPaginationConfig {
  collectionName: string;
  isCollectionGroup?: boolean;
  pageSize?: number;
  whereQueries?: WhereQuery[];
  orderByQueries?: OrderByQuery[];
  isRealtime?: boolean;
  isDependantLoading?: boolean;
  onError?: (error: Error) => void;
}

interface PaginationState {
  data: CollectionData[];
  loading: boolean;
  error: string | null;
  page: number;
  totalCount: number;
}

type PaginationAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: CollectionData[]; totalCount?: number }
  | { type: "FETCH_ERROR"; payload: string }
  | { type: "NEXT_PAGE" }
  | { type: "PREVIOUS_PAGE" }
  | { type: "PAGE_RESET" }
  | { type: "SET_TOTAL_COUNT"; payload: number };

const INITIAL_STATE: PaginationState = {
  data: [],
  loading: false,
  error: null,
  page: 0,
  totalCount: 0,
};

const paginationReducer = (
  state: PaginationState,
  action: PaginationAction,
): PaginationState => {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return {
        ...state,
        data: action.payload,
        loading: false,
        error: null,
        totalCount: action.totalCount ?? state.totalCount,
      };
    case "FETCH_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "NEXT_PAGE":
      return { ...state, page: state.page + 1 };
    case "PREVIOUS_PAGE":
      return { ...state, page: state.page - 1 };
    case "PAGE_RESET":
      return { ...state, page: 0 };
    case "SET_TOTAL_COUNT":
      return { ...state, totalCount: action.payload };
    default:
      return state;
  }
};

export const useCollectionWithPagination = ({
  collectionName,
  isCollectionGroup = false,
  pageSize = 10,
  whereQueries = [],
  orderByQueries = [{ field: "createdAt", direction: "desc" }],
  isRealtime = false,
  isDependantLoading = false,
  onError,
}: UseCollectionWithPaginationConfig) => {
  const { firestore } = useConfigProvider();

  const [state, dispatch] = useReducer(paginationReducer, INITIAL_STATE);

  // Cursor snapshots for `startAfter` / `endBefore`
  const snapshotsRef = useRef<DocumentSnapshot[]>([]);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const collectionHandler = useMemo(
    () =>
      new CollectionHandler({
        firestore,
        $collection: collectionName,
        isCollectionGroup,
      }),
    [firestore, collectionName, isCollectionGroup],
  );

  const memoWhereQueries = useStableWhereQueries(whereQueries);
  const memoOrderByQueries = useStableOrderByQueries(orderByQueries);

  const getCollectionRef = useCallback(
    (fs: Firestore): Query => {
      if (isCollectionGroup)
        return collectionGroup(fs, collectionName) as unknown as Query;
      return collection(fs, collectionName) as unknown as Query;
    },
    [collectionName, isCollectionGroup],
  );

  const createQueryBase = useCallback((): Query => {
    let q: Query = query(getCollectionRef(firestore));

    memoOrderByQueries.forEach(({ field, direction }) => {
      q = query(q, orderBy(field, direction ?? "desc"));
    });

    memoWhereQueries.forEach((w) => {
      const { field, operator, value, or } = w;
      if (field === undefined || operator === undefined || value === undefined)
        return;

      if (
        or &&
        or.field !== undefined &&
        or.operator !== undefined &&
        or.value !== undefined
      ) {
        q = query(
          q,
          OrQuery(
            where(field, operator, value),
            where(or.field, or.operator, or.value),
          ),
        );
      } else {
        q = query(q, where(field, operator, value));
      }
    });

    return q;
  }, [getCollectionRef, memoOrderByQueries, memoWhereQueries]);

  const createQuery = useCallback((): Query => {
    // Cursor pagination needs a stable limit on every query.
    return query(createQueryBase(), limit(pageSize));
  }, [createQueryBase, pageSize]);

  const [queryRef, setQueryRef] = useState<Query>(() => createQuery());

  // Reset pagination cursor when constraints change
  useEffect(() => {
    snapshotsRef.current = [];
    setQueryRef(createQuery());
    dispatch({ type: "PAGE_RESET" });
  }, [createQuery]);

  const fetchCount = useCallback(async () => {
    const count = await collectionHandler.countDocuments(
      memoWhereQueries.length > 0 ? memoWhereQueries : undefined,
    );
    return count;
  }, [collectionHandler, memoWhereQueries]);

  const handleGetDocuments = useCallback(async () => {
    if (isDependantLoading) {
      dispatch({ type: "FETCH_SUCCESS", payload: [], totalCount: 0 });
      return;
    }

    if (hasUndefinedWhereValue(memoWhereQueries)) {
      dispatch({ type: "FETCH_SUCCESS", payload: [], totalCount: 0 });
      return;
    }

    // Cleanup previous listener if realtime
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }

    try {
      dispatch({ type: "FETCH_START" });

      if (isRealtime) {
        unsubscribeRef.current = onSnapshot(
          queryRef,
          async (snapshot) => {
            snapshotsRef.current = snapshot.docs;
            const docs = snapshot.docs.map((d) => ({
              id: d.id,
              ...d.data(),
            }));

            const count = await fetchCount();

            dispatch({
              type: "FETCH_SUCCESS",
              payload: docs as CollectionData[],
              totalCount: count,
            });
          },
          (err) => {
            const message = err instanceof Error ? err.message : String(err);
            dispatch({ type: "FETCH_ERROR", payload: message });
            onError?.(err instanceof Error ? err : new Error(message));
          },
        );
      } else {
        const snapshot = await getDocs(queryRef);
        snapshotsRef.current = snapshot.docs;
        const docs = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const count = await fetchCount();

        dispatch({
          type: "FETCH_SUCCESS",
          payload: docs as CollectionData[],
          totalCount: count,
        });
      }
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err.message });
      onError?.(err);
    }
  }, [
    collectionHandler,
    fetchCount,
    isDependantLoading,
    isRealtime,
    memoWhereQueries,
    queryRef,
  ]);

  // Fetch on mount and whenever the query changes
  useEffect(() => {
    void handleGetDocuments();
  }, [handleGetDocuments]);

  const handleGetNextPage = useCallback(async () => {
    if (state.loading || snapshotsRef.current.length === 0) return;

    try {
      dispatch({ type: "FETCH_START" });
      const lastVisible = snapshotsRef.current[snapshotsRef.current.length - 1];

      const nextQuery = query(
        createQueryBase(),
        startAfter(lastVisible),
        limit(pageSize),
      );

      setQueryRef(nextQuery);
      dispatch({ type: "NEXT_PAGE" });
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err.message });
      onError?.(err);
    }
  }, [createQueryBase, onError, pageSize, state.loading]);

  const handleGetPreviousPage = useCallback(async () => {
    if (
      state.loading ||
      snapshotsRef.current.length === 0 ||
      state.page === 0
    ) {
      return;
    }

    try {
      dispatch({ type: "FETCH_START" });
      const firstVisible = snapshotsRef.current[0];

      const prevQuery = query(
        createQueryBase(),
        endBefore(firstVisible),
        limitToLast(pageSize),
      );

      setQueryRef(prevQuery);
      dispatch({ type: "PREVIOUS_PAGE" });
    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err.message });
      onError?.(err);
    }
  }, [createQueryBase, pageSize, state.loading, state.page]);

  // Handle explicit re-render
  const handleRender = useCallback(async () => {
    await handleGetDocuments();
  }, [handleGetDocuments]);

  const pagesCount = useMemo(() => {
    if (!state.totalCount) return 0;
    return Math.ceil(state.totalCount / pageSize);
  }, [pageSize, state.totalCount]);

  const isDisabledNext = useMemo(() => {
    return state.loading || pagesCount <= state.page + 1 || !!state.error;
  }, [pagesCount, state.error, state.loading, state.page]);

  const isDisabledPrev = useMemo(() => {
    return state.loading || state.page === 0;
  }, [state.loading, state.page]);

  useEffect(() => {
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
    };
  }, []);

  return {
    data: state.data,
    error: state.error,
    loading: state.loading,
    handleGetNextPage,
    handleGetPreviousPage,
    page: state.page,
    isDisabledNext,
    isDisabledPrev,
    count: { count: state.totalCount, HandleRender: handleRender },
    pagesCount,
    handleRender,
  };
};
