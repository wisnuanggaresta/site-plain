# Security Specification — KavlingStudio

## 1. Data Invariants
1. A `SiteplanProject` at `/projects/{projectId}` can only be read, listed, created, updated, or deleted by its verified `ownerId` (`request.auth.uid`), with `request.auth.token.email_verified == true`.
2. A `SiteElement` at `/projects/{projectId}/elements/{elementId}` cannot exist without an existing parent project at `/projects/{projectId}` owned by `request.auth.uid`, and `element.projectId` must equal `{projectId}` and `element.ownerId` must equal `request.auth.uid`.
3. Buyer PII (`buyerName`, `buyerPhone`) is stored exclusively inside `/projects/{projectId}/elements/{elementId}` and is never exposed to any user other than the project owner.
4. `createdAt` and `ownerId` on `SiteplanProject`, and `projectId` and `ownerId` on `SiteElement`, are immutable after creation.
5. Every `updatedAt` and `createdAt` timestamp must equal `request.time`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/projects/{projectId}`
2. Authenticated user with `email_verified: false` creating a project
3. User B listing `/projects` without scoping to `ownerId == userB.uid`
4. User A creating a project with `ownerId: "userB"` (Identity Spoofing)
5. User A creating a project with a shadow field `isAdmin: true` (Shadow Update)
6. User A creating a project with `projectId` exceeding 128 chars or containing invalid symbols `../bad` (ID Poisoning)
7. User A updating `ownerId` or `createdAt` on an existing project (Immutable Field Mutation)
8. User A creating a `SiteElement` under User B's `projectId` (Master Gate Bypass)
9. User A creating a `SiteElement` with `projectId` mismatching path `{projectId}`
10. User A creating a `SiteElement` with invalid `status: "FreeForever"` or `category: "invalid"`
11. User A injecting a 2KB string into `code` or `notes` (Resource Poisoning)
12. User A forging `updatedAt` with a client timestamp instead of `request.time` (Temporal Forgery)
