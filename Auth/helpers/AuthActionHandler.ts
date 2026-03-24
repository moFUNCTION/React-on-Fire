import type { Auth } from "firebase/auth";
import {
  verifyPasswordResetCode,
  confirmPasswordReset,
  applyActionCode,
  reload,
  type User,
} from "firebase/auth";
import { getFirebaseErrorMessage } from "../../Common/lib/ErrorTranslatorToArabic/ErrorTranslatorToArabic";
import type { AuthErrorTranslations } from "../hooks/useAuth";

export type AuthActionMode = "resetPassword" | "verifyEmail" | "recoverEmail";

export interface AuthActionQueryParams {
  mode: AuthActionMode | string;
  oobCode: string | null;
  apiKey: string | null;
  continueUrl: string | null;
  lang: string | null;
}

function parseAuthError(error: unknown): AuthErrorTranslations {
  const code =
    error instanceof Error && "code" in error
      ? (error as { code: string }).code
      : "unknown";
  const authCode = typeof code === "string" ? code : "auth/unknown-error";
  return {
    message_ar: getFirebaseErrorMessage(authCode, "ar"),
    message_en: getFirebaseErrorMessage(authCode, "en"),
    message_fr: getFirebaseErrorMessage(authCode, "fr"),
  };
}

export async function verifyPasswordResetCodeSafe(
  auth: Auth,
  oobCode: string
): Promise<
  { email: string; error: null } | { email: null; error: AuthErrorTranslations }
> {
  try {
    const email = await verifyPasswordResetCode(auth, oobCode);
    return { email, error: null };
  } catch (error) {
    return { email: null, error: parseAuthError(error) };
  }
}

export async function confirmPasswordResetSafe(
  auth: Auth,
  oobCode: string,
  newPassword: string
): Promise<
  | { success: true; error: null }
  | { success: false; error: AuthErrorTranslations }
> {
  try {
    await confirmPasswordReset(auth, oobCode, newPassword);
    return { success: true, error: null };
  } catch (error) {
    return { success: false, error: parseAuthError(error) };
  }
}

export async function applyActionCodeSafe(
  auth: Auth,
  oobCode: string
): Promise<
  | { success: true; error: null }
  | { success: false; error: AuthErrorTranslations }
> {
  try {
    await applyActionCode(auth, oobCode);
    return { success: true, error: null };
  } catch (error) {
    return { success: false, error: parseAuthError(error) };
  }
}

export async function reloadCurrentUser(user: User): Promise<void> {
  await reload(user);
}
