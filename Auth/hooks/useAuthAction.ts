import { useCallback, useState, useEffect } from "react";
import { useConfigProvider } from "../../Provider/ConfigProvider";
import {
  verifyPasswordResetCodeSafe,
  confirmPasswordResetSafe,
  applyActionCodeSafe,
  reloadCurrentUser,
  type AuthActionMode,
  type AuthActionQueryParams,
} from "../helpers/AuthActionHandler";
import type { AuthErrorTranslations } from "./useAuth";

export type AuthActionState =
  | "idle"
  | "validating"
  | "valid"
  | "submitting"
  | "success"
  | "error";

export interface UseAuthActionResetPasswordReturn {
  state: AuthActionState;
  error: AuthErrorTranslations | null;
  email: string | null;
  verifyCode: () => Promise<boolean>;
  resetPassword: (newPassword: string) => Promise<boolean>;
  clearError: () => void;
}

export interface UseAuthActionVerifyEmailReturn {
  state: AuthActionState;
  error: AuthErrorTranslations | null;
  verifyAndApply: () => Promise<boolean>;
  clearError: () => void;
}

export interface UseAuthActionRecoverEmailReturn {
  state: AuthActionState;
  error: AuthErrorTranslations | null;
  apply: () => Promise<boolean>;
  clearError: () => void;
}

export function useAuthActionResetPassword(
  oobCode: string | null
): UseAuthActionResetPasswordReturn {
  const { auth } = useConfigProvider();
  const [state, setState] = useState<AuthActionState>("idle");
  const [error, setError] = useState<AuthErrorTranslations | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const verifyCode = useCallback(async (): Promise<boolean> => {
    if (!oobCode) {
      setError({
        message_en: {
          code: "missing-code",
          message: "Missing verification code",
        },
        message_ar: { code: "missing-code", message: "رمز التحقق مفقود" },
        message_fr: {
          code: "missing-code",
          message: "Code de vérification manquant",
        },
      });
      setState("error");
      return false;
    }

    setState("validating");
    setError(null);
    const result = await verifyPasswordResetCodeSafe(auth, oobCode);

    if (result.error) {
      setError(result.error);
      setState("error");
      return false;
    }

    setEmail(result.email);
    setState("valid");
    return true;
  }, [auth, oobCode]);

  const resetPassword = useCallback(
    async (newPassword: string): Promise<boolean> => {
      if (!oobCode) {
        setError({
          message_en: {
            code: "missing-code",
            message: "Missing verification code",
          },
          message_ar: { code: "missing-code", message: "رمز التحقق مفقود" },
          message_fr: {
            code: "missing-code",
            message: "Code de vérification manquant",
          },
        });
        setState("error");
        return false;
      }

      setState("submitting");
      setError(null);
      const result = await confirmPasswordResetSafe(auth, oobCode, newPassword);

      if (result.error) {
        setError(result.error);
        setState("error");
        return false;
      }

      setState("success");
      return true;
    },
    [auth, oobCode]
  );

  return {
    state,
    error,
    email,
    verifyCode,
    resetPassword,
    clearError,
  };
}

export function useAuthActionVerifyEmail(
  oobCode: string | null
): UseAuthActionVerifyEmailReturn {
  const { auth } = useConfigProvider();
  const [state, setState] = useState<AuthActionState>("idle");
  const [error, setError] = useState<AuthErrorTranslations | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const verifyAndApply = useCallback(async (): Promise<boolean> => {
    if (!oobCode) {
      setError({
        message_en: {
          code: "missing-code",
          message: "Missing verification code",
        },
        message_ar: { code: "missing-code", message: "رمز التحقق مفقود" },
        message_fr: {
          code: "missing-code",
          message: "Code de vérification manquant",
        },
      });
      setState("error");
      return false;
    }

    setState("validating");
    setError(null);
    const result = await applyActionCodeSafe(auth, oobCode);

    if (result.error) {
      setError(result.error);
      setState("error");
      return false;
    }

    const currentUser = auth.currentUser;
    if (currentUser) {
      try {
        await reloadCurrentUser(currentUser);
      } catch {
        // Reload is best-effort; success still applies
      }
    }

    setState("success");
    return true;
  }, [auth, oobCode]);

  return {
    state,
    error,
    verifyAndApply,
    clearError,
  };
}

export function useAuthActionRecoverEmail(
  oobCode: string | null
): UseAuthActionRecoverEmailReturn {
  const { auth } = useConfigProvider();
  const [state, setState] = useState<AuthActionState>("idle");
  const [error, setError] = useState<AuthErrorTranslations | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const apply = useCallback(async (): Promise<boolean> => {
    if (!oobCode) {
      setError({
        message_en: {
          code: "missing-code",
          message: "Missing verification code",
        },
        message_ar: { code: "missing-code", message: "رمز التحقق مفقود" },
        message_fr: {
          code: "missing-code",
          message: "Code de vérification manquant",
        },
      });
      setState("error");
      return false;
    }

    setState("validating");
    setError(null);
    const result = await applyActionCodeSafe(auth, oobCode);

    if (result.error) {
      setError(result.error);
      setState("error");
      return false;
    }

    setState("success");
    return true;
  }, [auth, oobCode]);

  return {
    state,
    error,
    apply,
    clearError,
  };
}

export function useAuthActionParams(
  searchParams: URLSearchParams
): AuthActionQueryParams {
  return {
    mode: searchParams.get("mode") ?? "",
    oobCode: searchParams.get("oobCode"),
    apiKey: searchParams.get("apiKey"),
    continueUrl: searchParams.get("continueUrl"),
    lang: searchParams.get("lang"),
  };
}

export function isSupportedAuthActionMode(
  mode: string
): mode is AuthActionMode {
  return ["resetPassword", "verifyEmail", "recoverEmail"].includes(mode);
}
