/**
 * MY ERA — Firestore Security Rules Specification Tests (Phase 0 TDD)
 *
 * Documents the 12 adversarial ("Dirty Dozen") assertions that firestore.rules
 * must reject with PERMISSION_DENIED. Run with the Firebase Rules Unit Testing
 * emulator suite when validating locally.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  actorUid: string | null;
  emailVerified: boolean;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Cross-tenant profile read',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'get',
    path: '/users/user_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Top-level users collection enumeration',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'UID spoofing inside profile body',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a',
    payload: { uid: 'user_b', displayName: 'Spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field privilege escalation (isAdmin)',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a',
    payload: { isAdmin: true, displayName: 'Escalated' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified email write attempt',
    actorUid: 'user_a',
    emailVerified: false,
    operation: 'create',
    path: '/users/user_a',
    payload: { uid: 'user_a', displayName: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-forged createdAt timestamp',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a',
    payload: { uid: 'user_a', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable createdAt mutation on update',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a',
    payload: { createdAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Invalid universe enum value',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a',
    payload: { selectedUniverse: 'unlisted-universe' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Interests array exceeding max bound (>12)',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a',
    payload: {
      interests: Array.from({ length: 15 }, (_, i) => `interest_${i}`),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Path ID poisoning on goal document',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'create',
    path: '/users/user_a/goals/bad$id!payload',
    payload: { id: 'bad$id!payload', uid: 'user_a', title: 'Poison' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned goal write without parent profile',
    actorUid: 'orphan_user',
    emailVerified: true,
    operation: 'create',
    path: '/users/orphan_user/goals/goal_1',
    payload: { id: 'goal_1', uid: 'orphan_user', title: 'Orphan Goal' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Mutating archived (terminal) goal',
    actorUid: 'user_a',
    emailVerified: true,
    operation: 'update',
    path: '/users/user_a/goals/archived_goal',
    payload: { status: 'active', progress: 10 },
    expected: 'PERMISSION_DENIED',
  },
];
