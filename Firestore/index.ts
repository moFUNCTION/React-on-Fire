/**
 * Firestore Service
 * Hooks, helpers, and types for Firestore operations.
 */

export {
  CollectionHandler,
  Document,
} from "./helpers/Index";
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
  DocumentData,
} from "./helpers/Index";

export {
  useDocumentOperations,
  useDocument,
  useDocumentSnapshot,
  useCollectionWithPagination,
  useCollectionAggregates,
  useBatchUpdate,
  useBatchDelete,
  useBatchCreate,
  useSearchByField,
  useSearchByPrefix,
  useSearchByNumericRange,
  useSearchByDateRange,
  useSearchByComparison,
  useAdvancedSearch,
  useSearchByArrayContains,
  useSearchByOrCondition,
  useCheckCollectionExists,
  useGetCollectionSize,
  useGetDistinctValues,
  useGetDocumentsWithFields,
  useExportCollectionAsJSON,
  useGenericQuery,
  useGetDocumentsInRange,
  useGetOrderedDocuments,
} from "./hooks/index";
export type {
  UseDocumentOperationsConfig,
  UseDocumentConfig,
  UseDocumentSnapshotConfig,
} from "./hooks/index";
