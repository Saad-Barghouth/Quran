# Security Specification — Smart Quran (المصحف الذكي)

## 1. Data Invariants
1. **Owner-Only Profile Isolation**: Every document at `/profiles/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile.
2. **No Blanket Collection Listing**: `list` on `/profiles` is strictly denied (`if false`) to prevent enumeration of user profiles.
3. **Strict Schema & Key Allowlisting**: Only `userId`, `displayName`, `appState`, `createdAt`, and `updatedAt` are allowed on `/profiles/{userId}`. Shadow/ghost fields (such as `role`, `isAdmin`, `email`, `verified`) are rejected.
4. **Immutable Ownership & Creation Timestamp**: `userId` and `createdAt` cannot be modified after document creation, and timestamps must equal `request.time`.
5. **Bounded `appState` Map**: `appState` must be a map containing at most 21 keys, strictly limited to the allowlisted `USER_STORAGE_KEYS`.
6. **Path Variable Hardening**: `userId` must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: `request.auth.token.email_verified == false` -> `PERMISSION_DENIED`.
3. **Cross-User Read/Write**: User A (`uid: "userA"`) attempts `get`/`update` on `/profiles/userB` -> `PERMISSION_DENIED`.
4. **Collection Enumeration (`list`)**: Authenticated user queries `collection(db, 'profiles')` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User A creates `/profiles/userA` with `{ userId: "userB", ... }` -> `PERMISSION_DENIED`.
6. **Shadow/Ghost Field Injection**: Payload includes `isAdmin: true` or `role: "admin"` -> `PERMISSION_DENIED`.
7. **Arbitrary `appState` Key Injection**: `appState` contains `{ "__proto__": "x" }` or `{ "unknownKey": "val" }` -> `PERMISSION_DENIED`.
8. **Missing Required Fields**: Create payload omits `displayName` or `createdAt` -> `PERMISSION_DENIED`.
9. **Oversized `displayName`**: `displayName` exceeds 80 characters or is empty `""` -> `PERMISSION_DENIED`.
10. **Forged Timestamps**: `createdAt` or `updatedAt` sent as a client timestamp not equal to `request.time` -> `PERMISSION_DENIED`.
11. **Immutable Field Mutation**: Update attempts to change `createdAt` or `userId` -> `PERMISSION_DENIED`.
12. **Invalid Document ID**: Path uses special characters like `user$123` or exceeds 128 chars -> `PERMISSION_DENIED`.
