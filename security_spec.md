# MY ERA — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every document in MY ERA resides at `/users/{uid}` or a subcollection beneath `/users/{uid}`. No user may ever `get`, `list`, `create`, `update`, or `delete` any document where `uid != request.auth.uid`.
2. **No Directory Enumeration**: `allow list` on `/users` is strictly denied (`false`). Users can only read their own document `/users/{uid}`.
3. **Verified Identity for Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Master Gate Relational Sync**: Creating or updating documents in `/users/{uid}/goals/{goalId}` or `/users/{uid}/habits/{habitId}` requires that the parent `/users/{uid}` document exists and belongs to `request.auth.uid`.
5. **Immutable Provenance & Strict Server Timestamps**: `uid`, `id`, and `createdAt` are immutable after creation; `createdAt == request.time` on create and `updatedAt == request.time` on create and update.
6. **Terminal Goal Locking**: Once a goal's `status` reaches `'archived'`, no further updates are permitted (only delete).
7. **Strict Schema & Volumetric Bounds**: No unknown ("shadow") keys allowed (`hasOnly`); every string has an explicit `.size()` bound; every array is bounded (`<= 12` elements) with element-type verification.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Profile Read**: User A attempts `get(/users/userB)` -> `PERMISSION_DENIED`.
2. **Directory Scrape**: User A attempts `list(/users)` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Create**: User A attempts to create `/users/userA` with `{ uid: "userB", ... }` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: User A attempts to create or update `/users/userA` with extra key `{ isAdmin: true }` -> `PERMISSION_DENIED`.
5. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to write `/users/userA` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: User A attempts to create `/users/userA` with a backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
7. **Immutable Field Mutation**: User A attempts to update `createdAt` or `uid` on `/users/userA` -> `PERMISSION_DENIED`.
8. **Invalid Universe Enum**: User A attempts to set `selectedUniverse: "hacked-theme"` -> `PERMISSION_DENIED`.
9. **Array Overflow Attack**: User A attempts to set `interests` with 25 elements (> 12 max) -> `PERMISSION_DENIED`.
10. **Path ID Poisoning**: User A attempts to create `/users/userA/goals/bad$id!with/junk` or >128-char ID -> `PERMISSION_DENIED`.
11. **Orphaned Subcollection Write**: User A attempts to create `/users/userA/goals/g1` when parent `/users/userA` does not exist -> `PERMISSION_DENIED`.
12. **Terminal State Violation**: User A attempts to update a goal whose existing `status` is `'archived'` -> `PERMISSION_DENIED`.
