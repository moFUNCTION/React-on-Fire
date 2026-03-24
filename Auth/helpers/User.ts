import {
  collection,
  doc,
  getDocs,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  updateDoc,
  type Firestore,
  type Timestamp,
  type FieldValue,
  deleteDoc,
  addDoc,
} from "firebase/firestore";
import { UploadFiles } from "../../Storage/helpers/uploadFile";
import { type FirebaseStorage } from "firebase/storage";
import { getFirebaseErrorMessage } from "../../Common/lib/ErrorTranslatorToArabic/ErrorTranslatorToArabic";
import {
  type Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithPhoneNumber,
  signInAnonymously,
  signOut,
  sendPasswordResetEmail,
  updatePassword,
  updateEmail,
  updateProfile,
  sendEmailVerification,
  deleteUser,
  reauthenticateWithCredential,
  EmailAuthProvider,
  linkWithCredential,
  type ConfirmationResult,
  RecaptchaVerifier,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  GoogleAuthProvider,
  FacebookAuthProvider,
  TwitterAuthProvider,
  GithubAuthProvider,
} from "firebase/auth/web-extension";
import { isFirestoreValue } from "../../Common/lib/FirestoreValueValidator/FirestoreValueValidator";

type Auth_Provider =
  | "email"
  | "google"
  | "facebook"
  | "twitter"
  | "github"
  | "phone"
  | "anonymous";

interface UserMainProps {
  firestore: Firestore;
  storage: FirebaseStorage;
  auth: Auth;
  /**
   * Firestore collection name where user profile documents are stored.
   * Defaults to "Users".
   */
  usersCollectionName?: string;
}

interface UserCheckExistParams {
  identifier: "email" | "username" | "phone" | "uid";
  value: string;
}

export interface SignUpParams {
  displayName?: string;
  phone?: string;
  gender?: "male" | "female" | "other";
  image?: File;
  email?: string;
  [key: string]: unknown;
}

interface LocationData {
  latitude: number;
  longitude: number;
  accuracy: number;
  altitude: number | null;
  altitudeAccuracy: number | null;
}

interface DeviceInfo {
  userAgent: string;
  platform: string;
  language: string;
  onLine: boolean;
  hardwareConcurrency: number;
  deviceMemory: number | null;
  maxTouchPoints: number;
  vendor: string;
}

export interface SocialAuthOptions {
  saveUserGeo?: boolean;
  saveUserInfo?: boolean;
}

export interface AuthResponse {
  success: boolean;
  user?: FirebaseUser;
  uid?: string;
  isNewUser?: boolean;
  isAnonymous?: boolean;
  message?: string;
}

interface ErrorResponse {
  code: string;
  message_ar: string;
  message_en: string;
  message_fr: string;
  [key: string]: any;
}

export interface UserFieldsType {
  displayName?: string;
  phone?: string;
  gender?: "male" | "female" | "other";
  email?: string;
  auth_provider: Auth_Provider;
  uid: string;
  imagePath?: string;
  image?: string;
  location?: LocationData;
  deviceInfo?: DeviceInfo;
  [key: string]: unknown;
}

export type UserFieldsWriteType = UserFieldsType & {
  createdAt: FieldValue;
  updatedAt?: FieldValue;
};

export type UserFieldsReadType = UserFieldsType & {
  createdAt: Timestamp;
  updatedAt?: Timestamp;
};

export class User {
  private readonly firestore;
  private readonly usersCollection;
  private readonly usersCollectionName: string;
  private readonly storage;
  private readonly auth;
  private phoneConfirmationResult: ConfirmationResult | null = null;

  constructor({
    firestore,
    storage,
    auth,
    usersCollectionName,
  }: UserMainProps) {
    this.firestore = firestore;
    this.storage = storage;
    this.usersCollectionName = usersCollectionName || "Users";
    this.usersCollection = collection(this.firestore, this.usersCollectionName);
    this.auth = auth;
  }

  private throwError(code: string, customData?: any): never {
    const error = {
      code,
      message_ar: getFirebaseErrorMessage(code, "ar"),
      message_en: getFirebaseErrorMessage(code, "en"),
      message_fr: getFirebaseErrorMessage(code, "fr"),
      ...customData,
    };
    throw new Error(JSON.stringify(error));
  }

