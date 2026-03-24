import { useCallback, useState, useEffect, useMemo } from "react";
import {
  type User as FirebaseUser,
  type Auth,
  onAuthStateChanged,
} from "firebase/auth";
import { type Firestore } from "firebase/firestore";
import { type FirebaseStorage } from "firebase/storage";
import {
  GoogleAuthProvider,
  FacebookAuthProvider,
  TwitterAuthProvider,
  GithubAuthProvider,
} from "firebase/auth/web-extension";
import { User } from "../helpers/User";
import type {
  SignUpParams,
  SocialAuthOptions,
  AuthResponse,
  UserFieldsType,
} from "../helpers/User";
import { useConfigProvider } from "../../Provider/ConfigProvider";
import {
  getFirebaseErrorMessage,
  type FirebaseLocale,
} from "../../Common/lib/ErrorTranslatorToArabic/ErrorTranslatorToArabic";

// ============================================================================
// EXPORTED TYPES
// ============================================================================

export interface UseAuthConfig {
  firestore: Firestore;
  storage: FirebaseStorage;
  auth: Auth;
}

export interface AuthErrorTranslations {
  code?: string;
  message_ar: { code: string; message: string };
  message_en: { code: string; message: string };
  message_fr: { code: string; message: string };
}

export interface UseAuthState {
  /**
   * Firebase auth user. At runtime, it may be enriched with fields from
   * Firestore user document (`usersCollectionName/{uid}`) via `Object.assign`.
   */
  user: (FirebaseUser & UserFieldsType) | null;
  loading: boolean;
  error: AuthErrorTranslations | null;
  isAuthenticated: boolean;
}

export interface UseAuthReturn extends UseAuthState {
  // Authentication
  createUserWithEmail: (
    email: string,
    password: string,
    userFields: SignUpParams,
    options?: { storeGeoLocation?: boolean; storeDeviceInfo?: boolean },
  ) => Promise<AuthResponse>;
  loginWithEmail: (email: string, password: string) => Promise<AuthResponse>;
  loginWithGoogle: (options?: SocialAuthOptions) => Promise<AuthResponse>;
  loginWithFacebook: (options?: SocialAuthOptions) => Promise<AuthResponse>;
  loginWithTwitter: (options?: SocialAuthOptions) => Promise<AuthResponse>;
  loginWithGithub: (options?: SocialAuthOptions) => Promise<AuthResponse>;
  signInAnonymously: () => Promise<AuthResponse>;

  // Phone Auth
  sendPhoneCode: (phoneNumber: string, recaptchaId: string) => Promise<void>;
  verifyPhoneCode: (
    code: string,
    phoneNumber: string,
    options?: SocialAuthOptions,
  ) => Promise<AuthResponse>;

  // Account Management
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  reauthenticate: (password: string) => Promise<void>;

  // Profile
  updateProfile: (data: {
    displayName?: string;
    photoURL?: string;
  }) => Promise<void>;
  updateDocData: (data: Partial<UserFieldsType>) => Promise<void>;

  // Password & Email
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateEmail: (newEmail: string) => Promise<void>;
  sendEmailVerification: () => Promise<void>;

  // Account Linking
  linkProvider: (
    provider:
      | GoogleAuthProvider
      | FacebookAuthProvider
      | TwitterAuthProvider
      | GithubAuthProvider,
  ) => Promise<void>;

  // Utilities
  isEmailVerified: () => boolean;
  isAnonymous: () => boolean;
  getUserProviders: () => string[];
  hasProvider: (providerId: string) => boolean;
  refreshUser: () => Promise<void>;
  clearError: () => void;
  userExistanceByEmailValidator: (
    email: string,
  ) => Promise<{ exists: boolean; data: unknown[] }>;
}

// ============================================================================
// ERROR PARSING UTILITY
// ============================================================================

/**
 * Parse error messages from User class (which throws JSON stringified errors).
 * Returns an object with all translations (message_ar, message_en, message_fr).
 * For plain errors, returns { message_en: error.message }.
 */
