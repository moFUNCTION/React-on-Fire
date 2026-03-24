import { useMemo } from "react";
import type { OrderByQuery, WhereQuery } from "../helpers/CollectionHandler";

/**
 * Stabilize `whereQueries` identity for hook dependency arrays (same pattern as
 * `useCollectionWithPagination`).
 */
export function useStableWhereQueries(whereQueries: WhereQuery[]): WhereQuery[] {
  return useMemo(() => whereQueries, [JSON.stringify(whereQueries)]);
}

/**
 * Stabilize `orderByQueries` identity for hook dependency arrays.
 */
export function useStableOrderByQueries(
  orderByQueries: OrderByQuery[],
): OrderByQuery[] {
  return useMemo(() => orderByQueries, [JSON.stringify(orderByQueries)]);
}

/** Skip Firestore fetch when a filter value is still undefined (dependent data loading). */
export function hasUndefinedWhereValue(whereQueries: WhereQuery[]): boolean {
  return whereQueries.some((q) => q.value === undefined);
}
