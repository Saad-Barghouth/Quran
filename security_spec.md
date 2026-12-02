# Security Specification — Smart Quran (المصحف الذكي)

## 1. Data Invariants
1. **Owner-Only Profile Isolation**: Every document at `/profiles/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile.
2. **No Blanket Collection Listing on Profiles**: `list` on `/profiles` is strictly denied (`if false`) to prevent enumeration of private user profiles.
3. **PII Split Collection Strategy (`/leaderboard/{userId}`)**: Public leaderboard entries are strictly isolated in `/leaderboard/{userId}` with ZERO PII (`email`, `phone`, `appState` are forbidden). Only `userId`, `displayName`, `memorizedVerses`, `azkarRepetitions`, `points`, `level`, `streak`, `title`, and `updatedAt` are permitted.
4. **Strict Schema & Key Allowlisting**:
   - `/profiles/{userId}` allows only `userId`, `displayName`, `appState`, `createdAt`, `updatedAt`.
   - `/leaderboard/{userId}` allows only `userId`, `displayName`, `memorizedVerses`, `azkarRepetitions`, `points`, `level`, `streak`, `title`, `updatedAt`.
   - Shadow/ghost fields (such as `role`, `isAdmin`, `email`, `verified`) are rejected on both collections.
5. **Immutable Ownership & Temporal Integrity**: `userId` (and `createdAt` on profiles) cannot be modified after creation, and write timestamps must equal `request.time`.
6. **Bounded Values & Path Hardening**:
   - `userId` must match `^[a-zA-Z0-9_\-]+$` and be 1..128 chars.
   - `memorizedVerses` is bounded `0..6236`; `azkarRepetitions` is bounded `0..10000000`; `points` is bounded `0..10000000`; `level` is bounded `1..1000`; `streak` is bounded `0..10000`; `displayName` is `1..80` chars; `title` is `1..40` chars.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write (Profile or Leaderboard)**: `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-User Profile Read / Write**: User A (`uid: "userA"`) attempts `get`/`update` on `/profiles/userB` or `create`/`update`/`delete` on `/leaderboard/userB` -> `PERMISSION_DENIED`.
4. **Profile Collection Enumeration (`list`)**: Authenticated user queries `collection(db, 'profiles')` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User A creates `/profiles/userA` or `/leaderboard/userA` with `{ userId: "userB", ... }` -> `PERMISSION_DENIED`.
6. **Shadow/Ghost Field Injection**: Payload includes `isAdmin: true`, `role: "admin"`, or `email: "leak@example.com"` on either `/profiles` or `/leaderboard` -> `PERMISSION_DENIED`.
7. **Arbitrary `appState` Key Injection**: `appState` contains `{ "__proto__": "x" }` or `{ "unknownKey": "val" }` -> `PERMISSION_DENIED`.
8. **Missing Required Fields**: Create payload omits `displayName`, `createdAt`, or leaderboard numeric counters -> `PERMISSION_DENIED`.
9. **Oversized Strings / Out-of-Range Stats**: `displayName` > 80 chars, `title` > 40 chars, `memorizedVerses` > 6236, or negative `azkarRepetitions` -> `PERMISSION_DENIED`.
10. **Forged Timestamps**: `createdAt` or `updatedAt` sent as a client timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
11. **Immutable Field Mutation**: Update attempts to change `createdAt` or `userId` -> `PERMISSION_DENIED`.
12. **Invalid Document ID**: Path uses special characters like `user$123` or exceeds 128 chars -> `PERMISSION_DENIED`.