function parseAuthError(error: unknown): AuthErrorTranslations {
  const buildTranslatedError = (code: string): AuthErrorTranslations => ({
    code,
    message_ar: getFirebaseErrorMessage(code, "ar"),
    message_en: getFirebaseErrorMessage(code, "en"),
    message_fr: getFirebaseErrorMessage(code, "fr"),
  });

  const getLocaleMessage = (
    value: unknown,
    locale: FirebaseLocale,
    code: string,
  ) => {
    if (typeof value === "string") return { code, message: value };
    if (
      value &&
      typeof value === "object" &&
      "message" in value &&
      typeof (value as { message?: unknown }).message === "string"
    ) {
      return { code, message: (value as { message: string }).message };
    }
    return getFirebaseErrorMessage(code, locale);
  };

  // Already normalized
  if (
    error &&
    typeof error === "object" &&
    "message_en" in error &&
    "message_ar" in error &&
    "message_fr" in error
  ) {
    const e = error as {
      code?: unknown;
      message_en?: unknown;
      message_ar?: unknown;
      message_fr?: unknown;
    };
    const code = typeof e.code === "string" ? e.code : "unknown";
    return {
      code,
      message_ar: getLocaleMessage(e.message_ar, "ar", code),
      message_en: getLocaleMessage(e.message_en, "en", code),
      message_fr: getLocaleMessage(e.message_fr, "fr", code),
    };
  }

  // Error thrown as JSON string (User helper pattern)
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as {
        code?: unknown;
        message_en?: unknown;
        message_ar?: unknown;
        message_fr?: unknown;
      };
      if (
        parsed &&
        typeof parsed === "object" &&
        ("message_en" in parsed ||
          "message_ar" in parsed ||
          "message_fr" in parsed)
      ) {
        const code = typeof parsed.code === "string" ? parsed.code : "unknown";
        return {
          code,
          message_ar: getLocaleMessage(parsed.message_ar, "ar", code),
          message_en: getLocaleMessage(parsed.message_en, "en", code),
          message_fr: getLocaleMessage(parsed.message_fr, "fr", code),
        };
      }
    } catch {
      // Fall through to code-based translation
    }

    const errCode = (error as { code?: unknown }).code;
    const normalizedCode =
      typeof errCode === "string"
        ? errCode
        : error.message === "UserDoc Not Found"
          ? "firestore/not-found"
          : "unknown";
    return buildTranslatedError(normalizedCode);
  }

  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    return buildTranslatedError(typeof code === "string" ? code : "unknown");
  }

  return buildTranslatedError("unknown");
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Comprehensive authentication hook that handles all User class methods
 * @param config - Firebase instances (auth, firestore, storage)
 * @returns Auth state and methods
 *
 * @example
 * ```tsx
 * const auth = useAuth({
 *   auth: firebaseAuth,
 *   firestore: db,
 *   storage: firebaseStorage
 * });
 *
 * // Create user
 * await auth.createUserWithEmail(
 *   "user@example.com",
 *   "password123",
 *   { displayName: "John Doe" }
 * );
 *
 * // Login
 * await auth.loginWithEmail("user@example.com", "password123");
 *
 * // Social login
 * await auth.loginWithGoogle({ saveUserGeo: true });
 * ```
 */
