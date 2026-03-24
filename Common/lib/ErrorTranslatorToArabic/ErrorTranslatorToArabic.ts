/**
 * Supported Locales
 */
export type FirebaseLocale = "ar" | "en" | "fr";

/**
 * Structure of a single error entry
 */
interface ErrorEntry {
  code: string;
  ar: string;
  en: string;
  fr: string;
}

/**
 * The full error map
 */
const firebaseErrorMessages: Record<string, ErrorEntry> = {
  // --- AUTH ERRORS ---
  "auth/invalid-email": {
    code: "INVALID_EMAIL",
    ar: "البريد الإلكتروني غير صالح",
    en: "Invalid email address",
    fr: "Adresse e-mail invalide",
  },
  "auth/user-disabled": {
    code: "USER_DISABLED",
    ar: "تم تعطيل المستخدم",
    en: "User account has been disabled",
    fr: "Le compte utilisateur a été désactivé",
  },
  "auth/user-not-found": {
    code: "USER_NOT_FOUND",
    ar: "لم يتم العثور على المستخدم",
    en: "User not found",
    fr: "Utilisateur non trouvé",
  },
  "auth/wrong-password": {
    code: "WRONG_PASSWORD",
    ar: "كلمة المرور خاطئة",
    en: "Incorrect password",
    fr: "Mot de passe incorrect",
  },
  "auth/email-already-in-use": {
    code: "EMAIL_IN_USE",
    ar: "البريد الإلكتروني مستخدم بالفعل",
    en: "Email is already in use",
    fr: "Cet e-mail est déjà utilisé",
  },
  "auth/operation-not-allowed": {
    code: "OPERATION_NOT_ALLOWED",
    ar: "العملية غير مسموح بها",
    en: "Operation not allowed",
    fr: "Opération non autorisée",
  },
  "auth/weak-password": {
    code: "WEAK_PASSWORD",
    ar: "كلمة المرور ضعيفة",
    en: "Password is too weak",
    fr: "Le mot de passe est trop faible",
  },
  "auth/invalid-verification-code": {
    code: "INVALID_VERIFICATION_CODE",
    ar: "رمز التحقق غير صالح",
    en: "Invalid verification code",
    fr: "Code de vérification invalide",
  },
  "auth/invalid-verification-id": {
    code: "INVALID_VERIFICATION_ID",
    ar: "معرف التحقق غير صالح",
    en: "Invalid verification ID",
    fr: "ID de vérification invalide",
  },
  "auth/invalid-credential": {
    code: "INVALID_CREDENTIAL",
    ar: "بيانات المستخدم غير صحيحة",
    en: "Invalid user credentials",
    fr: "Identifiants invalides",
  },
  "auth/too-many-requests": {
    code: "TOO_MANY_REQUESTS",
    ar: "تم تجاوز الحد المسموح من المحاولات. يرجى المحاولة لاحقاً",
    en: "Too many requests. Please try again later",
    fr: "Trop de tentatives. Veuillez réessayer plus tard",
  },
  "auth/expired-action-code": {
    code: "EXPIRED_ACTION_CODE",
    ar: "انتهت صلاحية الرابط. يرجى طلب رابط جديد",
    en: "This link has expired. Please request a new one",
    fr: "Ce lien a expiré. Veuillez en demander un nouveau",
  },
  "auth/invalid-action-code": {
    code: "INVALID_ACTION_CODE",
    ar: "الرابط غير صالح أو تم استخدامه مسبقاً",
    en: "This link is invalid or has already been used",
    fr: "Ce lien est invalide ou a déjà été utilisé",
  },
  "auth/network-request-failed": {
    code: "NETWORK_REQUEST_FAILED",
    ar: "فشل الاتصال بالشبكة. تحقق من اتصالك بالإنترنت",
    en: "Network request failed. Check your internet connection",
    fr: "Échec de la requête réseau. Vérifiez votre connexion Internet",
  },

  // --- FIRESTORE ERRORS ---
  "firestore/cancelled": {
    code: "FIRESTORE_CANCELLED",
    ar: "تم إلغاء العملية",
    en: "Operation cancelled",
    fr: "Opération annulée",
  },
  "firestore/unknown": {
    code: "FIRESTORE_UNKNOWN",
    ar: "خطأ غير معروف",
    en: "Unknown Firestore error",
    fr: "Erreur Firestore inconnue",
  },
  "firestore/invalid-argument": {
    code: "FIRESTORE_INVALID_ARGUMENT",
    ar: "وسيطة غير صالحة",
    en: "Invalid argument",
    fr: "Argument invalide",
  },
  "firestore/deadline-exceeded": {
    code: "FIRESTORE_DEADLINE_EXCEEDED",
    ar: "انتهت المهلة المحددة",
    en: "Deadline exceeded",
    fr: "Délai expiré",
  },
  "firestore/not-found": {
    code: "FIRESTORE_NOT_FOUND",
    ar: "لم يتم العثور على المستند",
    en: "Document not found",
    fr: "Document non trouvé",
  },
  "firestore/already-exists": {
    code: "FIRESTORE_ALREADY_EXISTS",
    ar: "المستند موجود بالفعل",
    en: "Document already exists",
    fr: "Le document existe déjà",
  },
  "firestore/permission-denied": {
    code: "FIRESTORE_PERMISSION_DENIED",
    ar: "تم رفض الإذن",
    en: "Permission denied",
    fr: "Permission refusée",
  },
  "firestore/resource-exhausted": {
    code: "FIRESTORE_RESOURCE_EXHAUSTED",
    ar: "استنفدت الموارد",
    en: "Resource exhausted",
    fr: "Ressources épuisées",
  },
  "firestore/failed-precondition": {
    code: "FIRESTORE_FAILED_PRECONDITION",
    ar: "فشل شرط مسبق",
    en: "Failed precondition",
    fr: "Échec de précondition",
  },
  "firestore/aborted": {
    code: "FIRESTORE_ABORTED",
    ar: "تم إجهاض العملية",
    en: "Operation aborted",
    fr: "Opération interrompue",
  },
  "firestore/out-of-range": {
    code: "FIRESTORE_OUT_OF_RANGE",
    ar: "خارج النطاق المسموح به",
    en: "Out of range",
    fr: "Hors de portée",
  },
  "firestore/unimplemented": {
    code: "FIRESTORE_UNIMPLEMENTED",
    ar: "لم يتم تنفيذ الوظيفة",
    en: "Function not implemented",
    fr: "Fonction non implémentée",
  },
  "firestore/internal": {
    code: "FIRESTORE_INTERNAL",
    ar: "خطأ داخلي",
    en: "Internal error",
    fr: "Erreur interne",
  },
  "firestore/unavailable": {
    code: "FIRESTORE_UNAVAILABLE",
    ar: "الخدمة غير متوفرة",
    en: "Service unavailable",
    fr: "Service indisponible",
  },
  "firestore/data-loss": {
    code: "FIRESTORE_DATA_LOSS",
    ar: "فقدان البيانات",
    en: "Data loss",
    fr: "Perte de données",
  },
  "firestore/unauthenticated": {
    code: "FIRESTORE_UNAUTHENTICATED",
    ar: "غير مصادق عليه",
    en: "Unauthenticated",
    fr: "Non authentifié",
  },

  // --- STORAGE ERRORS ---
  "storage/unknown": {
    code: "STORAGE_UNKNOWN",
    ar: "خطأ غير معروف",
    en: "Unknown storage error",
    fr: "Erreur de stockage inconnue",
  },
  "storage/object-not-found": {
    code: "STORAGE_OBJECT_NOT_FOUND",
    ar: "لم يتم العثور على الملف",
    en: "File not found",
    fr: "Fichier non trouvé",
  },
  "storage/bucket-not-found": {
    code: "STORAGE_BUCKET_NOT_FOUND",
    ar: "لم يتم العثور على الحاوية",
    en: "Storage bucket not found",
    fr: "Bucket de stockage non trouvé",
  },
  "storage/project-not-found": {
    code: "STORAGE_PROJECT_NOT_FOUND",
    ar: "لم يتم العثور على المشروع",
    en: "Project not found",
    fr: "Projet non trouvé",
  },
  "storage/quota-exceeded": {
    code: "STORAGE_QUOTA_EXCEEDED",
    ar: "تم تجاوز الحصة المسموح بها",
    en: "Quota exceeded",
    fr: "Quota dépassé",
  },
  "storage/unauthenticated": {
    code: "STORAGE_UNAUTHENTICATED",
    ar: "غير مصادق عليه",
    en: "Unauthenticated",
    fr: "Non authentifié",
  },
  "storage/unauthorized": {
    code: "STORAGE_UNAUTHORIZED",
    ar: "غير مصرح له",
    en: "Unauthorized access",
    fr: "Accès non autorisé",
  },
  "storage/retry-limit-exceeded": {
    code: "STORAGE_RETRY_LIMIT_EXCEEDED",
    ar: "تم تجاوز حد إعادة المحاولة",
    en: "Retry limit exceeded",
    fr: "Limite de tentatives dépassée",
  },
  "storage/invalid-checksum": {
    code: "STORAGE_INVALID_CHECKSUM",
    ar: "رمز التحقق غير صالح",
    en: "Invalid checksum",
    fr: "Somme de contrôle invalide",
  },
  "storage/canceled": {
    code: "STORAGE_CANCELED",
    ar: "تم إلغاء العملية",
    en: "Operation canceled",
    fr: "Opération annulée",
  },
  "storage/invalid-event-name": {
    code: "STORAGE_INVALID_EVENT_NAME",
    ar: "اسم الحدث غير صالح",
    en: "Invalid event name",
    fr: "Nom d'événement invalide",
  },
  "storage/invalid-url": {
    code: "STORAGE_INVALID_URL",
    ar: "عنوان URL غير صالح",
    en: "Invalid URL",
    fr: "URL invalide",
  },
  "storage/invalid-argument": {
    code: "STORAGE_INVALID_ARGUMENT",
    ar: "وسيطة غير صالحة",
    en: "Invalid argument",
    fr: "Argument invalide",
  },
  "storage/no-default-bucket": {
    code: "STORAGE_NO_DEFAULT_BUCKET",
    ar: "لا يوجد حاوية افتراضية",
    en: "No default bucket configured",
    fr: "Aucun bucket par défaut configuré",
  },
  "storage/cannot-slice-blob": {
    code: "STORAGE_CANNOT_SLICE_BLOB",
    ar: "لا يمكن تقسيم الكتلة",
    en: "Cannot slice blob",
    fr: "Impossible de découper le blob",
  },

  // --- REALTIME DATABASE ERRORS ---
  "database/disconnected": {
    code: "DB_DISCONNECTED",
    ar: "تم فصل الاتصال",
    en: "Database disconnected",
    fr: "Base de données déconnectée",
  },
  "database/expired-token": {
    code: "DB_EXPIRED_TOKEN",
    ar: "انتهت صلاحية الرمز",
    en: "Token expired",
    fr: "Jeton expiré",
  },
  "database/invalid-token": {
    code: "DB_INVALID_TOKEN",
    ar: "الرمز غير صالح",
    en: "Invalid token",
    fr: "Jeton invalide",
  },
  "database/invalid-argument": {
    code: "DB_INVALID_ARGUMENT",
    ar: "وسيطة غير صالحة",
    en: "Invalid argument",
    fr: "Argument invalide",
  },
  "database/permission-denied": {
    code: "DB_PERMISSION_DENIED",
    ar: "تم رفض الإذن",
    en: "Permission denied",
    fr: "Permission refusée",
  },
  "database/unauthenticated": {
    code: "DB_UNAUTHENTICATED",
    ar: "غير مصادق عليه",
    en: "Unauthenticated",
    fr: "Non authentifié",
  },
  "database/unauthorized": {
    code: "DB_UNAUTHORIZED",
    ar: "غير مصرح له",
    en: "Unauthorized",
    fr: "Non autorisé",
  },
  "database/unknown-error": {
    code: "DB_UNKNOWN_ERROR",
    ar: "خطأ غير معروف",
    en: "Unknown database error",
    fr: "Erreur de base de données inconnue",
  },
  "database/network-error": {
    code: "DB_NETWORK_ERROR",
    ar: "خطأ في الشبكة",
    en: "Network error",
    fr: "Erreur réseau",
  },
  "database/failed-precondition": {
    code: "DB_FAILED_PRECONDITION",
    ar: "فشل شرط مسبق",
    en: "Failed precondition",
    fr: "Échec de précondition",
  },
  "database/timeout": {
    code: "DB_TIMEOUT",
    ar: "انتهت المهلة المحددة",
    en: "Operation timed out",
    fr: "Délai d'opération dépassé",
  },
  "database/too-big": {
    code: "DB_TOO_BIG",
    ar: "البيانات كبيرة جداً",
    en: "Data is too large",
    fr: "Les données sont trop volumineuses",
  },

  unknown: {
    code: "UNKNOWN_ERROR",
    ar: "حدث خطأ غير معروف",
    en: "An unknown error occurred",
    fr: "Une erreur inconnue est survenue",
  },
};

/**
 * Returns localized Firebase error object in TypeScript
 */
export function getFirebaseErrorMessage(
  errorCode: string,
  locale: FirebaseLocale = "en"
): { code: string; message: string } {
  const errorData =
    firebaseErrorMessages[errorCode] || firebaseErrorMessages["unknown"];

  return {
    code: errorData.code,
    message: errorData[locale],
  };
}