  async checkIfUserExists({
    identifier = "uid",
    value,
  }: UserCheckExistParams): Promise<{ exists: boolean; data: any[] }> {
    try {
      const usersCol = collection(this.firestore, "Users");
      const adminsCol = collection(this.firestore, "Admins");
      const users_query = query(
        usersCol,
        where(identifier, "==", value),
        limit(1),
      );
      const admins_query = query(
        adminsCol,
        where(identifier, "==", value),
        limit(1),
      );
      const [usersSnap, adminsSnap] = await Promise.all([
        getDocs(users_query),
        getDocs(admins_query),
      ]);
      const data = [
        ...usersSnap.docs.map((item) => ({
          id: item.id,
          ...item.data(),
          _collection: "Users" as const,
        })),
        ...adminsSnap.docs.map((item) => ({
          id: item.id,
          ...item.data(),
          _collection: "Admins" as const,
        })),
      ];
      return {
        exists: data.length > 0,
        data,
      };
    } catch (error: any) {
      console.error("Error checking if user exists:", error);
      return { exists: false, data: [] };
    }
  }

  private prepareUserData(data: Partial<UserFieldsType>): Record<string, any> {
    const userData: Record<string, any> = {};

    for (const key in data) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        const value = data[key as keyof UserFieldsType];

        // Skip undefined, null, and File objects
        if (value === undefined || value === null || value instanceof File) {
          continue;
        }

        // Validate Firestore-compatible values
        if (isFirestoreValue(value, 5)) {
          userData[key] = value;
        } else {
          console.warn(`Skipping invalid Firestore value for key: ${key}`);
        }
      }
    }

    return userData;
  }

  private async uploadUserImage({
    image,
  }: {
    image: File;
  }): Promise<{ image: string; imagePath: string }> {
    try {
      const [{ URL, Path }] = await UploadFiles({
        files: [image],
        // Must match `firebase/storage.rules` → `match /Users/Profile/{allPaths=**}`
        StoragePath: "Users/Profile",
        storage: this.storage,
      });
      return { image: URL, imagePath: Path };
    } catch (error: any) {
      console.error("Error uploading user image:", error);
      this.throwError("storage/upload-failed");
    }
  }

  private async createUserDoc(
    userId: string,
    data: Partial<UserFieldsType>,
  ): Promise<void> {
    try {
      const userDoc = doc(this.usersCollection, userId);
      const userData = this.prepareUserData(data);
      userData.createdAt = serverTimestamp();
      await setDoc(userDoc, userData);
    } catch (error: any) {
      console.error("Error creating user document:", error);
      this.throwError(error.code || "firestore/write-failed");
    }
  }

  private async deleteUserDoc(userId: string): Promise<void> {
    try {
      const userDoc = doc(this.usersCollection, userId);
      await deleteDoc(userDoc);
    } catch (error: any) {
      console.error("Error deleting user document:", error);
      // Don't throw - this is cleanup
    }
  }

  private async getUserLocation(): Promise<LocationData | null> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        console.warn("Geolocation is not supported by this browser");
        resolve(null);
        return;
      }

      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
              altitude: pos.coords.altitude,
              altitudeAccuracy: pos.coords.altitudeAccuracy,
            });
          },
          (error) => {
            console.warn("Error getting location:", error.message);
            resolve(null);
          },
          {
            timeout: 10000,
            maximumAge: 0,
            enableHighAccuracy: false,
          },
        );
      } catch (error) {
        console.error("Error getting location:", error);
        resolve(null);
      }
    });
  }

  private getUserDeviceInfo(): DeviceInfo | null {
    try {
      return {
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        language: navigator.language,
        onLine: navigator.onLine,
        hardwareConcurrency: navigator.hardwareConcurrency || 0,
        deviceMemory: (navigator as any).deviceMemory || null,
        maxTouchPoints: navigator.maxTouchPoints || 0,
        vendor: navigator.vendor || "",
      };
    } catch (error) {
      console.error("Error getting device info:", error);
      return null;
    }
  }

  private async buildUserData(
    baseData: Partial<UserFieldsType>,
    options?: SocialAuthOptions,
  ): Promise<Partial<UserFieldsType>> {
    const userData = { ...baseData };

    if (options?.saveUserGeo) {
      const location = await this.getUserLocation();
      if (location) {
        userData.location = location;
      }
    }

    if (options?.saveUserInfo) {
      const deviceInfo = this.getUserDeviceInfo();
      if (deviceInfo) {
        userData.deviceInfo = deviceInfo;
      }
    }

    return userData;
  }

  private async handleSocialAuthUser(
    user: FirebaseUser,
    provider: Auth_Provider,
    options?: SocialAuthOptions,
    additionalData?: { phone?: string },
  ): Promise<AuthResponse> {
    const userExists = await this.checkIfUserExists({
      identifier: "uid",
      value: user.uid,
    });

    if (!userExists.exists) {
      const userData = await this.buildUserData(
        {
          displayName: user.displayName || undefined,
          email: user.email || undefined,
          phone: additionalData?.phone,
          auth_provider: provider,
          uid: user.uid,
          image: user.photoURL || undefined,
        },
        options,
      );

      await this.createUserDoc(user.uid, userData);
    }

    // Log device login for analytics (both new and existing social auth users)
    try {
      await this.logDeviceLogin(user.uid);
    } catch (logError) {
      console.warn("Device login log failed:", logError);
    }

    return {
      success: true,
      user,
      uid: user.uid,
      isNewUser: !userExists.exists,
    };
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidPassword(password: string): boolean {
    // At least 6 characters (Firebase minimum)
    return password.length >= 6;
  }

  async createUserWithEmail({
    email,
    password,
    userFields,
    storeGeoLocation = false,
    storeDeviceInfo = false,
  }: {
    email: string;
    password: string;
    userFields: SignUpParams;
    storeGeoLocation?: boolean;
    storeDeviceInfo?: boolean;
  }): Promise<AuthResponse> {
    try {
      // Validate inputs
      if (!this.isValidEmail(email)) {
        this.throwError("auth/invalid-email");
      }

      if (!this.isValidPassword(password)) {
        this.throwError("auth/weak-password");
      }

      // Check if user already exists
      const userExists = await this.checkIfUserExists({
        identifier: "email",
        value: email,
      });

      if (userExists.exists) {
        this.throwError("auth/email-already-in-use");
      }

      // Create Firebase auth user first so Storage rules (`request.auth != null`) apply.
      // Uploading before sign-in always failed; path must be `Users/Profile/...` per storage.rules.
      const authResult = await createUserWithEmailAndPassword(
        this.auth,
        email,
        password,
      );

      let imageData: { image?: string; imagePath?: string } = {};
      if (userFields.image && userFields.image instanceof File) {
        try {
          imageData = await this.uploadUserImage({
            image: userFields.image,
          });
        } catch (error) {
          console.error(
            "Failed to upload image, continuing without it:",
            error,
          );
          // Continue without image - don't fail the entire registration
        }
      }

      try {
        // Prepare user data (excluding File object and password)
        const {
          image: _imageFile,
          password: _password,
          ...cleanUserFields
        } = userFields;

        const userData = await this.buildUserData(
          {
            ...cleanUserFields,
            auth_provider: "email",
            email: email,
            uid: authResult.user.uid,
            ...imageData, // Spread image URL and path
          },
          { saveUserGeo: storeGeoLocation, saveUserInfo: storeDeviceInfo },
        );

        // Create Firestore document
        await this.createUserDoc(authResult.user.uid, userData);

        // Log device login for analytics
        try {
          await this.logDeviceLogin(authResult.user.uid);
        } catch (logError) {
          console.warn("Device login log failed:", logError);
        }

        return {
          success: true,
          user: authResult.user,
          uid: authResult.user.uid,
          isNewUser: true,
        };
      } catch (firestoreError: any) {
        // Rollback: delete the auth user if Firestore creation fails
        console.error(
          "Firestore creation failed, rolling back auth user:",
          firestoreError,
        );
        try {
          await deleteUser(authResult.user);
        } catch (deleteError) {
          console.error("Failed to rollback auth user:", deleteError);
        }
        throw firestoreError;
      }
    } catch (error: any) {
      // Re-throw formatted errors
      if (error.message?.startsWith("{")) {
        throw error;
      }
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    try {
      // Validate inputs
      if (!email || !password) {
        this.throwError("auth/invalid-credential");
      }

      const userCredential = await signInWithEmailAndPassword(
        this.auth,
        email,
        password,
      );

      // Log device login for analytics
      try {
        await this.logDeviceLogin(userCredential.user.uid);
      } catch (logError) {
        console.warn("Device login log failed:", logError);
      }

      return {
        success: true,
        user: userCredential.user,
        uid: userCredential.user.uid,
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async loginWithGoogle(
    googleProvider: GoogleAuthProvider,
    options?: SocialAuthOptions,
  ): Promise<AuthResponse> {
    try {
      const result = await signInWithPopup(this.auth, googleProvider);
      return this.handleSocialAuthUser(result.user, "google", options);
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async loginWithFacebook(
    facebookProvider: FacebookAuthProvider,
    options?: SocialAuthOptions,
  ): Promise<AuthResponse> {
    try {
      const result = await signInWithPopup(this.auth, facebookProvider);
      return this.handleSocialAuthUser(result.user, "facebook", options);
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async loginWithTwitter(
    twitterProvider: TwitterAuthProvider,
    options?: SocialAuthOptions,
  ): Promise<AuthResponse> {
    try {
      const result = await signInWithPopup(this.auth, twitterProvider);
      return this.handleSocialAuthUser(result.user, "twitter", options);
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async loginWithGithub(
    githubProvider: GithubAuthProvider,
    options?: SocialAuthOptions,
  ): Promise<AuthResponse> {
    try {
      const result = await signInWithPopup(this.auth, githubProvider);
      return this.handleSocialAuthUser(result.user, "github", options);
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async sendPhoneVerificationCode(
    phoneNumber: string,
    recaptchaContainerId: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      // Validate phone number format (basic check)
      if (!phoneNumber || phoneNumber.length < 10) {
        this.throwError("auth/invalid-phone-number");
      }

      const recaptchaVerifier = new RecaptchaVerifier(
        this.auth,
        recaptchaContainerId,
        {
          size: "invisible",
          callback: () => {
            console.info("reCAPTCHA verified");
          },
          "expired-callback": () => {
            console.warn("reCAPTCHA expired");
          },
        },
      );

      this.phoneConfirmationResult = await signInWithPhoneNumber(
        this.auth,
        phoneNumber,
        recaptchaVerifier,
      );

      return {
        success: true,
        message: "Verification code sent to phone",
      };
    } catch (error: any) {
      this.phoneConfirmationResult = null;
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async verifyPhoneCode(
    verificationCode: string,
    phoneNumber: string,
    options?: SocialAuthOptions,
  ): Promise<AuthResponse> {
    try {
      if (!this.phoneConfirmationResult) {
        this.throwError("auth/invalid-verification-code");
      }

      if (!verificationCode || verificationCode.length !== 6) {
        this.throwError("auth/invalid-verification-code");
      }

      const userCredential =
        await this.phoneConfirmationResult.confirm(verificationCode);

      const result = await this.handleSocialAuthUser(
        userCredential.user,
        "phone",
        options,
        { phone: phoneNumber },
      );

      this.phoneConfirmationResult = null;
      return result;
    } catch (error: any) {
      this.phoneConfirmationResult = null;
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async signInAnonymously(): Promise<AuthResponse> {
    try {
      const result = await signInAnonymously(this.auth);
      return {
        success: true,
        user: result.user,
        uid: result.user.uid,
        isAnonymous: true,
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async getCurrentUser(): Promise<FirebaseUser | null> {
    return this.auth.currentUser;
  }

  /**
   * Fetch the Firestore user document (from `usersCollectionName`) and return its data.
   * This is used to merge auth user fields with profile/user-doc fields.
   */
  async getUserDocData(
    userId: string,
  ): Promise<Partial<UserFieldsType> | null> {
    try {
      const userDoc = doc(this.usersCollection, userId);
      const snap = await getDoc(userDoc);
      if (!snap.exists()) return null;
      return snap.data() as Partial<UserFieldsType>;
    } catch (error) {
      console.log(error);
      console.error("Failed to fetch user doc data:", error);
      return null;
    }
  }

  /**
   * Subscribe to the Firestore user document in realtime.
   * Returns an unsubscribe function. Callback receives doc data or null if doc doesn't exist.
   */
  subscribeToUserDoc(
    userId: string,
    onData: (data: Partial<UserFieldsType> | null) => void,
  ): () => void {
    const userDocRef = doc(this.usersCollection, userId);
    return onSnapshot(
      userDocRef,
      (snap) => {
        const data = snap.exists()
          ? (snap.data() as Partial<UserFieldsType>)
          : null;
        onData(data);
      },
      (error) => {
        console.error("Failed to subscribe to user doc:", error);
        onData(null);
      },
    );
  }

  async signOut(): Promise<{ success: boolean; message: string }> {
    try {
      await signOut(this.auth);
      return {
        success: true,
        message: "User signed out successfully",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async deleteAccount(
    currentUser: FirebaseUser,
  ): Promise<{ success: boolean; message: string }> {
    try {
      const userId = currentUser.uid;

      // Delete Firestore document first
      await this.deleteUserDoc(userId);

      // Then delete auth user
      await deleteUser(currentUser);

      return {
        success: true,
        message: "Account deleted successfully",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async reauthenticate(
    currentUser: FirebaseUser,
    password: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (!currentUser.email) {
        this.throwError("auth/invalid-email");
      }

      if (!password) {
        this.throwError("auth/invalid-credential");
      }

      const credential = EmailAuthProvider.credential(
        currentUser.email,
        password,
      );

      await reauthenticateWithCredential(currentUser, credential);

      return {
        success: true,
        message: "User reauthenticated successfully",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async sendPasswordResetEmail(
    email: string,
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.isValidEmail(email)) {
        this.throwError("auth/invalid-email");
      }

      await sendPasswordResetEmail(this.auth, email);

      return {
        success: true,
        message: "Password reset email sent",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async updatePassword(
    newPassword: string,
    currentUser: FirebaseUser,
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.isValidPassword(newPassword)) {
        this.throwError("auth/weak-password");
      }

      await updatePassword(currentUser, newPassword);

      return {
        success: true,
        message: "Password updated successfully",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async updateUserEmail(
    newEmail: string,
    currentUser: FirebaseUser,
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.isValidEmail(newEmail)) {
        this.throwError("auth/invalid-email");
      }

      await updateEmail(currentUser, newEmail);

      return {
        success: true,
        message: "Email updated successfully",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async sendEmailVerification(
    currentUser: FirebaseUser,
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (!currentUser.email) {
        this.throwError("auth/invalid-email");
      }

      await sendEmailVerification(currentUser);

      return {
        success: true,
        message: "Email verification sent",
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }
  async updateUserProfile(
    currentUser: FirebaseUser,
    { displayName, photoURL }: { displayName?: string; photoURL?: string },
  ): Promise<{ success: boolean; message: string; user: FirebaseUser }> {
    try {
      if (!displayName && !photoURL) {
        this.throwError("auth/invalid-argument");
      }

      await updateProfile(currentUser, {
        displayName: displayName ?? currentUser.displayName,
        photoURL: photoURL ?? currentUser.photoURL,
      });

      return {
        success: true,
        message: "Profile updated successfully",
        user: currentUser,
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  async updateUserDocData(
    userId: string,
    data: Partial<UserFieldsType>,
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (!userId) {
        this.throwError("firestore/invalid-argument");
      }

      if (!data || Object.keys(data).length === 0) {
        this.throwError("firestore/invalid-argument");
      }

      const userDoc = doc(this.usersCollection, userId);
      const userData = this.prepareUserData(data);

      if (Object.keys(userData).length === 0) {
        this.throwError("firestore/no-valid-data");
      }

      userData.updatedAt = serverTimestamp();

      await updateDoc(userDoc, userData);

      return {
        success: true,
        message: "User document updated successfully",
      };
    } catch (error: any) {
      this.throwError(error.code || "firestore/write-failed");
    }
  }

  async linkAccountWithProvider(
    currentUser: FirebaseUser,
    provider:
      | GoogleAuthProvider
      | FacebookAuthProvider
      | TwitterAuthProvider
      | GithubAuthProvider,
  ): Promise<{ success: boolean; message: string; user: FirebaseUser }> {
    try {
      const result = await signInWithPopup(this.auth, provider);

      if (!result.user.providerData[0]) {
        this.throwError("auth/invalid-credential");
      }

      await linkWithCredential(currentUser, result.user.providerData[0] as any);

      return {
        success: true,
        message: "Provider linked successfully",
        user: currentUser,
      };
    } catch (error: any) {
      this.throwError(error.code || "auth/unknown-error");
    }
  }

  isEmailVerified(currentUser: FirebaseUser): boolean {
    return currentUser.emailVerified;
  }

  isAnonymousUser(currentUser: FirebaseUser): boolean {
    return currentUser.isAnonymous;
  }

  getUserProviders(currentUser: FirebaseUser): string[] {
    return currentUser.providerData.map((provider) => provider.providerId);
  }

  hasProvider(currentUser: FirebaseUser, providerId: string): boolean {
    return currentUser.providerData.some(
      (provider) => provider.providerId === providerId,
    );
  }

  /**
   * Log device and location information to a subcollection
   */
  async logDeviceLogin(
    userId: string,
  ): Promise<{ success: boolean; message: string; logId?: string }> {
    try {
      // Get device info
      const deviceInfo = this.getUserDeviceInfo();
      if (!deviceInfo) {
        this.throwError("device/info-not-available");
      }

      // Get location info
      const location = await this.getUserLocation();

      // Create log entry
      const logEntry = {
        deviceInfo,
        location,
        loggedInAt: serverTimestamp(),
      };

      // Add to subcollection: {usersCollectionName}/{userId}/loggedDevices
      const userDocRef = doc(this.firestore, this.usersCollectionName, userId);
      const loggedDevicesCollection = collection(userDocRef, "loggedDevices");
      const docRef = await addDoc(loggedDevicesCollection, logEntry);

      return {
        success: true,
        message: "Device login logged successfully",
        logId: docRef.id,
      };
    } catch (error: any) {
      if (error.message?.startsWith("{")) {
        throw error;
      }
      this.throwError(error.code || "firestore/write-failed");
    }
  }
}
