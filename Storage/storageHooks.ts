/**
 * React hooks for Firebase Storage + {@link StorageHandler}.
 *
 * All hooks below read `storage` from {@link useConfigProvider} (same `FirebaseStorage`
 * as `getStorage(app)` for the current `FirebaseProvider`).
 *
 * ## What uses Storage in `@repo/react-fire`?
 *
 * | API | Type | Role |
 * |-----|------|------|
 * | {@link useFirebaseStorage} | Hook | Returns `storage` from {@link useConfigProvider}. |
 * | {@link useStorageHandler} | Hook | Memoized {@link StorageHandler}; `storage` from {@link useConfigProvider}. |
 * | {@link useUploadFiles} | Hook | Returns an uploader that calls {@link UploadFiles} with context `storage`. |
 * | {@link useConfigProvider} | Hook | Exposes `storage` (same instance as the hooks above). |
 * | {@link useAuth} | Hook | Accepts `storage` in config; passes it to `User` helper for profile uploads. |
 * | {@link UploadFiles} | Async helper | Low-level: requires `storage` in args — prefer {@link useUploadFiles} in components. |
 * | {@link StorageHandler} | Class | Construct with `{ storage }` — prefer {@link useStorageHandler} in components. |
 */

import { useCallback, useMemo } from "react";
import { type FirebaseStorage } from "firebase/storage";
import { useConfigProvider } from "../Provider/ConfigProvider";
import { StorageHandler } from "./helpers/StorageHandler";
import {
  UploadFiles,
  type UploadFilesInput,
  type UploadResult,
} from "./helpers/uploadFile";

export type { UploadFilesInput, UploadResult };

/**
 * Returns the shared `FirebaseStorage` instance from {@link useConfigProvider}.
 */
export function useFirebaseStorage(): FirebaseStorage {
  const { storage } = useConfigProvider();
  return storage;
}

/**
 * Memoized {@link StorageHandler} using `storage` from {@link useConfigProvider}.
 * Optional `basePath` prefixes all paths (see `StorageHandler` constructor).
 */
export function useStorageHandler(basePath = ""): StorageHandler {
  const { storage } = useConfigProvider();
  return useMemo(
    () =>
      new StorageHandler({
        storage,
        basePath,
      }),
    [storage, basePath],
  );
}

/**
 * Returns a stable function that runs {@link UploadFiles} with the current app `storage`
 * from {@link useConfigProvider} — callers must not pass `storage`.
 */
export function useUploadFiles(): (
  params: UploadFilesInput,
) => Promise<UploadResult[]> {
  const { storage } = useConfigProvider();
  return useCallback(
    (params: UploadFilesInput) => UploadFiles({ ...params, storage }),
    [storage],
  );
}
