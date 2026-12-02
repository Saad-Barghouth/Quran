import { SNAPSHOT_UPDATED_AT_KEY, USER_STORAGE_KEYS, type UserStorageSnapshot } from './user-storage';

export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_USER_ID_LENGTH = 128;
export const USER_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const ALLOWED_APP_STATE_KEYS = new Set<string>(USER_STORAGE_KEYS);

export function sanitizeDisplayName(rawName: string | null | undefined, fallbackEmail?: string | null): string {
  const cleaned = (rawName ?? '').trim();
  if (cleaned.length > 0) {
    return cleaned.slice(0, MAX_DISPLAY_NAME_LENGTH);
  }

  const emailPrefix = (fallbackEmail ?? '')
    .trim()
    .split('@')[0]
    ?.replace(/[._-]+/g, ' ')
    .trim();

  if (emailPrefix && emailPrefix.length > 0) {
    return emailPrefix.slice(0, MAX_DISPLAY_NAME_LENGTH);
  }

  return 'مستخدم جديد';
}

export function sanitizeAppState(rawState: unknown): UserStorageSnapshot {
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    return {};
  }

  const sanitized: UserStorageSnapshot = {};
  for (const [key, value] of Object.entries(rawState as Record<string, unknown>)) {
    if (!ALLOWED_APP_STATE_KEYS.has(key)) {
      continue;
    }
    if (typeof value === 'string') {
      sanitized[key] = value.slice(0, 120_000);
    }
  }
  return sanitized;
}

export function hasMeaningfulSnapshot(snapshot: UserStorageSnapshot | null | undefined): boolean {
  if (!snapshot) {
    return false;
  }
  return Object.keys(snapshot).some((key) => key !== SNAPSHOT_UPDATED_AT_KEY);
}

export function getSnapshotTimestamp(snapshot: UserStorageSnapshot | null | undefined): number {
  const raw = snapshot?.[SNAPSHOT_UPDATED_AT_KEY];
  if (!raw) {
    return 0;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getSnapshotProgressScore(snapshot: UserStorageSnapshot | null | undefined): number {
  if (!snapshot) {
    return 0;
  }
  const rawProgress = snapshot.quranUserProgress;
  if (!rawProgress) {
    return 0;
  }
  try {
    const parsed = JSON.parse(rawProgress) as {
      points?: number;
      totalRead?: number;
      memorizedSurahs?: unknown[];
      completedChallenges?: unknown[];
      unlockedAchievements?: unknown[];
    };
    const points = typeof parsed.points === 'number' ? parsed.points : 0;
    const totalRead = typeof parsed.totalRead === 'number' ? parsed.totalRead : 0;
    const memorized = Array.isArray(parsed.memorizedSurahs) ? parsed.memorizedSurahs.length : 0;
    const challenges = Array.isArray(parsed.completedChallenges) ? parsed.completedChallenges.length : 0;
    const achievements = Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements.length : 0;
    return points * 50 + totalRead + memorized * 200 + challenges * 250 + achievements * 250;
  } catch {
    return 0;
  }
}

export function shouldUseLocalSnapshot(
  localSnapshot: UserStorageSnapshot,
  remoteSnapshot: UserStorageSnapshot | null
): boolean {
  if (!hasMeaningfulSnapshot(localSnapshot)) {
    return false;
  }
  if (!hasMeaningfulSnapshot(remoteSnapshot)) {
    return true;
  }

  const localTimestamp = getSnapshotTimestamp(localSnapshot);
  const remoteTimestamp = getSnapshotTimestamp(remoteSnapshot);
  if (localTimestamp && remoteTimestamp && localTimestamp > remoteTimestamp) {
    return true;
  }
  if (localTimestamp && !remoteTimestamp) {
    return true;
  }

  const localScore = getSnapshotProgressScore(localSnapshot);
  const remoteScore = getSnapshotProgressScore(remoteSnapshot);
  return localScore > remoteScore;
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : '';
  const normalized = `${code} ${message}`.toLowerCase();

  if (normalized.includes('auth/invalid-email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  if (normalized.includes('auth/email-already-in-use')) {
    return 'هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بدلًا من إنشاء حساب جديد.';
  }
  if (
    normalized.includes('auth/invalid-credential') ||
    normalized.includes('auth/wrong-password') ||
    normalized.includes('auth/user-not-found')
  ) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (normalized.includes('auth/weak-password')) {
    return 'كلمة المرور ضعيفة. اختر كلمة مرور من 6 أحرف على الأقل (يفضل 8 أحرف).';
  }
  if (normalized.includes('auth/too-many-requests')) {
    return 'محاولات كثيرة متتالية. انتظر قليلًا ثم حاول مرة أخرى.';
  }
  if (normalized.includes('auth/popup-closed-by-user')) {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
  }
  if (normalized.includes('auth/popup-blocked')) {
    return 'المتصفح منع نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة وحاول مرة أخرى.';
  }
  if (normalized.includes('auth/unauthorized-domain')) {
    return 'هذا النطاق غير مضاف في النطاقات المصرح بها (Authorized domains) داخل إعدادات Firebase Authentication.';
  }
  if (normalized.includes('auth/operation-not-allowed')) {
    return 'تسجيل البريد وكلمة المرور غير مفعّل حاليًا في وحدة تحكم Firebase. يمكنك الدخول فورًا بحساب Google أو كضيف، أو تفعيل موفر Email/Password من Firebase Console.';
  }
  if (normalized.includes('auth/network-request-failed')) {
    return 'تعذر الاتصال بالشبكة. تحقق من الإنترنت وحاول مرة أخرى.';
  }
  if (normalized.includes('auth/user-disabled')) {
    return 'تم إيقاف هذا الحساب. تواصل مع الدعم الفني.';
  }

  return 'تعذر إتمام العملية الآن. حاول مرة أخرى.';
}

export function validateProfileWritePayload(payload: {
  userId?: unknown;
  displayName?: unknown;
  appState?: unknown;
  emailVerified?: boolean;
}): { valid: boolean; reason?: string } {
  if (!payload.emailVerified) {
    return { valid: false, reason: 'PERMISSION_DENIED: email_verified must be true' };
  }
  if (
    typeof payload.userId !== 'string' ||
    payload.userId.length < 1 ||
    payload.userId.length > MAX_USER_ID_LENGTH ||
    !USER_ID_PATTERN.test(payload.userId)
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid userId' };
  }
  if (
    typeof payload.displayName !== 'string' ||
    payload.displayName.trim().length < 1 ||
    payload.displayName.length > MAX_DISPLAY_NAME_LENGTH
  ) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid displayName' };
  }
  if (!payload.appState || typeof payload.appState !== 'object' || Array.isArray(payload.appState)) {
    return { valid: false, reason: 'PERMISSION_DENIED: invalid appState map' };
  }
  const keys = Object.keys(payload.appState as Record<string, unknown>);
  if (keys.length > ALLOWED_APP_STATE_KEYS.size) {
    return { valid: false, reason: 'PERMISSION_DENIED: appState exceeds max keys' };
  }
  for (const key of keys) {
    if (!ALLOWED_APP_STATE_KEYS.has(key)) {
      return { valid: false, reason: `PERMISSION_DENIED: disallowed appState key "${key}"` };
    }
  }
  return { valid: true };
}
