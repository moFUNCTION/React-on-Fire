/**
 * Auth Service
 * Authentication hooks and user management.
 */

export { useAuth } from "./hooks/index";
export type {
  UseAuthConfig,
  UseAuthState,
  UseAuthReturn,
  AuthErrorTranslations,
} from "./hooks/index";
export {
  useAuthActionResetPassword,
  useAuthActionVerifyEmail,
  useAuthActionRecoverEmail,
  useAuthActionParams,
  isSupportedAuthActionMode,
} from "./hooks/useAuthAction";
export type {
  AuthActionState,
  UseAuthActionResetPasswordReturn,
  UseAuthActionVerifyEmailReturn,
  UseAuthActionRecoverEmailReturn,
} from "./hooks/useAuthAction";
export type {
  AuthActionMode,
  AuthActionQueryParams,
} from "./helpers/AuthActionHandler";
export type {
  SignUpParams,
  SocialAuthOptions,
  AuthResponse,
  UserFieldsType,
  UserFieldsWriteType,
  UserFieldsReadType,
} from "./helpers/User";
