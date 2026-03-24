# Storage Service

Firebase Storage helpers for uploads, downloads, metadata, and file management.

## React hooks (Storage instance + `StorageHandler`)

See **`Storage/storageHooks.ts`** for the full reference table. Summary:

| Export | Purpose |
|--------|---------|
| `useFirebaseStorage()` | Returns `storage` from `useConfigProvider()` (`getStorage(app)`). |
| `useStorageHandler(basePath?)` | Memoized `StorageHandler`; `storage` always from `useConfigProvider()`. |
| `useUploadFiles()` | Returns a function that calls `UploadFiles` with context `storage` — **do not pass `storage`**. |
| `useConfigProvider().storage` | Same instance as the hooks above. |
| `useAuth` (config) | Receives `storage` for profile uploads via `User` helper. |
| `UploadFiles` | Low-level async helper: requires `storage` in args — prefer **`useUploadFiles()`** in UI code. |

```tsx
import {
  useFirebaseStorage,
  useStorageHandler,
  useUploadFiles,
} from "@repo/react-fire";

const storage = useFirebaseStorage(); // same as useConfigProvider().storage
const handler = useStorageHandler("uploads");

const uploadFiles = useUploadFiles();
await uploadFiles({ files: [file], StoragePath: "docs" });
```

## StorageHandler Class

Core handler for storage operations. Initialize with a Firebase Storage instance and optional base path.

```tsx
import { StorageHandler, useConfigProvider } from "@repo/react-fire";

function MyComponent() {
  const { storage } = useConfigProvider();
  const handler = new StorageHandler({
    storage,
    basePath: "uploads", // optional prefix for all paths
  });

  // Use handler methods...
}
```

---

## Upload Operations

### uploadFile

Simple upload, returns `FileInfo`:

```ts
const fileInfo = await handler.uploadFile("images/photo.jpg", file, metadata);
// { name, fullPath, downloadURL, size, contentType, timeCreated, ... }
```

### uploadFileWithProgress

Resumable upload with progress callbacks:

```ts
const uploadTask = handler.uploadFileWithProgress(
  "videos/clip.mp4",
  file,
  {
    metadata: { contentType: "video/mp4" },
    onProgress: (progress) => console.log(`${progress}%`),
    onComplete: (url) => console.log("Done:", url),
    onError: (err) => console.error(err),
  }
);

// Optional: cancel
uploadTask.cancel();
```

### uploadString

Upload base64, data URL, or raw string:

```ts
await handler.uploadString(path, base64Data, "base64", metadata);
// format: "raw" | "base64" | "base64url" | "data_url"
```

### uploadBase64Image

Helper for base64 images:

```ts
await handler.uploadBase64Image(
  "images/avatar.jpg",
  base64Data,
  "image/jpeg"
);
```

### uploadMultipleFiles

Batch upload:

```ts
const result = await handler.uploadMultipleFiles([
  { path: "a.jpg", file: file1 },
  { path: "b.jpg", file: file2 },
]);
// { success, processedCount, failedPaths? }
```

---

## Download & URL Operations

```ts
const url = await handler.getDownloadURL("images/photo.jpg");
const blob = await handler.downloadFile("images/photo.jpg");
const dataURL = await handler.downloadFileAsDataURL("images/photo.jpg");
```

---

## Delete Operations

```ts
await handler.deleteFile("images/photo.jpg");

const result = await handler.deleteMultipleFiles([
  "a.jpg",
  "b.jpg",
]);
// { success, processedCount, failedPaths? }

await handler.deleteFolder("temp/");
```

---

## Metadata Operations

```ts
const metadata = await handler.getMetadata("images/photo.jpg");
await handler.updateMetadata("images/photo.jpg", {
  customMetadata: { alt: "Description" },
});
const fileInfo = await handler.getFileInfo("images/photo.jpg");
```

---

## List Operations

```ts
const files = await handler.listFiles("images/");

const folderInfo = await handler.listFolder("images/");
// { name, fullPath, files, folders, totalFiles, totalFolders }

const allFiles = await handler.listAllFilesRecursive("docs/");

const matched = await handler.searchFiles("images/", /\.jpg$/i, true);

const filtered = await handler.filterFilesBySize("images/", 1000, 5000000);
const byType = await handler.filterFilesByType("images/", "image/");
```

---

## Utility Methods

```ts
const exists = await handler.fileExists("images/photo.jpg");
const size = await handler.getFolderSize("images/", true);
const count = await handler.getFileCount("images/");

await handler.copyFile("a.jpg", "backup/a.jpg");
await handler.moveFile("a.jpg", "archive/a.jpg");
await handler.renameFile("old.jpg", "new.jpg");

// Static helpers
StorageHandler.formatFileSize(1024); // "1 KB"
StorageHandler.getFileExtension("photo.jpg"); // "jpg"
StorageHandler.getFileName("folder/photo.jpg"); // "photo.jpg"
StorageHandler.generateUniqueFileName("photo.jpg"); // "photo_123_abc.jpg"
```

---

## Types

| Type | Description |
|------|-------------|
| `UploadConfig` | `{ metadata?, onProgress?, onComplete?, onError? }` |
| `FileInfo` | `{ name, fullPath, downloadURL, size, contentType, timeCreated, ... }` |
| `FolderInfo` | `{ name, fullPath, files, folders, totalFiles, totalFolders }` |
| `UploadProgress` | `{ bytesTransferred, totalBytes, progress, state }` |
| `BatchOperationResult` | `{ success, processedCount, failedPaths? }` |

---

## UploadFiles Helper

Standalone function for multi-file upload with progress:

```tsx
import { UploadFiles } from "@repo/react-fire";

const results = await UploadFiles({
  files: [file1, file2],
  StoragePath: "uploads/images",
  storage,
  onUploadProgress: ({ progress, fileName, state }) => {
    console.log(`${fileName}: ${progress}%`);
  },
});
// [{ URL, Path }, ...]
```

---

## Usage with useConfigProvider

Storage hooks typically use the shared context:

```tsx
import { useConfigProvider } from "@repo/react-fire";

function UploadComponent() {
  const { storage } = useConfigProvider();
  const handler = useMemo(
    () => new StorageHandler({ storage, basePath: "uploads" }),
    [storage]
  );

  const handleUpload = async (file: File) => {
    const path = `images/${Date.now()}_${file.name}`;
    const info = await handler.uploadFile(path, file);
    return info.downloadURL;
  };

  return <input type="file" onChange={(e) => handleUpload(e.target.files[0])} />;
}
```