export function useAuth(options?: {
  usersCollectionName?: string;
}): UseAuthReturn {
  const config = useConfigProvider();
  // Validate config
  if (!config?.auth || !config.firestore || !config.storage) {
    throw new Error(
      "useAuth: auth, firestore, and storage are required in config",
    );
  }

  // Create User instance - memoized to prevent recreation on every render
  const userInstance = useMemo(
    () =>
      new User({
        firestore: config.firestore,
        storage: config.storage,
        auth: config.auth,
        usersCollectionName: options?.usersCollectionName,
      }),
    [
      config.firestore,
      config.storage,
      config.auth,
      options?.usersCollectionName,
    ],
  );

  const [state, setState] = useState<UseAuthState>({
    user: null,
    loading: true,
    error: null,
    isAuthenticated: false,
  });

  useEffect(() => {
    let unsubDoc: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(
      config.auth,
      (user) => {
        if (unsubDoc) {
          unsubDoc();
          unsubDoc = null;
        }
        if (user) {
          unsubDoc = userInstance.subscribeToUserDoc(user.uid, (docData) => {
            setState({
              loading: false,
              user: { ...user, ...(docData ?? {}) } as UseAuthState["user"],
              error: null,
              isAuthenticated: true,
            });
          });
        } else {
          setState({
            loading: false,
            user: null,
            error: null,
            isAuthenticated: false,
          });
        }
      },
      (err) => {
        const translatedError = parseAuthError(err);
        setState((prev) => ({
          ...prev,
          error: translatedError,
          loading: false,
        }));
      },
    );

    return () => {
      if (unsubDoc) unsubDoc();
      unsubscribe();
    };
  }, []);

  const getUserDataHandler = async (user: FirebaseUser) => {
    try {
      const res = await userInstance.getUserDocData(user.uid);

      setState({
        loading: false,
        user: { ...user, ...res } as FirebaseUser & UserFieldsType,
        error: null,
        isAuthenticated: true,
      });
    } catch (err: unknown) {
      const translatedError = parseAuthError(err);
      setState((prev) => {
        return {
          ...prev,
          error: translatedError,
          loading: false,
          isAuthenticated: false,
        };
      });
      throw translatedError;
    }
  };

  const createUserWithEmail = useCallback(
    async (
      email: string,
      password: string,
      userFields: SignUpParams,
      options?: { storeGeoLocation?: boolean; storeDeviceInfo?: boolean },
    ): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const response = await userInstance.createUserWithEmail({
          email,
          password,
          userFields,
          storeGeoLocation: options?.storeGeoLocation ?? false,
          storeDeviceInfo: options?.storeDeviceInfo ?? false,
        });

        // Refetch full user (auth + Firestore doc). onAuthStateChanged may have
        // run before the doc existed (during image upload), so we ensure we have
        // the complete user data now that the doc is created.
        if (response.user) {
          await getUserDataHandler(response.user);
        } else {
          setState((prev) => ({
            ...prev,
            isAuthenticated: false,
            loading: false,
            error: null,
          }));
        }

        return response;
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const response = await userInstance.login(email, password);

        setState((prev) => ({
          ...prev,

          isAuthenticated: !!response.user,
          loading: false,
          error: null,
        }));

        return response;
      } catch (error) {
        console.log(error);
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const loginWithGoogle = useCallback(
    async (options?: SocialAuthOptions): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const googleProvider = new GoogleAuthProvider();
        const response = await userInstance.loginWithGoogle(
          googleProvider,
          options,
        );

        setState((prev) => ({
          ...prev,
          isAuthenticated: !!response.user,
          loading: false,
          error: null,
        }));

        return response;
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const loginWithFacebook = useCallback(
    async (options?: SocialAuthOptions): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const facebookProvider = new FacebookAuthProvider();
        const response = await userInstance.loginWithFacebook(
          facebookProvider,
          options,
        );

        setState((prev) => ({
          ...prev,
          isAuthenticated: !!response.user,
          loading: false,
          error: null,
        }));

        return response;
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const loginWithTwitter = useCallback(
    async (options?: SocialAuthOptions): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const twitterProvider = new TwitterAuthProvider();
        const response = await userInstance.loginWithTwitter(
          twitterProvider,
          options,
        );

        setState((prev) => ({
          ...prev,
          isAuthenticated: !!response.user,
          loading: false,
          error: null,
        }));

        return response;
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const loginWithGithub = useCallback(
    async (options?: SocialAuthOptions): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const githubProvider = new GithubAuthProvider();
        const response = await userInstance.loginWithGithub(
          githubProvider,
          options,
        );

        setState((prev) => ({
          ...prev,
          isAuthenticated: !!response.user,
          loading: false,
          error: null,
        }));

        return response;
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const signInAnonymously = useCallback(async (): Promise<AuthResponse> => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      const response = await userInstance.signInAnonymously();

      setState((prev) => ({
        ...prev,
        isAuthenticated: !!response.user,
        loading: false,
        error: null,
      }));

      return response;
    } catch (error) {
      const errorMessage = parseAuthError(error);
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        loading: false,
      }));
      throw errorMessage;
    }
  }, []);

  // ========================================================================
  // PHONE AUTHENTICATION
  // ========================================================================

  const sendPhoneCode = useCallback(
    async (phoneNumber: string, recaptchaId: string): Promise<void> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.sendPhoneVerificationCode(phoneNumber, recaptchaId);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const verifyPhoneCode = useCallback(
    async (
      code: string,
      phoneNumber: string,
      options?: SocialAuthOptions,
    ): Promise<AuthResponse> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const response = await userInstance.verifyPhoneCode(
          code,
          phoneNumber,
          options,
        );

        setState((prev) => ({
          ...prev,
          isAuthenticated: !!response.user,
          loading: false,
          error: null,
        }));

        return response;
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  // ========================================================================
  // ACCOUNT MANAGEMENT
  // ========================================================================

  const logout = useCallback(async (): Promise<void> => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      await userInstance.signOut();

      setState({
        user: null,
        loading: false,
        error: null,
        isAuthenticated: false,
      });
    } catch (error) {
      const errorMessage = parseAuthError(error);
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        loading: false,
      }));
      throw errorMessage;
    }
  }, []);

  const deleteAccount = useCallback(async (): Promise<void> => {
    if (!state.user) {
      const error = new Error("No user logged in");
      setState((prev) => ({
        ...prev,
        error: parseAuthError(error),
      }));
      throw parseAuthError(error);
    }

    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      await userInstance.deleteAccount(state.user);

      setState({
        user: null,
        loading: false,
        error: null,
        isAuthenticated: false,
      });
    } catch (error) {
      const errorMessage = parseAuthError(error);
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        loading: false,
      }));
      throw errorMessage;
    }
  }, [JSON.stringify(state.user)]);

  const reauthenticate = useCallback(
    async (password: string): Promise<void> => {
      if (!state.user) {
        const error = new Error("No user logged in");
        setState((prev) => ({
          ...prev,
          error: parseAuthError(error),
        }));
        throw parseAuthError(error);
      }

      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.reauthenticate(state.user, password);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [JSON.stringify(state.user)],
  );

  // ========================================================================
  // PROFILE MANAGEMENT
  // ========================================================================

  const updateProfile = useCallback(
    async (data: {
      displayName?: string;
      photoURL?: string;
    }): Promise<void> => {
      if (!state.user) {
        const error = new Error("No user logged in");
        setState((prev) => ({
          ...prev,
          error: parseAuthError(error),
        }));
        throw parseAuthError(error);
      }

      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        const req = await userInstance.updateUserProfile(state.user, data);

        setState((prev) => ({
          ...prev,
          loading: false,
          error: null,
        }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [JSON.stringify(state.user)],
  );

  const updateDocData = useCallback(
    async (data: Partial<UserFieldsType>): Promise<void> => {
      if (!state.user) {
        const error = new Error("No user logged in");
        setState((prev) => ({
          ...prev,
          error: parseAuthError(error),
        }));
        throw parseAuthError(error);
      }

      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.updateUserDocData(state.user.uid, data);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        console.log(error);
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [JSON.stringify(state.user)],
  );

  // ========================================================================
  // PASSWORD & EMAIL MANAGEMENT
  // ========================================================================

  const sendPasswordReset = useCallback(
    async (email: string): Promise<void> => {
      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.sendPasswordResetEmail(email);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<void> => {
      if (!state.user) {
        const error = new Error("No user logged in");
        setState((prev) => ({
          ...prev,
          error: parseAuthError(error),
        }));
        throw parseAuthError(error);
      }

      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.updatePassword(newPassword, state.user);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [],
  );

  const updateEmail = useCallback(
    async (newEmail: string): Promise<void> => {
      if (!state.user) {
        const error = new Error("No user logged in");
        setState((prev) => ({
          ...prev,
          error: parseAuthError(error),
        }));
        throw parseAuthError(error);
      }

      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.updateUserEmail(newEmail, state.user);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [JSON.stringify(state.user)],
  );

  const sendEmailVerification = useCallback(async (): Promise<void> => {
    if (!state.user) {
      const error = new Error("No user logged in");
      setState((prev) => ({
        ...prev,
        error: parseAuthError(error),
      }));
      throw parseAuthError(error);
    }

    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      await userInstance.sendEmailVerification(state.user);

      setState((prev) => ({ ...prev, loading: false, error: null }));
    } catch (error) {
      const errorMessage = parseAuthError(error);
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        loading: false,
      }));
      throw errorMessage;
    }
  }, [JSON.stringify(state.user)]);

  // ========================================================================
  // ACCOUNT LINKING
  // ========================================================================

  const linkProvider = useCallback(
    async (
      provider:
        | GoogleAuthProvider
        | FacebookAuthProvider
        | TwitterAuthProvider
        | GithubAuthProvider,
    ): Promise<void> => {
      if (!state.user) {
        const error = new Error("No user logged in");
        setState((prev) => ({
          ...prev,
          error: parseAuthError(error),
        }));
        throw parseAuthError(error);
      }

      try {
        setState((prev) => ({ ...prev, loading: true, error: null }));

        await userInstance.linkAccountWithProvider(state.user, provider);

        setState((prev) => ({ ...prev, loading: false, error: null }));
      } catch (error) {
        const errorMessage = parseAuthError(error);
        setState((prev) => ({
          ...prev,
          error: errorMessage,
          loading: false,
        }));
        throw errorMessage;
      }
    },
    [JSON.stringify(state.user)],
  );

  // ========================================================================
  // UTILITY METHODS
  // ========================================================================

  const isEmailVerified = useCallback((): boolean => {
    return state.user ? userInstance.isEmailVerified(state.user) : false;
  }, [JSON.stringify(state.user)]);

  const isAnonymous = useCallback((): boolean => {
    return state.user ? userInstance.isAnonymousUser(state.user) : false;
  }, [JSON.stringify(state.user)]);
  const getUserProviders = useCallback((): string[] => {
    return state.user ? userInstance.getUserProviders(state.user) : [];
  }, [JSON.stringify(state.user)]);

  const hasProvider = useCallback(
    (providerId: string): boolean => {
      return state.user
        ? userInstance.hasProvider(state.user, providerId)
        : false;
    },
    [JSON.stringify(state.user)],
  );

  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      const currentUser = await userInstance.getCurrentUser();
      if (!currentUser) {
        setState({
          user: null,
          loading: false,
          error: null,
          isAuthenticated: false,
        });
        return;
      }

      const userDocData = await userInstance.getUserDocData(currentUser.uid);

      setState({
        user: { ...currentUser, ...(userDocData ?? {}) } as FirebaseUser &
          UserFieldsType,
        loading: false,
        error: null,
        isAuthenticated: true,
      });
    } catch (error) {
      console.log(error);
      const errorMessage = parseAuthError(error);
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        loading: false,
      }));
      throw errorMessage;
    }
  }, [userInstance]);

  const clearError = useCallback((): void => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);
  const userExistanceByEmailValidator = useCallback(async (email: string) => {
    return await userInstance.checkIfUserExists({
      identifier: "email",
      value: email,
    });
  }, []);

  // ========================================================================
  // RETURN
  // ========================================================================

  return {
    // State
    user: state.user,
    loading: state.loading,
    error: state.error,
    isAuthenticated: state.isAuthenticated,

    // Authentication
    createUserWithEmail,
    loginWithEmail,
    loginWithGoogle,
    loginWithFacebook,
    loginWithTwitter,
    loginWithGithub,
    signInAnonymously,

    // Phone
    sendPhoneCode,
    verifyPhoneCode,

    // Account
    logout,
    deleteAccount,
    reauthenticate,

    // Profile
    updateProfile,
    updateDocData,

    // Password & Email
    sendPasswordReset,
    updatePassword,
    updateEmail,
    sendEmailVerification,

    // Account Linking
    linkProvider,

    // Utilities
    isEmailVerified,
    isAnonymous,
    getUserProviders,
    hasProvider,
    refreshUser,
    clearError,
    userExistanceByEmailValidator,
  };
}
