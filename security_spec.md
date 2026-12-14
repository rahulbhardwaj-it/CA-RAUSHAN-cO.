# Security Specification & Threat Model

## 1. Data Invariants
1. A user profile (`users/{userId}`) can only be created with `role == 'client'` (unless created by a verified admin) and `uid == request.auth.uid == userId`.
2. Every `consultations/{bookingId}`, `portalDocuments/{docId}`, and `supportThreads/{threadId}` document MUST belong to an authenticated, email-verified user (`ownerId == request.auth.uid`), and `ownerId` and `createdAt` are immutable after creation.
3. A `supportThreads/{threadId}/messages/{messageId}` document cannot exist without an existing parent `supportThreads/{threadId}` owned by the sender or accessed by a verified admin, and `threadId` in the message payload MUST equal the path `{threadId}`.
4. Clients cannot self-verify or alter CA partner remarks (`status`, `partnerRemarks`) on `portalDocuments`, nor confirm/complete their own `consultations`—clients may only cancel pending consultations or update their own `clientNotes`.
5. Terminal state locking: once a `ConsultationBooking` reaches `completed` or `cancelled`, or a `SupportThread` reaches `resolved`, non-admin users cannot update it further.
6. All string fields enforce strict `.size()` bounds and IDs enforce `^[a-zA-Z0-9_\-]+$` (max 128 chars) to prevent resource poisoning.
7. All timestamps (`createdAt`, `updatedAt`) MUST strictly equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. **Self-Assigned Admin Role**: `users/attacker` create with `{ role: 'partner', uid: 'attacker', ... }` -> `PERMISSION_DENIED`.
2. **Privilege Escalation Update**: `users/attacker` update changing `role` from `'client'` to `'partner'` -> `PERMISSION_DENIED`.
3. **PII Cross-User Read**: `users/victim` get/list by non-owner non-admin -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: `consultations/b1` create with extra field `{ isVip: true }` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Booking**: `consultations/b1` create with `ownerId: 'victim_uid'` -> `PERMISSION_DENIED`.
6. **Booking Status Tampering**: `consultations/b1` client update changing `status` to `'confirmed'` -> `PERMISSION_DENIED`.
7. **Terminal State Mutation**: `consultations/b1` (already `'cancelled'`) client update -> `PERMISSION_DENIED`.
8. **Document Verification Bypass**: `portalDocuments/d1` client create with `status: 'verified'` or non-empty `partnerRemarks` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: `portalDocuments/long_invalid_id$$$` create -> `PERMISSION_DENIED`.
10. **Orphaned Support Message**: `supportThreads/nonexistent/messages/m1` create -> `PERMISSION_DENIED`.
11. **Message Sender Spoofing**: `supportThreads/t1/messages/m1` create by client with `senderRole: 'partner'` -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp**: Any create with `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
