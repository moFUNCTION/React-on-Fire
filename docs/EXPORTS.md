# Library Exports Reference

Complete export reference for `@repo/react-fire`.

## Import Paths

| Path | Contents |
|------|----------|
| `@repo/react-fire` | All exports |
| `@repo/react-fire/firestore` | Firestore hooks, helpers, types |
| `@repo/react-fire/auth` | Auth hooks, types |
| `@repo/react-fire/storage` | Storage handler, UploadFiles, types |
| `@repo/react-fire/embeddings` | Embeddings handler, hooks, types |
| `@repo/react-fire/provider` | FirebaseProvider, useConfigProvider, AuthProvider |
| `@repo/react-fire/common` | Error translation, Firestore validation |
| `@repo/react-fire/utilities` | useServerTime |

---

## Provider & Core

| Export | Type | Description |
|--------|------|-------------|
| `FirebaseProvider` | Component | Firebase context provider |
| `useConfigProvider` | Hook | Access Firebase services |
| `AuthProvider` | Component | Auth state provider |
| `useFirebaseAuth` | Hook | Access auth from context |

---

## Firestore

**Classes:** `CollectionHandler`, `Document`

**Hooks:** `useDocumentOperations`, `useDocument`, `useDocumentSnapshot`, `useCollectionWithPagination`, `useCollectionAggregates`, `useBatchUpdate`, `useBatchDelete`, `useBatchCreate`, `useSearchByField`, `useSearchByPrefix`, `useSearchByNumericRange`, `useSearchByDateRange`, `useSearchByComparison`, `useAdvancedSearch`, `useSearchByArrayContains`, `useSearchByOrCondition`, `useCheckCollectionExists`, `useGetCollectionSize`, `useGetDistinctValues`, `useGetDocumentsWithFields`, `useExportCollectionAsJSON`, `useGenericQuery`, `useGetDocumentsInRange`, `useGetOrderedDocuments`

**Types:** `FirestoreOperator`, `WhereQuery`, `OrderByQuery`, `AggregationConfig`, `PaginationOptions`, `QueryOptions`, `CollectionData`, `AggregateResult`, `BatchOperationResult`, `DocumentData`, `UseDocumentOperationsConfig`, `UseDocumentConfig`, `UseDocumentSnapshotConfig`

---

## Auth

**Hooks:** `useAuth`

**Types:** `UseAuthConfig`, `UseAuthState`, `UseAuthReturn`, `SignUpParams`, `SocialAuthOptions`, `AuthResponse`, `UserFieldsType`, `UserFieldsWriteType`, `UserFieldsReadType`

---

## Storage

**Exports:** `StorageHandler`, `UploadFiles`

**Types:** `UploadConfig`, `FileInfo`, `FolderInfo`, `UploadProgress`, `StorageBatchOperationResult`, `StringFormat`

---

## Embeddings

**Exports:** `EmbeddingsHandler`, `Embeddings`, `getEmbeddingsHandler`, `useEmbeddings`, `useSimpleEmbed`, `useSimpleBatchEmbed`, `useSimpleSearch`

**Types:** `EmbeddingResult`, `BatchEmbeddingResult`, `SimilarityResult`, `SimilarityMatrixResult`, `SearchResultItem`, `SemanticSearchResult`, `ClusterResult`, `ProgressData`, `EmbeddingsOptions`, `UseEmbeddingsState`

---

## Utilities

**Hooks:** `useServerTime`

---

## Common

**Exports:** `isFirestoreValue`, `getFirebaseErrorMessage`

**Types:** `FirebaseLocale`
