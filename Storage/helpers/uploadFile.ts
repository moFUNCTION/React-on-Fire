import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { type FirebaseStorage } from "firebase/storage";
import { v4 } from "uuid";

/**
 * Storage rules often use `request.resource.contentType.matches('image/.*')`.
 * Some browsers leave `file.type` empty; without explicit metadata the upload can fail those checks.
 */
function imageContentTypeForUpload(file: File): string {
  if (file.type && file.type.startsWith("image/")) {
    return file.type;
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const byExt: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    bmp: "image/bmp",
    ico: "image/x-icon",
    heic: "image/heic",
    heif: "image/heif",
    avif: "image/avif",
  };
  return byExt[ext] ?? "image/jpeg";
}

interface UploadProgressPayload {
  progress: number;
  fileName: string;
  state: string;
}

export interface UploadResult {
  URL: string;
  Path: string;
}

export interface UploadFilesParams {
  files: File[];
  StoragePath: string;
  onUploadProgress?: (payload: UploadProgressPayload) => void;
  storage: FirebaseStorage;
}

/** Same as {@link UploadFiles} but without `storage` — for use with {@link useUploadFiles}. */
export type UploadFilesInput = Omit<UploadFilesParams, "storage">;

export const UploadFiles = async ({
  files,
  StoragePath,
  onUploadProgress,
  storage,
}: UploadFilesParams): Promise<UploadResult[]> => {
  const fileProgresses: number[] = Array(files.length).fill(0);
  const uploadReq = await Promise.all(
    files.map((file, index) => {
      return new Promise<UploadResult>((resolve, reject) => {
        const Path = `${StoragePath}/${file.name + v4()}`;
        const imageRef = ref(storage, Path);
        const contentType = imageContentTypeForUpload(file);
        const uploadTask = uploadBytesResumable(imageRef, file, {
          contentType,
        });

        uploadTask.on(
          "state_changed",
          (snapshot) => {
            const progress = Math.floor(
              (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
            );
            fileProgresses[index] = progress;
            const overallProgress = Math.floor(
              fileProgresses.reduce((sum, progress) => sum + progress, 0) /
                files.length,
            );
            if (onUploadProgress) {
              onUploadProgress({
                progress: overallProgress,
                fileName: file.name,
                state: snapshot.state,
              });
            }
          },
          (error: Error) => {
            reject(error);
            console.log(error);
          },
          async () => {
            const URL = await getDownloadURL(uploadTask.snapshot.ref);
            resolve({ URL, Path });
          },
        );
      });
    }),
  );

  return uploadReq;
};
