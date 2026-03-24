import React, { createContext, ReactNode, useContext } from "react";
import { useAuth, type UseAuthReturn } from "../Auth/hooks";

const AuthContext = createContext<UseAuthReturn | null>(null);

export type AuthProviderProps = {
  children: ReactNode;
  /**
   * Firestore collection name where user profile documents are stored.
   * Defaults to "Users".
   */
  usersCollectionName?: string;
};

export const AuthProvider = ({
  children,
  usersCollectionName,
}: AuthProviderProps) => {
  const auth = useAuth({ usersCollectionName });
  return (
    <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
  );
};

/**
 * Hook to access Firebase auth state and methods from AuthProvider.
 * Must be used within a component tree wrapped by AuthProvider.
 *
 * @returns Full auth API (user, loading, error, loginWithEmail, logout, etc.) with autocomplete.
 * @throws Error if used outside AuthProvider.
 *
 * @example
 * const { loginWithEmail, logout, user } = useFirebaseAuth();
 * await loginWithEmail("user@example.com", "password");
 */
export function useFirebaseAuth(): UseAuthReturn {
  const value = useContext(AuthContext);
  if (value === null) {
    throw new Error(
      "useFirebaseAuth must be used within an AuthProvider. Wrap your app with <AuthProvider>.",
    );
  }
  return value;
}
