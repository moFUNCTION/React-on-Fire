/**
 * Firestore Helpers
 * Core classes and types for Firestore operations.
 */

export { CollectionHandler } from "./CollectionHandler";
export { Document } from "./Document";

export type {
  FirestoreOperator,
  WhereQuery,
  OrderByQuery,
  AggregationConfig,
  PaginationOptions,
  QueryOptions,
  CollectionData,
  AggregateResult,
  BatchOperationResult,
} from "./CollectionHandler";

export type { DocumentData } from "./Document";
