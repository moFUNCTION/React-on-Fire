/**
 * Storage Service
 * Firebase Storage helpers for uploads, downloads, metadata, and file management.
 */

export { StorageHandler } from "./helpers/StorageHandler";
export {
  UploadFiles,
  type UploadFilesInput,
  type UploadResult,
} from "./helpers/uploadFile";
export {
  useFirebaseStorage,
  useStorageHandler,
  useUploadFiles,
} from "./storageHooks";

export type {
  UploadConfig,
  FileInfo,
  FolderInfo,
  UploadProgress,
  BatchOperationResult as StorageBatchOperationResult,
  StringFormat,
} from "./helpers/StorageHandler";
