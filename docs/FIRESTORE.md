# Firestore Service

Firestore hooks and helpers for interacting with Firestore collections and documents. Built on the `Document` and `CollectionHandler` classes.

## Prerequisites

Wrap your app with `FirebaseProvider` so `useConfigProvider()` provides the Firestore instance:

```tsx
import { FirebaseProvider } from "@repo/react-fire";

<FirebaseProvider config={firebaseConfig}>
  <App />
</FirebaseProvider>
```

## Document Hooks

### useDocumentOperations

Full CRUD and utility operations for a single document via the `Document` class.

| Config | Type | Description |
|--------|------|-------------|
| `collectionName` | `string` | Firestore collection path |
| `documentId` | `string` | Document ID |
| `onError` | `(error: Error) => void` | Optional error callback |

**Returns:** Object with document operations and state.

```tsx
const {
  getDocument,
  documentExists,
  createDocument,
  updateDocument,
  deleteDocument,
  incrementField,
  addToArray,
  removeFromArray,
  cloneDocument,
  loading,
  error,
  reset,
} = useDocumentOperations({
  collectionName: "users",
  documentId: "user123",
});

await getDocument();
await updateDocument({ name: "John" });
await incrementField("views", 1);
```

**Operations:**
- **Read:** `getDocument`, `documentExists`, `getDocumentFields`, `fieldExists`, `documentWithFieldExists`, `exportAsJSON`, `getDocumentSize`
- **Write:** `createDocument`, `setDocument`, `updateDocument`, `deleteDocument`
- **Array:** `incrementField`, `addToArray`, `removeFromArray`
- **Utility:** `cloneDocument`

---

### useDocument

Fetch a document with optional real-time subscription.

| Config | Type | Description |
|--------|------|-------------|
| `collectionName` | `string` | Collection path |
| `documentId` | `string \| null` | Document ID or `null` to skip |
| `subscribe` | `boolean` | Enable real-time updates (default: `false`) |
| `enabled` | `boolean` | Enable fetch (default: `true`) |
| `onError` | `(error: Error) => void` | Optional error callback |

```tsx
const { data, loading, error, refetch } = useDocument({
  collectionName: "products",
  documentId: productId,
  subscribe: true,
});
```

---

### useDocumentSnapshot

Real-time listener for a single document.

| Config | Type | Description |
|--------|------|-------------|
| `collectionName` | `string` | Collection path |
| `documentId` | `string \| null` | Document ID |
| `enabled` | `boolean` | Enable listener (default: `true`) |
| `onError` | `(error: Error) => void` | Optional error callback |

```tsx
const { data, loading, error } = useDocumentSnapshot({
  collectionName: "chat",
  documentId: chatId,
});
```

---

## Collection Hooks

### useCollectionWithPagination

Cursor-based pagination with optional real-time updates.

| Config | Type | Description |
|--------|------|-------------|
| `collectionName` | `string` | Collection path |
| `pageSize` | `number` | Page size (default: 10) |
| `whereQueries` | `WhereQuery[]` | Filter conditions |
| `orderByQueries` | `OrderByQuery[]` | Sort conditions |
| `isRealtime` | `boolean` | Real-time updates |
| `isDependantLoading` | `boolean` | Wait for valid query before loading |
| `onError` | `(error: Error) => void` | Error callback |

```tsx
const {
  data,
  loading,
  page,
  pagesCount,
  handleGetNextPage,
  handleGetPreviousPage,
  hasNext,
  hasPrev,
  count,
} = useCollectionWithPagination({
  collectionName: "posts",
  pageSize: 20,
  whereQueries: [{ field: "published", operator: "==", value: true }],
  orderByQueries: [{ field: "createdAt", direction: "desc" }],
});
```

---

### useCollectionAggregates

Aggregations (count, sum, average) with optional real-time updates.

| Config | Type | Description |
|--------|------|-------------|
| `collectionName` | `string` | Collection path |
| `aggregations` | `AggregationConfig[]` | Aggregation definitions |
| `whereQueries` | `WhereQuery[]` | Optional filters |
| `isRealtime` | `boolean` | Real-time updates |
| `onError` | `(error: Error) => void` | Error callback |

```tsx
const { data, fetchAggregates, count, sum, average, stopListening } =
  useCollectionAggregates({
    collectionName: "orders",
    aggregations: [
      { type: "count", key: "total" },
      { type: "sum", field: "amount", key: "revenue" },
    ],
    whereQueries: [{ field: "status", operator: "==", value: "completed" }],
  });
```

---

### useBatchUpdate, useBatchDelete, useBatchCreate

Batch operations (up to 500 documents per call).

```tsx
const { batchUpdate, loading, result } = useBatchUpdate({
  collectionName: "items",
});
await batchUpdate([
  { docId: "1", data: { status: "active" } },
  { docId: "2", data: { status: "active" } },
]);

const { batchDelete } = useBatchDelete({ collectionName: "items" });
await batchDelete(["id1", "id2"]);

const { batchCreate } = useBatchCreate({ collectionName: "items" });
await batchCreate([
  { data: { name: "Item 1" } },
  { docId: "custom-id", data: { name: "Item 2" } },
]);
```

---

## Search Hooks

| Hook | Description |
|------|-------------|
| `useSearchByField` | Exact field match |
| `useSearchByPrefix` | Prefix (startsWith) search |
| `useSearchByNumericRange` | Numeric range |
| `useSearchByDateRange` | Date range |
| `useSearchByComparison` | `>`, `<`, `!=` |
| `useAdvancedSearch` | Multiple conditions |
| `useSearchByArrayContains` | `array-contains` |
| `useSearchByOrCondition` | `in` (OR) |

Each returns `search`, `handleGetNextPage`, `handleGetPreviousPage`, `resetSearch`, and pagination state.

---

## Utility Hooks

| Hook | Description |
|------|-------------|
| `useCheckCollectionExists` | Check if collection has documents |
| `useGetCollectionSize` | Document count |
| `useGetDistinctValues` | Distinct values for a field |
| `useGetDocumentsWithFields` | Project specific fields |
| `useExportCollectionAsJSON` | Export collection as JSON |
| `useGenericQuery` | Custom query options |
| `useGetDocumentsInRange` | Documents in field range |
| `useGetOrderedDocuments` | Documents ordered by field |

---

## Document Class

Direct usage of the `Document` class (usually via `useDocumentOperations`):

```ts
import { Document } from "@repo/react-fire";

const doc = new Document({
  id: "doc-id",
  firestore,
  $collection: "collectionName",
});

await doc.getDocument();
await doc.createDocument({ name: "test" });
await doc.updateDocument({ name: "updated" });
await doc.deleteDocument();
```

---

## Types

- `DocumentData` – document shape
- `WhereQuery` – `{ field, operator, value }`
- `OrderByQuery` – `{ field, direction? }`
- `AggregationConfig` – `{ type: "count"|"sum"|"average", field?, key? }`
