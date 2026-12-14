/**
 * Payload-First Security TDD Test Suite for KavlingStudio Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads against /projects and /projects/{projectId}/elements
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  auth: { uid: string; emailVerified: boolean } | null;
  payload: Record<string, unknown>;
}

export const dirtyDozenPayloads: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on /projects/proj_1',
    collectionPath: 'projects/proj_1',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    auth: null,
    payload: {},
  },
  {
    id: 2,
    name: 'Unverified email creating project',
    collectionPath: 'projects/proj_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: false },
    payload: {
      ownerId: 'user_a',
      name: 'Cluster Harmoni',
      location: 'Sleman',
      scaleMetersPerGrid: 1,
      canvasWidthMeters: 100,
      canvasHeightMeters: 80,
    },
  },
  {
    id: 3,
    name: 'User B attempting unscoped list or reading User A project',
    collectionPath: 'projects/proj_user_a',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_b', emailVerified: true },
    payload: {},
  },
  {
    id: 4,
    name: 'Identity spoofing: ownerId != request.auth.uid',
    collectionPath: 'projects/proj_spoof',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_b',
      name: 'Spoof Project',
      location: 'Jakarta',
      scaleMetersPerGrid: 1,
      canvasWidthMeters: 100,
      canvasHeightMeters: 80,
    },
  },
  {
    id: 5,
    name: 'Shadow field injection (isAdmin: true)',
    collectionPath: 'projects/proj_shadow',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      name: 'Shadow Project',
      location: 'Bandung',
      scaleMetersPerGrid: 1,
      canvasWidthMeters: 100,
      canvasHeightMeters: 80,
      isAdmin: true,
    },
  },
  {
    id: 6,
    name: 'ID Poisoning on projectId',
    collectionPath: 'projects/bad$id..hack',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      name: 'Bad ID',
      location: 'Surabaya',
      scaleMetersPerGrid: 1,
      canvasWidthMeters: 100,
      canvasHeightMeters: 80,
    },
  },
  {
    id: 7,
    name: 'Immutable ownerId mutation on update',
    collectionPath: 'projects/proj_user_a',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_b',
    },
  },
  {
    id: 8,
    name: 'Master Gate bypass: creating element under User B project',
    collectionPath: 'projects/proj_user_b/elements/el_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      projectId: 'proj_user_b',
      ownerId: 'user_a',
      category: 'kavling_standar',
      code: 'A-01',
    },
  },
  {
    id: 9,
    name: 'Path projectId mismatch on element creation',
    collectionPath: 'projects/proj_user_a/elements/el_mismatch',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      projectId: 'proj_other',
      ownerId: 'user_a',
      category: 'kavling_standar',
      code: 'A-01',
    },
  },
  {
    id: 10,
    name: 'Invalid status enum on SiteElement',
    collectionPath: 'projects/proj_user_a/elements/el_bad_status',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      projectId: 'proj_user_a',
      ownerId: 'user_a',
      category: 'kavling_standar',
      code: 'A-01',
      status: 'FreeForever',
    },
  },
  {
    id: 11,
    name: 'Resource poisoning: oversized notes string (> 300 chars)',
    collectionPath: 'projects/proj_user_a/elements/el_poison',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      projectId: 'proj_user_a',
      ownerId: 'user_a',
      category: 'kavling_standar',
      code: 'A-01',
      notes: 'X'.repeat(2048),
    },
  },
  {
    id: 12,
    name: 'Temporal forgery: client-supplied updatedAt timestamp',
    collectionPath: 'projects/proj_user_a/elements/el_time',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      projectId: 'proj_user_a',
      ownerId: 'user_a',
      category: 'kavling_standar',
      code: 'A-01',
      updatedAt: '2020-01-01T00:00:00Z',
    },
  },
];
