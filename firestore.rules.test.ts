import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateProfileWritePayload } from './src/lib/profile-sanitizer';
import { validateLeaderboardWritePayload } from './src/lib/leaderboard';

const rulesText = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('firestore.rules enforces global deny-all, verified owner, strict schema, and protected profiles list', () => {
  assert.match(rulesText, /rules_version\s*=\s*'2'/);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /allow list: if false;/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.userId == existing\(\)\.userId/);
  assert.match(rulesText, /match \/leaderboard\/\{userId\}/);
  assert.match(rulesText, /isValidLeaderboardEntry\(incoming\(\), userId\)/);
});

test('Dirty Dozen profile payload validation rejects invalid/adversarial payloads', () => {
  // 1. Unverified email
  assert.equal(
    validateProfileWritePayload({
      userId: 'uid_123',
      displayName: 'User',
      appState: { quranDarkMode: 'false' },
      emailVerified: false
    }).valid,
    false
  );

  // 2. Invalid userId characters (ID poisoning)
  assert.equal(
    validateProfileWritePayload({
      userId: 'uid$bad/path',
      displayName: 'User',
      appState: { quranDarkMode: 'false' },
      emailVerified: true
    }).valid,
    false
  );

  // 3. Disallowed appState shadow key
  assert.equal(
    validateProfileWritePayload({
      userId: 'uid_123',
      displayName: 'User',
      appState: { isAdmin: 'true' },
      emailVerified: true
    }).valid,
    false
  );

  // 4. Oversized displayName
  assert.equal(
    validateProfileWritePayload({
      userId: 'uid_123',
      displayName: 'A'.repeat(81),
      appState: { quranDarkMode: 'false' },
      emailVerified: true
    }).valid,
    false
  );

  // 5. Valid payload succeeds (including synced daily reminder settings, monthly stats, and Juz evaluations)
  assert.match(rulesText, /'quranReminderSettings'/);
  assert.match(rulesText, /'quranMonthlyStats'/);
  assert.match(rulesText, /'quranMemorizeEvaluations'/);
  assert.equal(
    validateProfileWritePayload({
      userId: 'uid_123',
      displayName: 'سعد',
      appState: {
        quranDarkMode: 'true',
        quranFontSize: '26',
        quranReminderSettings: '{"masterEnabled":true}',
        quranMonthlyStats: '{"dailyMemorizedVerses":{"2026-11-25":5}}',
        quranMemorizeEvaluations: '{"cadence":"daily","records":[],"byJuz":{}}'
      },
      emailVerified: true
    }).valid,
    true
  );
});

test('Dirty Dozen leaderboard payload validation rejects spoofing, shadow fields, and out-of-range stats', () => {
  const validBase = {
    userId: 'uid_123',
    displayName: 'سعد',
    memorizedVerses: 45,
    azkarRepetitions: 320,
    points: 500,
    level: 5,
    streak: 10,
    title: 'حافظ',
    updatedAt: 'SERVER_TIME'
  };

  // Unverified email
  assert.equal(
    validateLeaderboardWritePayload({
      authUid: 'uid_123',
      emailVerified: false,
      docId: 'uid_123',
      data: validBase
    }).valid,
    false
  );

  // Cross-user write / identity spoofing
  assert.equal(
    validateLeaderboardWritePayload({
      authUid: 'uid_123',
      emailVerified: true,
      docId: 'uid_other',
      data: { ...validBase, userId: 'uid_other' }
    }).valid,
    false
  );

  // Shadow PII / privilege escalation field
  assert.equal(
    validateLeaderboardWritePayload({
      authUid: 'uid_123',
      emailVerified: true,
      docId: 'uid_123',
      data: { ...validBase, email: 'leak@example.com' }
    }).valid,
    false
  );

  // Out-of-bounds memorizedVerses (> 6236)
  assert.equal(
    validateLeaderboardWritePayload({
      authUid: 'uid_123',
      emailVerified: true,
      docId: 'uid_123',
      data: { ...validBase, memorizedVerses: 7000 }
    }).valid,
    false
  );

  // Negative azkarRepetitions
  assert.equal(
    validateLeaderboardWritePayload({
      authUid: 'uid_123',
      emailVerified: true,
      docId: 'uid_123',
      data: { ...validBase, azkarRepetitions: -5 }
    }).valid,
    false
  );

  // Valid payload succeeds
  assert.equal(
    validateLeaderboardWritePayload({
      authUid: 'uid_123',
      emailVerified: true,
      docId: 'uid_123',
      data: validBase
    }).valid,
    true
  );
});
