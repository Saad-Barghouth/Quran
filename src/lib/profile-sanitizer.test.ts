import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_DISPLAY_NAME_LENGTH,
  mapFirebaseAuthError,
  sanitizeAppState,
  sanitizeDisplayName,
  shouldUseLocalSnapshot
} from './profile-sanitizer';

test('sanitizeDisplayName trims, falls back to email prefix, and clamps length', () => {
  assert.equal(sanitizeDisplayName('  أحمد محمد  ', 'a@b.com'), 'أحمد محمد');
  assert.equal(sanitizeDisplayName('', 'ali.hassan@example.com'), 'ali hassan');
  assert.equal(sanitizeDisplayName('', ''), 'مستخدم جديد');
  const longName = 'س'.repeat(150);
  assert.equal(sanitizeDisplayName(longName).length, MAX_DISPLAY_NAME_LENGTH);
});

test('sanitizeAppState strips disallowed shadow keys and non-string values', () => {
  const result = sanitizeAppState({
    quranDarkMode: 'true',
    quranFontSize: '28',
    isAdmin: 'true',
    role: 'superadmin',
    quranCurrentSurah: 2
  });
  assert.deepEqual(result, {
    quranDarkMode: 'true',
    quranFontSize: '28'
  });
});

test('shouldUseLocalSnapshot prefers newer or higher-progress local snapshot', () => {
  const olderRemote = {
    quranUserProgress: JSON.stringify({ points: 10, totalRead: 5 }),
    quranLastStateSyncAt: '2026-01-01T00:00:00.000Z'
  };
  const newerLocal = {
    quranUserProgress: JSON.stringify({ points: 50, totalRead: 25 }),
    quranLastStateSyncAt: '2026-01-02T00:00:00.000Z'
  };
  assert.equal(shouldUseLocalSnapshot(newerLocal, olderRemote), true);
  assert.equal(shouldUseLocalSnapshot({}, olderRemote), false);
});

test('mapFirebaseAuthError returns clear Arabic messages', () => {
  assert.ok(mapFirebaseAuthError({ code: 'auth/email-already-in-use' }).includes('مسجل بالفعل'));
  assert.ok(mapFirebaseAuthError({ code: 'auth/invalid-credential' }).includes('غير صحيحة'));
  assert.ok(mapFirebaseAuthError({ code: 'auth/unauthorized-domain' }).includes('Authorized domains'));
  assert.ok(mapFirebaseAuthError({ code: 'auth/operation-not-allowed' }).includes('Google'));
});
