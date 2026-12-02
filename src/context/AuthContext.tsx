import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured
} from '@/lib/firebase';
import {
  mapFirebaseAuthError,
  sanitizeAppState,
  sanitizeDisplayName,
  shouldUseLocalSnapshot
} from '@/lib/profile-sanitizer';
import {
  APP_STORAGE_CHANGED_EVENT,
  applyUserStorageSnapshot,
  exportLegacyStorageSnapshot,
  exportUserStorageSnapshot,
  getStorageScope,
  hasLegacyMigrationFlag,
  isSnapshotEmpty,
  setLegacyMigrationFlag,
  setStorageScope,
  type UserStorageSnapshot
} from '@/lib/user-storage';
import { publishUserLeaderboardEntry } from '@/lib/leaderboard-service';

export type OAuthProvider = 'google';

interface AuthActionResult {
  error: string | null;
  message?: string | null;
}

interface AuthContextType {
  user: User | null;
  userEmail: string | null;
  displayName: string;
  emailVerified: boolean;
  isAuthenticated: boolean;
  isGuestMode: boolean;
  authEnabled: boolean;
  authReady: boolean;
  storageScope: string;
  storageVersion: number;
  cloudSyncIssue: string | null;
  continueAsGuest: () => void;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (email: string, password: string, displayName: string) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  resendVerificationEmail: () => Promise<AuthActionResult>;
  refreshEmailVerification: () => Promise<AuthActionResult>;
  availableOAuthProviders: Readonly<Record<OAuthProvider, boolean>>;
  signInWithProvider: (provider: OAuthProvider) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  updateDisplayName: (nextDisplayName: string) => Promise<AuthActionResult>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface FirestoreProfileDoc {
  userId?: unknown;
  displayName?: unknown;
  appState?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

const GUEST_SESSION_STORAGE_KEY = 'quranApp:guestSession';

function readPersistedGuestSession(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    return window.localStorage.getItem(GUEST_SESSION_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writePersistedGuestSession(enabled: boolean): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (enabled) {
      window.localStorage.setItem(GUEST_SESSION_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(GUEST_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode failures.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const authEnabled = isFirebaseConfigured;
  const [user, setUser] = useState<User | null>(null);
  const [guestSession, setGuestSession] = useState<boolean>(() => readPersistedGuestSession());
  const [sessionResolved, setSessionResolved] = useState<boolean>(!authEnabled);
  const [profileHydrated, setProfileHydrated] = useState<boolean>(!authEnabled);
  const [displayName, setDisplayName] = useState<string>(() =>
    readPersistedGuestSession() ? 'مستخدم ضيف' : 'مستخدم القرآن'
  );
  const [storageVersion, setStorageVersion] = useState<number>(0);
  const [cloudSyncIssue, setCloudSyncIssue] = useState<string | null>(null);

  const syncTimerRef = useRef<number | null>(null);
  const syncingRef = useRef<boolean>(false);
  const hasRemoteDocRef = useRef<boolean>(false);
  const activeUserRef = useRef<User | null>(null);
  const displayNameRef = useRef<string>(displayName);

  displayNameRef.current = displayName;

  const bumpStorageVersion = useCallback(() => {
    setStorageVersion((prev) => prev + 1);
  }, []);

  const upsertProfile = useCallback(
    async (targetUser: User, nextName?: string, snapshotOverride?: UserStorageSnapshot) => {
      if (!authEnabled || !targetUser.emailVerified) {
        return;
      }

      const path = `profiles/${targetUser.uid}`;
      const cleanName = sanitizeDisplayName(
        nextName ?? targetUser.displayName ?? displayNameRef.current,
        targetUser.email
      );
      const safeAppState = sanitizeAppState(snapshotOverride ?? exportUserStorageSnapshot());

      try {
        if (hasRemoteDocRef.current) {
          await updateDoc(doc(db, 'profiles', targetUser.uid), {
            displayName: cleanName,
            appState: safeAppState,
            updatedAt: serverTimestamp()
          });
        } else {
          await setDoc(doc(db, 'profiles', targetUser.uid), {
            userId: targetUser.uid,
            displayName: cleanName,
            appState: safeAppState,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          hasRemoteDocRef.current = true;
        }
        setCloudSyncIssue(null);
        try {
          await publishUserLeaderboardEntry(targetUser, cleanName);
        } catch {
          // Structured error logged via handleFirestoreError in publishUserLeaderboardEntry.
        }
      } catch (error) {
        setCloudSyncIssue('تعذر مزامنة التقدم مع السحابة حاليًا، وسيتم حفظه محليًا مؤقتًا.');
        handleFirestoreError(error, hasRemoteDocRef.current ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [authEnabled]
  );

  const flushPendingProfileSync = useCallback(async () => {
    const currentUser = activeUserRef.current;
    if (!authEnabled || !currentUser || !currentUser.emailVerified) {
      return;
    }
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (syncingRef.current) {
      return;
    }
    syncingRef.current = true;
    try {
      await upsertProfile(currentUser);
    } catch {
      // Logged by handleFirestoreError; cloudSyncIssue state informs user.
    } finally {
      syncingRef.current = false;
    }
  }, [authEnabled, upsertProfile]);

  const scheduleProfileSync = useCallback(() => {
    const currentUser = activeUserRef.current;
    if (!authEnabled || !currentUser || !currentUser.emailVerified) {
      return;
    }
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void flushPendingProfileSync();
    }, 800);
  }, [authEnabled, flushPendingProfileSync]);

  const hydrateUserProfile = useCallback(
    async (currentUser: User) => {
      setStorageScope(currentUser.uid);
      const fallbackName = sanitizeDisplayName(currentUser.displayName, currentUser.email);

      if (!currentUser.emailVerified) {
        hasRemoteDocRef.current = false;
        setDisplayName(fallbackName);
        setCloudSyncIssue('فعّل بريدك الإلكتروني عبر الرابط المرسل إليك لتفعيل المزامنة السحابية عبر الأجهزة.');
        bumpStorageVersion();
        setProfileHydrated(true);
        return;
      }

      const path = `profiles/${currentUser.uid}`;
      try {
        const snap = await getDoc(doc(db, 'profiles', currentUser.uid));
        hasRemoteDocRef.current = snap.exists();
        const remoteData = snap.exists() ? (snap.data() as FirestoreProfileDoc) : null;
        const remoteName =
          typeof remoteData?.displayName === 'string'
            ? sanitizeDisplayName(remoteData.displayName, currentUser.email)
            : fallbackName;
        const remoteState = remoteData?.appState ? sanitizeAppState(remoteData.appState) : {};

        let localSnapshot = sanitizeAppState(exportUserStorageSnapshot());
        if (isSnapshotEmpty(localSnapshot) && !hasLegacyMigrationFlag()) {
          const legacySnapshot = sanitizeAppState(exportLegacyStorageSnapshot());
          if (!isSnapshotEmpty(legacySnapshot)) {
            applyUserStorageSnapshot(legacySnapshot, { emitChange: false });
            localSnapshot = legacySnapshot;
          }
          setLegacyMigrationFlag();
        }

        if (shouldUseLocalSnapshot(localSnapshot, remoteState)) {
          await upsertProfile(currentUser, remoteName, localSnapshot);
        } else if (!isSnapshotEmpty(remoteState)) {
          applyUserStorageSnapshot(remoteState, { emitChange: false });
          try {
            await publishUserLeaderboardEntry(currentUser, remoteName);
          } catch {
            // Structured error logged via handleFirestoreError.
          }
        } else if (!snap.exists()) {
          await upsertProfile(currentUser, remoteName, localSnapshot);
        } else {
          try {
            await publishUserLeaderboardEntry(currentUser, remoteName);
          } catch {
            // Structured error logged via handleFirestoreError.
          }
        }

        setDisplayName(remoteName);
        setCloudSyncIssue(null);
      } catch (error) {
        setDisplayName(fallbackName);
        setCloudSyncIssue('تعذر تحميل ملف المزامنة السحابية. يعمل التطبيق ببياناتك المحلية مؤقتًا.');
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch {
          // Allow app to continue in local fallback mode without crashing startup.
        }
      } finally {
        bumpStorageVersion();
        setProfileHydrated(true);
      }
    },
    [bumpStorageVersion, upsertProfile]
  );

  useEffect(() => {
    if (!authEnabled) {
      setStorageScope(null);
      setSessionResolved(true);
      setProfileHydrated(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      activeUserRef.current = nextUser;
      setUser(nextUser);
      setSessionResolved(true);

      if (!nextUser) {
        hasRemoteDocRef.current = false;
        const isGuest = readPersistedGuestSession();
        setGuestSession(isGuest);
        setStorageScope(isGuest ? 'guest' : null);
        setDisplayName(isGuest ? 'مستخدم ضيف' : 'مستخدم القرآن');
        setCloudSyncIssue(null);
        bumpStorageVersion();
        setProfileHydrated(true);
        return;
      }

      writePersistedGuestSession(false);
      setGuestSession(false);
      setProfileHydrated(false);
      void hydrateUserProfile(nextUser);
    });

    return () => {
      unsubscribe();
    };
  }, [authEnabled, bumpStorageVersion, hydrateUserProfile]);

  useEffect(() => {
    if (!authEnabled || !user || !user.emailVerified) {
      return;
    }
    const onStorageChanged = () => {
      scheduleProfileSync();
    };
    window.addEventListener(APP_STORAGE_CHANGED_EVENT, onStorageChanged as EventListener);
    return () => {
      window.removeEventListener(APP_STORAGE_CHANGED_EVENT, onStorageChanged as EventListener);
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [authEnabled, scheduleProfileSync, user]);

  useEffect(() => {
    if (!authEnabled || !user || !user.emailVerified) {
      return;
    }
    const handlePageHide = () => {
      void flushPendingProfileSync();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingProfileSync();
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [authEnabled, flushPendingProfileSync, user]);

  const continueAsGuest = useCallback(() => {
    writePersistedGuestSession(true);
    setGuestSession(true);
    setStorageScope('guest');
    setDisplayName('مستخدم ضيف');
    setCloudSyncIssue(null);
    bumpStorageVersion();
  }, [bumpStorageVersion]);

  const signInWithProvider = useCallback(
    async (provider: OAuthProvider): Promise<AuthActionResult> => {
      if (!authEnabled) {
        return { error: 'إعدادات Firebase غير مكتملة.' };
      }
      if (provider !== 'google') {
        return { error: 'موفر تسجيل الدخول المطلوب غير متاح.' };
      }
      try {
        await signInWithPopup(auth, googleProvider);
        return { error: null };
      } catch (error) {
        return { error: mapFirebaseAuthError(error) };
      }
    },
    [authEnabled]
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!authEnabled) {
        return { error: 'إعدادات Firebase غير مكتملة.' };
      }
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        return { error: null };
      } catch (error) {
        return { error: mapFirebaseAuthError(error) };
      }
    },
    [authEnabled]
  );

  const signUp = useCallback(
    async (email: string, password: string, nextDisplayName: string): Promise<AuthActionResult> => {
      if (!authEnabled) {
        return { error: 'إعدادات Firebase غير مكتملة.' };
      }
      const normalizedEmail = email.trim();
      const cleanName = sanitizeDisplayName(nextDisplayName, normalizedEmail);
      try {
        const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        await updateProfile(credential.user, { displayName: cleanName });
        setDisplayName(cleanName);
        if (!credential.user.emailVerified) {
          try {
            await sendEmailVerification(credential.user);
            return {
              error: null,
              message: 'تم إنشاء الحساب بنجاح! أرسلنا رابط التفعيل إلى بريدك الإلكتروني.'
            };
          } catch {
            return { error: null };
          }
        }
        return { error: null };
      } catch (error) {
        return { error: mapFirebaseAuthError(error) };
      }
    },
    [authEnabled]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      if (!authEnabled) {
        return { error: 'إعدادات Firebase غير مكتملة.' };
      }
      const cleanEmail = email.trim();
      if (!cleanEmail) {
        return { error: 'اكتب بريدك الإلكتروني أولًا لإرسال رابط استعادة كلمة المرور.' };
      }
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        return {
          error: null,
          message: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
        };
      } catch (error) {
        return { error: mapFirebaseAuthError(error) };
      }
    },
    [authEnabled]
  );

  const resendVerificationEmail = useCallback(async (): Promise<AuthActionResult> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { error: 'سجّل الدخول أولًا.' };
    }
    try {
      await sendEmailVerification(currentUser);
      return {
        error: null,
        message: 'تم إرسال رسالة تفعيل جديدة إلى بريدك الإلكتروني.'
      };
    } catch (error) {
      return { error: mapFirebaseAuthError(error) };
    }
  }, []);

  const refreshEmailVerification = useCallback(async (): Promise<AuthActionResult> => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      return { error: 'سجّل الدخول أولًا.' };
    }
    try {
      await currentUser.reload();
      const refreshed = auth.currentUser;
      if (refreshed?.emailVerified) {
        setUser(refreshed);
        activeUserRef.current = refreshed;
        await hydrateUserProfile(refreshed);
        return { error: null, message: 'تم تأكيد البريد الإلكتروني وتفعيل المزامنة السحابية.' };
      }
      return { error: 'لم يتم تأكيد البريد الإلكتروني بعد. افتح رسالة التفعيل واضغط على الرابط.' };
    } catch (error) {
      return { error: mapFirebaseAuthError(error) };
    }
  }, [hydrateUserProfile]);

  const signOut = useCallback(async () => {
    writePersistedGuestSession(false);
    if (!authEnabled) {
      setGuestSession(false);
      setStorageScope(null);
      return;
    }
    await flushPendingProfileSync();
    await firebaseSignOut(auth);
    setGuestSession(false);
    setStorageScope(null);
    hasRemoteDocRef.current = false;
  }, [authEnabled, flushPendingProfileSync]);

  const updateDisplayName = useCallback(
    async (nextDisplayName: string): Promise<AuthActionResult> => {
      const cleanName = sanitizeDisplayName(nextDisplayName, user?.email);
      if (!nextDisplayName.trim()) {
        return { error: 'اكتب اسمًا صحيحًا.' };
      }
      if (!authEnabled || !user) {
        setDisplayName(cleanName);
        return { error: null };
      }
      try {
        await updateProfile(user, { displayName: cleanName });
        setDisplayName(cleanName);
        if (user.emailVerified) {
          await upsertProfile(user, cleanName);
        }
        return { error: null };
      } catch (error) {
        return { error: mapFirebaseAuthError(error) };
      }
    },
    [authEnabled, upsertProfile, user]
  );

  const authReady = sessionResolved && profileHydrated;
  const isAuthenticated = Boolean(user) || guestSession;
  const isGuestMode = guestSession && !user;
  const emailVerified = Boolean(user?.emailVerified);

  const availableOAuthProviders = useMemo<Readonly<Record<OAuthProvider, boolean>>>(
    () => ({ google: authEnabled }),
    [authEnabled]
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      userEmail: user?.email ?? null,
      displayName,
      emailVerified,
      isAuthenticated,
      isGuestMode,
      authEnabled,
      authReady,
      storageScope: getStorageScope(),
      storageVersion,
      cloudSyncIssue,
      continueAsGuest,
      signIn,
      signUp,
      sendPasswordReset,
      resendVerificationEmail,
      refreshEmailVerification,
      availableOAuthProviders,
      signInWithProvider,
      signOut,
      updateDisplayName
    }),
    [
      authEnabled,
      authReady,
      availableOAuthProviders,
      cloudSyncIssue,
      continueAsGuest,
      displayName,
      emailVerified,
      isAuthenticated,
      isGuestMode,
      refreshEmailVerification,
      resendVerificationEmail,
      sendPasswordReset,
      signIn,
      signInWithProvider,
      signOut,
      signUp,
      storageVersion,
      updateDisplayName,
      user
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
