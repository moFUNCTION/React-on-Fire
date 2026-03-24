/**
 * react-on-fire
 *
 * React Firebase library with Firestore, Auth, Storage, and FCM.
 *
 * @packageDocumentation
 */

// =============================================================================
// PROVIDER & CORE
// =============================================================================

export {
  FirebaseProvider,
  useConfigProvider,
  AuthProvider,
  useFirebaseAuth,
} from "./Provider/index";

// =============================================================================
// FIRESTORE
// =============================================================================

export {
  CollectionHandler,
  Document,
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
} from "./Firestore/index";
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
  UseDocumentOperationsConfig,
  UseDocumentConfig,
  UseDocumentSnapshotConfig,
} from "./Firestore/index";

// =============================================================================
// AUTH
// =============================================================================

export { useAuth } from "./Auth/index";
export {
  useAuthActionResetPassword,
  useAuthActionVerifyEmail,
  useAuthActionRecoverEmail,
  useAuthActionParams,
  isSupportedAuthActionMode,
} from "./Auth/index";
export type {
  UseAuthConfig,
  UseAuthState,
  UseAuthReturn,
  AuthErrorTranslations,
  SignUpParams,
  SocialAuthOptions,
  AuthResponse,
  UserFieldsType,
  UserFieldsWriteType,
  UserFieldsReadType,
  AuthActionMode,
  AuthActionQueryParams,
  AuthActionState,
  UseAuthActionResetPasswordReturn,
  UseAuthActionVerifyEmailReturn,
  UseAuthActionRecoverEmailReturn,
} from "./Auth/index";

// =============================================================================
// STORAGE
// =============================================================================

export {
  StorageHandler,
  UploadFiles,
  useFirebaseStorage,
  useStorageHandler,
  useUploadFiles,
} from "./Storage/index";
export type {
  UploadConfig,
  FileInfo,
  FolderInfo,
  UploadProgress,
  StorageBatchOperationResult,
  StringFormat,
  UploadFilesInput,
  UploadResult,
} from "./Storage/index";

// =============================================================================
// UTILITIES
// =============================================================================

export { useServerTime } from "./Utilities/Index";

// =============================================================================
// CLOUD MESSAGING (FCM)
// =============================================================================

export {
  useFirebaseMessaging,
  type UseFirebaseMessagingOptions,
  type UseFirebaseMessagingReturn,
  callSubscribeFcmTopics,
  callSendAdminNotification,
  type NotificationAudience,
  type AdminNotificationRoleFilter,
  type SendAdminNotificationInput,
} from "./Messaging/index";

// =============================================================================
// COMMON
// =============================================================================

export { isFirestoreValue, getFirebaseErrorMessage } from "./Common/index";
export type { FirebaseLocale } from "./Common/index";
