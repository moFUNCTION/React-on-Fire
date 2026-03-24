/**
 * Collection Handler Hooks
 *
 * This module provides comprehensive React hooks for interacting with Firestore collections
 * and documents. Hooks are organized by functionality:
 *
 * DOCUMENT HOOKS (using Document class):
 * - useDocumentOperations - All CRUD, array, and utility operations for a single document
 * - useDocument - Fetch document with optional real-time subscription
 * - useDocumentSnapshot - Real-time document listener
 *
 * COLLECTION HOOKS (using CollectionHandler):
 * 1. Pagination - useCollectionWithPagination
 *    - Cursor-based pagination with support for where queries, orderBy, and real-time listeners
 *
 * 2. Aggregates - useCollectionAggregates
 *    - Count, sum, and average operations with optional real-time updates
 *
 * 3. Batch Operations - useBatchUpdate, useBatchDelete, useBatchCreate
 *    - Efficiently handle bulk document operations
 *
 * 4. Search Queries - useSearchByField, useSearchByPrefix, useSearchByNumericRange, etc.
 *    - Various search methods optimized for different query patterns
 *
 * 5. Utility Queries - useCheckCollectionExists, useGetCollectionSize, useGetDistinctValues, etc.
 *    - General-purpose utility methods for collection operations
 */

// Document hooks (Document class)
export { useDocumentOperations } from "./useDocumentOperations";
export type { UseDocumentOperationsConfig } from "./useDocumentOperations";

export { useDocument } from "./useDocument";
export type { UseDocumentConfig } from "./useDocument";

export { useDocumentSnapshot } from "./useDocumentSnapshot";
export type { UseDocumentSnapshotConfig } from "./useDocumentSnapshot";

// Pagination hooks
export { useCollectionWithPagination } from "./useCollectionWithPagination";

// Aggregation hooks
export { useCollectionAggregates } from "./useCollectionAggregates";

// Batch operation hooks
export {
  useBatchUpdate,
  useBatchDelete,
  useBatchCreate,
} from "./useBatchOperations";

// Search query hooks
export {
  useSearchByField,
  useSearchByPrefix,
  useSearchByNumericRange,
  useSearchByDateRange,
  useSearchByComparison,
  useAdvancedSearch,
  useSearchByArrayContains,
  useSearchByOrCondition,
} from "./useSearchQueries";

// Utility query hooks
export {
  useCheckCollectionExists,
  useGetCollectionSize,
  useGetDistinctValues,
  useGetDocumentsWithFields,
  useExportCollectionAsJSON,
  useGenericQuery,
  useGetDocumentsInRange,
  useGetOrderedDocuments,
} from "./useUtilityQueries";
