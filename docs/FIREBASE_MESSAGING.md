# Firebase Cloud Messaging (FCM) — Web

## Setup

1. **Firebase Console** → Project settings → **Cloud Messaging** → **Web Push certificates** → Generate key pair (VAPID key).

2. Add to each Vite app `.env` / `.env.local`:

   ```env
   VITE_FIREBASE_VAPID_KEY=your_web_push_public_key_here
   ```

3. **Service worker** — Each app must serve `public/firebase-messaging-sw.js` at the **site root** (same origin). Keep the Firebase `initializeApp` config in sync with `main.tsx`.

4. **HTTPS** — Push requires HTTPS in production (localhost is allowed for dev).

## Hook: `useFirebaseMessaging`

```tsx
import { useFirebaseMessaging, useConfigProvider } from "@repo/react-fire";

function MyListener() {
  const { app } = useConfigProvider();

  const { token, permission, error, supported } = useFirebaseMessaging({
    app,
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    enabled: true,
    onForegroundMessage: (payload) => {
      console.log("Foreground:", payload);
    },
    onToken: async (token) => {
      // optional: save to Firestore for targeted sends
    },
  });

  return null;
}
```

- **Foreground** — `onMessage` in the hook; show in-app UI (e.g. Chakra toast).
- **Background** — Handled in `firebase-messaging-sw.js` via `onBackgroundMessage` → `showNotification`.

## Sending messages

Use Firebase Admin SDK, HTTP v1 API, or Cloud Functions with `admin.messaging().sendMulticast(...)`. Tokens from `getToken` identify the browser.
