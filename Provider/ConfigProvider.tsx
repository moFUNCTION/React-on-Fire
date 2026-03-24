import React, { createContext, useContext, useMemo } from "react";
import { initializeApp, FirebaseApp } from "firebase/app";
import { getAnalytics, Analytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider, Auth } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";
import { FirebaseStorage, getStorage } from "firebase/storage";
import { AuthProvider } from "./AuthProvider";
import { type Database, getDatabase } from "firebase/database";
type Config = {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
  [key: string]: unknown;
};
type ConfigProviderProps = {
  config: Config;
  /**
   * Firestore collection name where user profile documents are stored.
   * Defaults to "Users".
   */
  usersCollectionName?: string;
  children: React.ReactNode;
};
interface SharedContextType {
  readonly app: FirebaseApp;
  readonly analytics: Analytics;
  readonly auth: Auth;
  readonly firestore: Firestore;
  readonly google_auth: GoogleAuthProvider;
  readonly storage: FirebaseStorage;
  readonly realtimeDb: Database;
}
const FirebaseContext = createContext<SharedContextType | null>(null);
export const FirebaseProvider = ({
  config,
  children,
  usersCollectionName,
}: ConfigProviderProps) => {
  const app = useMemo(() => initializeApp(config), []);
  const analytics = useMemo(() => getAnalytics(app), []);
  const auth = useMemo(() => getAuth(app), []);
  const google_auth = useMemo(() => new GoogleAuthProvider(), []);
  const realtimeDb = useMemo(() => getDatabase(app), []);
  const storage = useMemo(() => getStorage(app), []);
  const firestore = useMemo(() => {
    return getFirestore(app);
  }, []);

  return (
    <FirebaseContext.Provider
      value={{
        app,
        analytics,
        auth,
        firestore,
        google_auth,
        storage,
        realtimeDb,
      }}
    >
      <AuthProvider usersCollectionName={usersCollectionName}>
        {children}
      </AuthProvider>
    </FirebaseContext.Provider>
  );
};
export function useConfigProvider(): SharedContextType {
  const value = useContext(FirebaseContext);
  if (!value) {
    throw new Error("Please Use Context Wrapper Firebase Provider");
  }
  return value;
}
