# Clearflow Water Management — Security Specification

## 1. Relationship Map & Source of Truth
- **Users (`/users/{userId}`)**: Private operator profile. Strictly owner-read (`get`) and owner-write (`create`, `update`). List queries disabled (`allow list: if false`) to prevent PII leakage.
- **Zones (`/zones/{zoneId}`)**: Master source of truth for hydraulic infrastructure (`treatment`, `reservoir`, `pump_station`, `distribution`). Strictly owned by `ownerId == request.auth.uid`.
- **Readings (`/readings/{readingId}`)**: Append-only telemetry and manual meter records referencing a parent `zoneId` owned by `request.auth.uid`. Verified on create via `existsAfter` + `getAfter`.
- **Alerts (`/alerts/{alertId}`)**: Operational alerts referencing a parent `zoneId` owned by `request.auth.uid`. Terminal state lock: once `status == 'resolved'`, no further updates are allowed.
- **Maintenance (`/maintenance/{taskId}`)**: Work orders referencing a parent `zoneId` owned by `request.auth.uid`. Terminal state lock: once `status == 'completed'` or `'cancelled'`, no further updates are allowed.

## 2. Data Invariants
1. Every document in `zones`, `readings`, `alerts`, and `maintenance` MUST carry `ownerId == request.auth.uid` on create and keep `ownerId` immutable on update.
2. Every write requires `request.auth != null && request.auth.token.email_verified == true`.
3. Every `allow list` rule evaluates `resource.data.ownerId == request.auth.uid` directly (no client delegation).
4. Every string field enforces an explicit `.size()` upper bound matching `firebase-blueprint.json`.
5. Every `create` verifies `createdAt == request.time`; every `update` verifies `createdAt == existing().createdAt` and `updatedAt == request.time`.
6. Every document ID path variable on `get`, `create`, `update`, `delete` matches `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
7. Creating a `reading`, `alert`, or `maintenance` document requires the referenced `zoneId` to exist (post-batch via `existsAfter`) and be owned by `request.auth.uid`.
8. Shadow fields are blocked via `data.keys().hasAll(...) && data.keys().hasOnly(...)` in `isValid[Entity]`, and update actions enforce `incoming().diff(existing()).affectedKeys().hasOnly(...)`.

## 3. Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unverified email spoof**: Authenticated user with `email_verified: false` attempts `create /zones/z1`.
2. **Cross-tenant owner spoofing**: User A creates `/zones/z1` with `ownerId: "userB"`.
3. **Orphaned reading**: User A creates `/readings/r1` referencing `zoneId: "nonexistent-zone"`.
4. **Cross-tenant parent attachment**: User A creates `/alerts/a1` referencing User B's `zoneId`.
5. **Shadow field injection**: User A updates `/zones/z1` adding `{ isAdmin: true }`.
6. **ID poisoning**: User A creates `/zones/` with a 1,500-char ID or spaces/slashes.
7. **Timestamp forgery**: User A creates `/zones/z1` with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
8. **Value poisoning on valve update**: User A updates `/zones/z1` setting `valveOpenPct: 999` or `"open"`.
9. **Terminal alert reopen**: User A updates `/alerts/a1` where `existing.status == 'resolved'` to `status: 'open'`.
10. **Terminal maintenance edit**: User A updates `/maintenance/m1` where `existing.status == 'completed'` to change `title`.
11. **PII blanket list**: User A runs `list` query on `/users`.
12. **Unscoped collection list**: User A runs `list` on `/zones` without `where('ownerId', '==', uid)`.
