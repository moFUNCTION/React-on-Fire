import { useCallback, useMemo, useReducer, useRef } from "react";
import { CollectionHandler } from "../helpers/CollectionHandler";
import type {
  AggregationConfig,
  AggregateResult,
  WhereQuery,
} from "../helpers/CollectionHandler";
import { useConfigProvider } from "../../Provider/ConfigProvider";
import {
  hasUndefinedWhereValue,
  useStableWhereQueries,
} from "./useStableCollectionQueries";

// ============================================================================
// TYPES
// ============================================================================

interface AggregatesState {
  data: AggregateResult | null;
  loading: boolean;
  error: Error | null;
  unsubscribe: (() => void) | null;
}

type AggregatesAction =
  | { type: "FETCH_START" }
  | { type: "FETCH_SUCCESS"; payload: AggregateResult }
  | { type: "FETCH_ERROR"; payload: Error }
  | { type: "SET_UNSUBSCRIBE"; payload: (() => void) | null }
  | { type: "RESET" };

const initialState: AggregatesState = {
  data: null,
  loading: false,
  error: null,
  unsubscribe: null,
};

const aggregatesReducer = (
  state: AggregatesState,
  action: AggregatesAction
): AggregatesState => {
  switch (action.type) {
    case "FETCH_START":
      return { ...state, loading: true, error: null };
    case "FETCH_SUCCESS":
      return { ...state, data: action.payload, loading: false };
    case "FETCH_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "SET_UNSUBSCRIBE":
      return { ...state, unsubscribe: action.payload };
    case "RESET":
      return initialState;
    default:
      return state;
  }
};

// ============================================================================
// HOOK
// ============================================================================

interface UseAggregatesConfig {
  collectionName: string;
  isCollectionGroup?: boolean;
  aggregations: AggregationConfig[];
  whereQueries?: WhereQuery[];
  isRealtime?: boolean;
  /** When true, skips aggregate fetch (e.g. waiting on parent/URL params), same as pagination hook. */
  isDependantLoading?: boolean;
  onError?: (error: Error) => void;
}

/**
 * Hook for managing collection aggregates (count, sum, average)
 */
export const useCollectionAggregates = ({
  collectionName,
  isCollectionGroup = false,
  aggregations,
  whereQueries = [],
  isRealtime = false,
  isDependantLoading = false,
  onError,
}: UseAggregatesConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(aggregatesReducer, initialState);
  const realtimeUnsubRef = useRef<(() => void) | null>(null);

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

  // Memoize aggregations and queries
  const memoAggregations = useMemo(
    () => aggregations,
    [JSON.stringify(aggregations)]
  );

  const memoWhereQueries = useStableWhereQueries(whereQueries);
  const whereFilter =
    memoWhereQueries.length > 0 ? memoWhereQueries : undefined;

  // Fetch aggregates once or subscribe to real-time changes
  const fetchAggregates = useCallback(async () => {
    try {
      if (realtimeUnsubRef.current) {
        realtimeUnsubRef.current();
        realtimeUnsubRef.current = null;
      }

      if (isDependantLoading || hasUndefinedWhereValue(memoWhereQueries)) {
        dispatch({ type: "FETCH_SUCCESS", payload: {} });
        return;
      }

      dispatch({ type: "FETCH_START" });

      if (isRealtime) {
        // Setup real-time listener for aggregates
        const unsubFunc = collectionHandler.onAggregatesChange(
          memoAggregations,
          (data) => {
            dispatch({ type: "FETCH_SUCCESS", payload: data });
          },
          (error) => {
            dispatch({ type: "FETCH_ERROR", payload: error });
            onError?.(error);
          },
          whereFilter
        );

        realtimeUnsubRef.current = unsubFunc;
        dispatch({ type: "SET_UNSUBSCRIBE", payload: unsubFunc });
      } else {
        // One-time fetch
        const data = await collectionHandler.getAggregates(
          memoAggregations,
          whereFilter
        );

        dispatch({ type: "FETCH_SUCCESS", payload: data });
      }
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err });
      onError?.(err);
    }
  }, [
    collectionHandler,
    memoAggregations,
    memoWhereQueries,
    isRealtime,
    isDependantLoading,
    onError,
  ]);

  // Convenience methods for specific aggregations
  const count = useCallback(async () => {
    try {
      if (isDependantLoading || hasUndefinedWhereValue(memoWhereQueries)) {
        dispatch({ type: "FETCH_SUCCESS", payload: { count: 0 } });
        return 0;
      }
      dispatch({ type: "FETCH_START" });
      const result = await collectionHandler.countDocuments(whereFilter);
      dispatch({
        type: "FETCH_SUCCESS",
        payload: { count: result },
      });
      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      dispatch({ type: "FETCH_ERROR", payload: err });
      onError?.(err);
      return 0;
    }
  }, [collectionHandler, whereFilter, memoWhereQueries, isDependantLoading, onError]);

  const sum = useCallback(
    async (field: string) => {
      try {
        if (isDependantLoading || hasUndefinedWhereValue(memoWhereQueries)) {
          dispatch({ type: "FETCH_SUCCESS", payload: { [field]: 0 } });
          return 0;
        }
        dispatch({ type: "FETCH_START" });
        const result = await collectionHandler.sumField(field, whereFilter);
        dispatch({
          type: "FETCH_SUCCESS",
          payload: { [field]: result },
        });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        return 0;
      }
    },
    [collectionHandler, whereFilter, memoWhereQueries, isDependantLoading, onError]
  );

  const average = useCallback(
    async (field: string) => {
      try {
        if (isDependantLoading || hasUndefinedWhereValue(memoWhereQueries)) {
          dispatch({ type: "FETCH_SUCCESS", payload: { [field]: 0 } });
          return 0;
        }
        dispatch({ type: "FETCH_START" });
        const result = await collectionHandler.averageField(field, whereFilter);
        dispatch({
          type: "FETCH_SUCCESS",
          payload: { [field]: result },
        });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        dispatch({ type: "FETCH_ERROR", payload: err });
        onError?.(err);
        return 0;
      }
    },
    [collectionHandler, whereFilter, memoWhereQueries, isDependantLoading, onError]
  );

  // Stop real-time listener
  const stopListening = useCallback(() => {
    if (realtimeUnsubRef.current) {
      realtimeUnsubRef.current();
      realtimeUnsubRef.current = null;
    }
    if (state.unsubscribe) {
      state.unsubscribe();
      dispatch({ type: "SET_UNSUBSCRIBE", payload: null });
    }
  }, [state.unsubscribe]);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    fetchAggregates,
    count,
    sum,
    average,
    stopListening,
  };
};
