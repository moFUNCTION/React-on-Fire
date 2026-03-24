import {
  type FirebaseStorage,
  ref,
  uploadBytes,
  uploadBytesResumable,
  uploadString,
  getDownloadURL,
  deleteObject,
  listAll,
  getMetadata,
  updateMetadata,
  type StorageReference,
  type UploadMetadata,
  type FullMetadata,
  type UploadTask,
  type UploadResult,
  type ListResult,
  type SettableMetadata,
} from "firebase/storage";

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

/**
 * File upload configuration
 */
export interface UploadConfig {
  metadata?: UploadMetadata;
  onProgress?: (progress: number) => void;
  onComplete?: (downloadURL: string) => void;
  onError?: (error: Error) => void;
}

/**
 * File information
 */
export interface FileInfo {
  name: string;
  fullPath: string;
  downloadURL: string;
  size: number;
  contentType?: string;
  timeCreated: string;
  updated: string;
  bucket: string;
  metadata?: FullMetadata;
}

/**
 * Folder information
 */
export interface FolderInfo {
  name: string;
  fullPath: string;
  files: FileInfo[];
  folders: string[];
  totalFiles: number;
  totalFolders: number;
}

/**
 * Upload progress information
 */
export interface UploadProgress {
  bytesTransferred: number;
  totalBytes: number;
  progress: number; // 0-100
  state: "running" | "paused" | "success" | "canceled" | "error";
}

/**
 * Batch operation result
 */
export interface BatchOperationResult {
  success: boolean;
  processedCount: number;
  failedPaths?: string[];
  error?: string;
}

/**
 * String format for uploadString
 */
export type StringFormat = "raw" | "base64" | "base64url" | "data_url";

// ============================================================================
// STORAGE HANDLER CLASS
// ============================================================================

export class StorageHandler {
  private readonly storage: FirebaseStorage;
  private readonly basePath: string;

  constructor({
    storage,
    basePath = "",
  }: {
    storage: FirebaseStorage;
    basePath?: string;
  }) {
    if (!storage) {
      throw new Error("Firebase Storage instance is required");
    }

    this.storage = storage;
    this.basePath = basePath;
  }

  // ========================================================================
  // PRIVATE HELPER METHODS
  // ========================================================================

  /**
   * Get storage reference for a path
   */
  private getRef(path: string): StorageReference {
    const fullPath = this.basePath
      ? `${this.basePath}/${path}`.replace(/\/+/g, "/")
      : path;
    return ref(this.storage, fullPath);
  }

  /**
   * Validate file
   */
  private validateFile(file: File | Blob, context: string): void {
    if (!file) {
      throw new Error(`${context}: File is required`);
    }
    if (!(file instanceof File || file instanceof Blob)) {
      throw new Error(`${context}: Invalid file type`);
    }
  }

  /**
   * Validate path
   */
  private validatePath(path: string, context: string): void {
    if (!path || typeof path !== "string") {
      throw new Error(`${context}: Path must be a non-empty string`);
    }
  }

  /**
   * Convert metadata to FileInfo
   */
  private async metadataToFileInfo(metadata: FullMetadata): Promise<FileInfo> {
    const downloadURL = await getDownloadURL(
      ref(this.storage, metadata.fullPath),
    );

    return {
      name: metadata.name,
      fullPath: metadata.fullPath,
      downloadURL,
      size: metadata.size,
      contentType: metadata.contentType || undefined,
      timeCreated: metadata.timeCreated,
      updated: metadata.updated,
      bucket: metadata.bucket,
      metadata,
    };
  }

  // ========================================================================
  // UPLOAD OPERATIONS
  // ========================================================================

