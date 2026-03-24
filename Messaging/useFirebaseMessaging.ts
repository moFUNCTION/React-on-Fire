import { useEffect, useRef, useState } from "react";
import type { FirebaseApp } from "firebase/app";
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type Messaging,
} from "firebase/messaging";
import type { MessagePayload } from "firebase/messaging";

export type UseFirebaseMessagingOptions = {
  app: FirebaseApp;
  /**
   * Web Push certificate (VAPID) key from Firebase Console → Project settings →
   * Cloud Messaging → Web Push certificates.
   * If omitted, the hook does not request a token or subscribe to messages.
   */
  vapidKey?: string;
  /** When false, no registration or listeners run. Default true when vapidKey is set. */
  enabled?: boolean;
  /** Service worker URL (must be at site root). Default `/firebase-messaging-sw.js`. */
  serviceWorkerPath?: string;
  /** Called when a message is received while the app is in the foreground. */
  onForegroundMessage?: (payload: MessagePayload) => void;
  /** Called after FCM registration succeeds with the device token (e.g. save to Firestore). */
  onToken?: (token: string) => void | Promise<void>;
};

export type UseFirebaseMessagingReturn = {
  messaging: Messaging | null;
  token: string | null;
  permission: NotificationPermission | "unsupported";
  error: string | null;
  supported: boolean;
};

/**
 * Registers the Firebase messaging service worker, requests notification permission,
 * retrieves an FCM token, and subscribes to foreground messages via {@link onMessage}.
 *
 * Background messages are handled by `firebase-messaging-sw.js` (show system notification).
 */
export function useFirebaseMessaging(
  options: UseFirebaseMessagingOptions,
): UseFirebaseMessagingReturn {
  const {
    app,
    vapidKey,
    enabled: enabledOption,
    serviceWorkerPath = "/firebase-messaging-sw.js",
    onForegroundMessage,
    onToken,
  } = options;

  const enabled =
    enabledOption !== false && typeof vapidKey === "string" && vapidKey.length > 0;

  const onForegroundRef = useRef(onForegroundMessage);
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onForegroundRef.current = onForegroundMessage;
  }, [onForegroundMessage]);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  const [messaging, setMessaging] = useState<Messaging | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setSupported(false);
      return;
    }

    let cancelled = false;
    let unsubscribeOnMessage: (() => void) | undefined;

    (async () => {
      try {
        const ok = await isSupported();
        if (cancelled) return;
        setSupported(ok);
        if (!ok) {
          setPermission("unsupported");
          setError("Firebase Cloud Messaging is not supported in this browser.");
          return;
        }

        const messagingInstance = getMessaging(app);
        if (cancelled) return;
        setMessaging(messagingInstance);

        const registration = await navigator.serviceWorker.register(
          serviceWorkerPath,
          { scope: "/" },
        );
        if (cancelled) return;

        const perm =
          typeof Notification !== "undefined"
            ? Notification.permission
            : "denied";
        let nextPerm = perm;
        if (perm === "default") {
          nextPerm = await Notification.requestPermission();
        }
        if (cancelled) return;
        setPermission(nextPerm);

        if (nextPerm !== "granted") {
          setError(
            nextPerm === "denied"
              ? "Notifications permission denied."
              : "Notifications permission not granted.",
          );
          return;
        }

        const currentToken = await getToken(messagingInstance, {
          vapidKey: vapidKey!,
          serviceWorkerRegistration: registration,
        });
        if (cancelled) return;

        setToken(currentToken);
        setError(null);

        await onTokenRef.current?.(currentToken);

        unsubscribeOnMessage = onMessage(messagingInstance, (payload) => {
          onForegroundRef.current?.(payload);
        });
      } catch (e) {
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg);
        console.error("[useFirebaseMessaging]", e);
      }
    })();

    return () => {
      cancelled = true;
      unsubscribeOnMessage?.();
    };
  }, [app, enabled, vapidKey, serviceWorkerPath]);

  return { messaging, token, permission, error, supported };
}
