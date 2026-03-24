import { getFunctions, httpsCallable } from "firebase/functions";
import type { FirebaseApp } from "firebase/app";

export type NotificationAudience = "students" | "teachers" | "admins";

export type AdminNotificationRoleFilter =
  | "all"
  | "Owner"
  | "Moderator"
  | "Customer_Service";

export type SendAdminNotificationInput = {
  title: string;
  body: string;
  audience: NotificationAudience;
  /** Only when audience === "admins" */
  adminRole?: AdminNotificationRoleFilter;
};

/**
 * Registers the device token to FCM topics (students / teachers / admins) based on Firestore.
 * Requires signed-in user; call after FCM token is obtained.
 */
export async function callSubscribeFcmTopics(app: FirebaseApp, token: string) {
  const fn = httpsCallable<{ token: string }, { success: boolean; topics: string[] }>(
    getFunctions(app),
    "subscribeFcmTopics",
  );
  return fn({ token });
}

/**
 * Sends a push notification to an audience (Cloud Function — admin only).
 */
export async function callSendAdminNotification(
  app: FirebaseApp,
  data: SendAdminNotificationInput,
) {
  const fn = httpsCallable<
    SendAdminNotificationInput,
    { success: boolean; topic: string }
  >(getFunctions(app), "sendAdminNotification");
  return fn(data);
}