  /**
   * Upload a file (simple upload)
   */
  async uploadFile(
    path: string,
    file: File | Blob,
    metadata?: UploadMetadata,
  ): Promise<FileInfo> {
    try {
      this.validatePath(path, "uploadFile");
      this.validateFile(file, "uploadFile");

      const storageRef = this.getRef(path);
      const result = await uploadBytes(storageRef, file, metadata);
      const downloadURL = await getDownloadURL(result.ref);

      return {
        name: result.metadata.name,
        fullPath: result.metadata.fullPath,
        downloadURL,
        size: result.metadata.size,
        contentType: result.metadata.contentType || undefined,
        timeCreated: result.metadata.timeCreated,
        updated: result.metadata.updated,
        bucket: result.metadata.bucket,
        metadata: result.metadata,
      };
    } catch (error) {
      throw new Error(
        `Failed to upload file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Upload a file with progress tracking (resumable upload)
   */
  uploadFileWithProgress(
    path: string,
    file: File | Blob,
    config: UploadConfig = {},
  ): UploadTask {
    try {
      this.validatePath(path, "uploadFileWithProgress");
      this.validateFile(file, "uploadFileWithProgress");

      const storageRef = this.getRef(path);
      const uploadTask = uploadBytesResumable(
        storageRef,
        file,
        config.metadata,
      );

      // Attach progress listener
      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const progress =
            (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          config.onProgress?.(progress);
        },
        (error) => {
          config.onError?.(error);
        },
        async () => {
          try {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            config.onComplete?.(downloadURL);
          } catch (error) {
            config.onError?.(
              error instanceof Error ? error : new Error(String(error)),
            );
          }
        },
      );

      return uploadTask;
    } catch (error) {
      throw new Error(
        `Failed to upload file with progress: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Upload a string (base64, data URL, etc.)
   */
  async uploadString(
    path: string,
    data: string,
    format: StringFormat = "raw",
    metadata?: UploadMetadata,
  ): Promise<FileInfo> {
    try {
      this.validatePath(path, "uploadString");

      if (!data || typeof data !== "string") {
        throw new Error("Data must be a non-empty string");
      }

      const storageRef = this.getRef(path);
      const result = await uploadString(storageRef, data, format, metadata);
      const downloadURL = await getDownloadURL(result.ref);

      return {
        name: result.metadata.name,
        fullPath: result.metadata.fullPath,
        downloadURL,
        size: result.metadata.size,
        contentType: result.metadata.contentType || undefined,
        timeCreated: result.metadata.timeCreated,
        updated: result.metadata.updated,
        bucket: result.metadata.bucket,
        metadata: result.metadata,
      };
    } catch (error) {
      throw new Error(
        `Failed to upload string: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Upload Base64 image
   */
  async uploadBase64Image(
    path: string,
    base64Data: string,
    contentType: string = "image/jpeg",
  ): Promise<FileInfo> {
    try {
      // Remove data URL prefix if present
      const base64String = base64Data.replace(/^data:image\/\w+;base64,/, "");

      return await this.uploadString(path, base64String, "base64", {
        contentType,
      });
    } catch (error) {
      throw new Error(
        `Failed to upload base64 image: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Upload multiple files
   */
  async uploadMultipleFiles(
    files: Array<{
      path: string;
      file: File | Blob;
      metadata?: UploadMetadata;
    }>,
  ): Promise<BatchOperationResult> {
    const results: FileInfo[] = [];
    const failedPaths: string[] = [];

    for (const { path, file, metadata } of files) {
      try {
        const result = await this.uploadFile(path, file, metadata);
        results.push(result);
      } catch (error) {
        failedPaths.push(path);
      }
    }

    return {
      success: failedPaths.length === 0,
      processedCount: results.length,
      failedPaths: failedPaths.length > 0 ? failedPaths : undefined,
    };
  }

  // ========================================================================
  // DOWNLOAD & URL OPERATIONS
  // ========================================================================

  /**
   * Get download URL for a file
   */
  async getDownloadURL(path: string): Promise<string> {
    try {
      this.validatePath(path, "getDownloadURL");

      const storageRef = this.getRef(path);
      return await getDownloadURL(storageRef);
    } catch (error) {
      throw new Error(
        `Failed to get download URL: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Download file as Blob
   */
  async downloadFile(path: string): Promise<Blob> {
    try {
      const downloadURL = await this.getDownloadURL(path);
      const response = await fetch(downloadURL);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.blob();
    } catch (error) {
      throw new Error(
        `Failed to download file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Download file as Data URL (base64)
   */
  async downloadFileAsDataURL(path: string): Promise<string> {
    try {
      const blob = await this.downloadFile(path);
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error) {
      throw new Error(
        `Failed to download file as data URL: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ========================================================================
  // DELETE OPERATIONS
  // ========================================================================

  /**
   * Delete a file
   */
  async deleteFile(path: string): Promise<void> {
    try {
      this.validatePath(path, "deleteFile");

      const storageRef = this.getRef(path);
      await deleteObject(storageRef);
    } catch (error) {
      throw new Error(
        `Failed to delete file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Delete multiple files
   */
  async deleteMultipleFiles(paths: string[]): Promise<BatchOperationResult> {
    const failedPaths: string[] = [];
    let processedCount = 0;

    for (const path of paths) {
      try {
        await this.deleteFile(path);
        processedCount++;
      } catch (error) {
        failedPaths.push(path);
      }
    }

    return {
      success: failedPaths.length === 0,
      processedCount,
      failedPaths: failedPaths.length > 0 ? failedPaths : undefined,
    };
  }

  /**
   * Delete all files in a folder
   */
  async deleteFolder(folderPath: string): Promise<BatchOperationResult> {
    try {
      const files = await this.listFiles(folderPath);
      const paths = files.map((file) => file.fullPath);
      return await this.deleteMultipleFiles(paths);
    } catch (error) {
      throw new Error(
        `Failed to delete folder: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ========================================================================
  // METADATA OPERATIONS
  // ========================================================================

  /**
   * Get file metadata
   */
  async getMetadata(path: string): Promise<FullMetadata> {
    try {
      this.validatePath(path, "getMetadata");

      const storageRef = this.getRef(path);
      return await getMetadata(storageRef);
    } catch (error) {
      throw new Error(
        `Failed to get metadata: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Update file metadata
   */
  async updateMetadata(
    path: string,
    metadata: SettableMetadata,
  ): Promise<FullMetadata> {
    try {
      this.validatePath(path, "updateMetadata");

      const storageRef = this.getRef(path);
      return await updateMetadata(storageRef, metadata);
    } catch (error) {
      throw new Error(
        `Failed to update metadata: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get file info (metadata + download URL)
   */
  async getFileInfo(path: string): Promise<FileInfo> {
    try {
      const metadata = await this.getMetadata(path);
      return await this.metadataToFileInfo(metadata);
    } catch (error) {
      throw new Error(
        `Failed to get file info: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ========================================================================
  // LIST OPERATIONS
  // ========================================================================

  /**
   * List all files in a folder
   */
  async listFiles(folderPath: string = ""): Promise<FileInfo[]> {
    try {
      const storageRef = this.getRef(folderPath);
      const result = await listAll(storageRef);

      const filesPromises = result.items.map(async (itemRef) => {
        const metadata = await getMetadata(itemRef);
        return await this.metadataToFileInfo(metadata);
      });

      return await Promise.all(filesPromises);
    } catch (error) {
      throw new Error(
        `Failed to list files: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * List files and folders in a directory
   */
  async listFolder(folderPath: string = ""): Promise<FolderInfo> {
    try {
      const storageRef = this.getRef(folderPath);
      const result = await listAll(storageRef);

      const filesPromises = result.items.map(async (itemRef) => {
        const metadata = await getMetadata(itemRef);
        return await this.metadataToFileInfo(metadata);
      });

      const files = await Promise.all(filesPromises);
      const folders = result.prefixes.map((prefix) => prefix.fullPath);

      return {
        name: storageRef.name,
        fullPath: storageRef.fullPath,
        files,
        folders,
        totalFiles: files.length,
        totalFolders: folders.length,
      };
    } catch (error) {
      throw new Error(
        `Failed to list folder: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * List all files recursively
   */
  async listAllFilesRecursive(folderPath: string = ""): Promise<FileInfo[]> {
    try {
      const allFiles: FileInfo[] = [];
      const folders = [folderPath];

      while (folders.length > 0) {
        const currentFolder = folders.pop()!;
        const folderInfo = await this.listFolder(currentFolder);

        allFiles.push(...folderInfo.files);
        folders.push(...folderInfo.folders);
      }

      return allFiles;
    } catch (error) {
      throw new Error(
        `Failed to list all files recursively: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Search files by name pattern
   */
  async searchFiles(
    folderPath: string,
    pattern: string | RegExp,
    recursive: boolean = false,
  ): Promise<FileInfo[]> {
    try {
      const files = recursive
        ? await this.listAllFilesRecursive(folderPath)
        : await this.listFiles(folderPath);

      const regex = typeof pattern === "string" ? new RegExp(pattern) : pattern;

      return files.filter((file) => regex.test(file.name));
    } catch (error) {
      throw new Error(
        `Failed to search files: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Filter files by size
   */
  async filterFilesBySize(
    folderPath: string,
    minSize?: number,
    maxSize?: number,
    recursive: boolean = false,
  ): Promise<FileInfo[]> {
    try {
      const files = recursive
        ? await this.listAllFilesRecursive(folderPath)
        : await this.listFiles(folderPath);

      return files.filter((file) => {
        if (minSize !== undefined && file.size < minSize) return false;
        if (maxSize !== undefined && file.size > maxSize) return false;
        return true;
      });
    } catch (error) {
      throw new Error(
        `Failed to filter files by size: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Filter files by content type
   */
  async filterFilesByType(
    folderPath: string,
    contentType: string | RegExp,
    recursive: boolean = false,
  ): Promise<FileInfo[]> {
    try {
      const files = recursive
        ? await this.listAllFilesRecursive(folderPath)
        : await this.listFiles(folderPath);

      const regex =
        typeof contentType === "string" ? new RegExp(contentType) : contentType;

      return files.filter(
        (file) => file.contentType && regex.test(file.contentType),
      );
    } catch (error) {
      throw new Error(
        `Failed to filter files by type: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  /**
   * Check if file exists
   */
  async fileExists(path: string): Promise<boolean> {
    try {
      await this.getMetadata(path);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get folder size (total size of all files)
   */
  async getFolderSize(
    folderPath: string,
    recursive: boolean = true,
  ): Promise<number> {
    try {
      const files = recursive
        ? await this.listAllFilesRecursive(folderPath)
        : await this.listFiles(folderPath);

      return files.reduce((total, file) => total + file.size, 0);
    } catch (error) {
      throw new Error(
        `Failed to get folder size: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get file count in folder
   */
  async getFileCount(
    folderPath: string,
    recursive: boolean = true,
  ): Promise<number> {
    try {
      const files = recursive
        ? await this.listAllFilesRecursive(folderPath)
        : await this.listFiles(folderPath);

      return files.length;
    } catch (error) {
      throw new Error(
        `Failed to get file count: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Copy file (download and re-upload)
   */
  async copyFile(
    sourcePath: string,
    destinationPath: string,
  ): Promise<FileInfo> {
    try {
      const blob = await this.downloadFile(sourcePath);
      const metadata = await this.getMetadata(sourcePath);

      return await this.uploadFile(destinationPath, blob, {
        contentType: metadata.contentType || undefined,
        customMetadata: metadata.customMetadata,
      });
    } catch (error) {
      throw new Error(
        `Failed to copy file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Move file (copy and delete)
   */
  async moveFile(
    sourcePath: string,
    destinationPath: string,
  ): Promise<FileInfo> {
    try {
      const result = await this.copyFile(sourcePath, destinationPath);
      await this.deleteFile(sourcePath);
      return result;
    } catch (error) {
      throw new Error(
        `Failed to move file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Rename file (move within same folder)
   */
  async renameFile(path: string, newName: string): Promise<FileInfo> {
    try {
      const pathParts = path.split("/");
      pathParts[pathParts.length - 1] = newName;
      const newPath = pathParts.join("/");

      return await this.moveFile(path, newPath);
    } catch (error) {
      throw new Error(
        `Failed to rename file: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  /**
   * Get storage reference (for advanced operations)
   */
  getStorageRef(path: string): StorageReference {
    return this.getRef(path);
  }

  /**
   * Get base path
   */
  getBasePath(): string {
    return this.basePath;
  }

  /**
   * Format file size to human-readable string
   */
  static formatFileSize(bytes: number): string {
    if (bytes === 0) return "0 Bytes";

    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  }

  /**
   * Get file extension from path
   */
  static getFileExtension(path: string): string {
    const parts = path.split(".");
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
  }

  /**
   * Get file name from path
   */
  static getFileName(path: string): string {
    const parts = path.split("/");
    return parts[parts.length - 1];
  }

  /**
   * Generate unique file name
   */
  static generateUniqueFileName(originalName: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 9);
    const extension = this.getFileExtension(originalName);
    const nameWithoutExt = originalName.replace(`.${extension}`, "");

    return `${nameWithoutExt}_${timestamp}_${random}.${extension}`;
  }
}
