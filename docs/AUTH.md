# Auth Service

Authentication service built on the `User` class. Supports email, social, phone, and anonymous auth with Firestore and Storage integration.

## Prerequisites

Wrap your app with `FirebaseProvider`. Auth uses `auth`, `firestore`, and `storage` from context.

```tsx
import { FirebaseProvider } from "@repo/react-fire";

<FirebaseProvider config={firebaseConfig}>
  <App />
</FirebaseProvider>
```

## useAuth

Single auth hook exposing state and methods.

### State

| Property | Type | Description |
|----------|------|-------------|
| `user` | `FirebaseUser \| null` | Current user or `null` |
| `loading` | `boolean` | Auth operation in progress |
| `error` | `string \| null` | Last error message |
| `isAuthenticated` | `boolean` | User is logged in |

### Usage

```tsx
import { useAuth } from "@repo/react-fire";

function AuthComponent() {
  const auth = useAuth();

  if (auth.loading) return <Spinner />;
  if (auth.error) return <ErrorMessage>{auth.error}</ErrorMessage>;
  if (!auth.isAuthenticated) return <LoginForm />;

  return <div>Welcome, {auth.user?.displayName}</div>;
}
```

---

## Authentication Methods

### Email & Password

```tsx
// Create account
await auth.createUserWithEmail(
  "user@example.com",
  "password123",
  { displayName: "John Doe" },
  { storeGeoLocation: true, storeDeviceInfo: true }
);

// Login
await auth.loginWithEmail("user@example.com", "password123");
```

### Social Login

```tsx
await auth.loginWithGoogle({ saveUserGeo: true });
await auth.loginWithFacebook();
await auth.loginWithTwitter();
await auth.loginWithGithub();
```

### Anonymous

```tsx
await auth.signInAnonymously();
```

### Phone

```tsx
// 1. Send verification code (requires reCAPTCHA)
await auth.sendPhoneCode("+1234567890", recaptchaContainerId);

// 2. Verify code and sign in
await auth.verifyPhoneCode("123456", "+1234567890", { saveUserGeo: true });
```

---

## Account Management

```tsx
await auth.logout();
await auth.deleteAccount();
await auth.reauthenticate("currentPassword");
```

---

## Profile

```tsx
// Firebase profile fields
await auth.updateProfile({
  displayName: "New Name",
  photoURL: "https://...",
});

// Firestore user document
await auth.updateDocData({ role: "admin", preferences: {} });
```

---

## Password & Email

```tsx
await auth.sendPasswordReset("user@example.com");
await auth.updatePassword("newPassword");
await auth.updateEmail("new@example.com");
await auth.sendEmailVerification();
```

---

## Account Linking

```tsx
import { GoogleAuthProvider } from "firebase/auth";

const provider = new GoogleAuthProvider();
await auth.linkProvider(provider);
```

---

## Utilities

```tsx
auth.isEmailVerified();       // boolean
auth.isAnonymous();           // boolean
auth.getUserProviders();      // string[]
auth.hasProvider("google.com"); // boolean
await auth.refreshUser();
auth.clearError();
```

---

## Error Handling

Errors from the `User` class can be JSON strings with `message_en` and `message_ar`. `useAuth` parses these and exposes `error` as a readable string.

---

## User Class

The `User` helper is used internally. It handles:

- User document creation in Firestore
- Profile photo storage
- Geo and device info
- Account linking
- Error translation (English/Arabic)

Use `useAuth()` for React integration; use the `User` class only for non-React or advanced flows.
