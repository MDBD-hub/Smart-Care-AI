# SmartCare AI – Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Unmatched paths (`/{document=**}`) deny all read and write access.
2. **Verified Identity**: All mutations require `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation**: `/users/{userId}` and `/patientProfiles/{profileId}` contain sensitive personal health & contact data and can only be read by the document owner (`request.auth.uid == userId`) or a verified administrator (`isAdmin()`).
4. **Role Escalation Prevention**: Users creating `/users/{userId}` cannot self-assign `role: "admin"` unless their verified email matches the bootstrapped admin (`rsacanva@gmail.com`) or they are in `/admins/{uid}`.Doctor registrations create `verified: false` profiles until approved by an admin.
5. **Private Medical Records**: `/medicalReports/{reportId}` can only be accessed by the owning patient (`resource.data.patientId == request.auth.uid`) or an administrator.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on write, and `createdAt` is immutable on update.
7. **Terminal State Locking**: Appointments in terminal states (`Completed` or `Cancelled`) cannot be mutated by non-admin users.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Payload 1 (Self-Admin Escalation)**: User creates `/users/u1` with `{ role: "admin" }` from non-admin account -> `PERMISSION_DENIED`.
2. **Payload 2 (Shadow Field Injection)**: User creates `/patientProfiles/u1` with extra `{ isSuperUser: true }` -> `PERMISSION_DENIED` (`hasOnly` check).
3. **Payload 3 (Unverified Email Spoof)**: Request with `email: "rsacanva@gmail.com"` but `email_verified: false` attempts admin action -> `PERMISSION_DENIED`.
4. **Payload 4 (Cross-Patient Medical Report Read)**: User `u2` attempts `get` or `list` on `/medicalReports/rep1` owned by `u1` -> `PERMISSION_DENIED`.
5. **Payload 5 (Doctor Self-Verification)**: Doctor creates `/doctorProfiles/d1` with `{ verified: true }` without admin privilege -> `PERMISSION_DENIED`.
6. **Payload 6 (ID Poisoning Attack)**: Document ID with 200 characters or special characters `$@#` -> `PERMISSION_DENIED` (`isValidId` guard).
7. **Payload 7 (Value Poisoning / Denial of Wallet)**: `reason` field on `/appointments/a1` exceeding 500 characters -> `PERMISSION_DENIED`.
8. **Payload 8 (Terminal Appointment Mutation)**: Patient attempts to update an appointment whose existing `status` is `'Completed'` -> `PERMISSION_DENIED`.
9. **Payload 9 (Immortal Field Tampering)**: Patient attempts to modify `createdAt` or `patientId` during an update -> `PERMISSION_DENIED`.
10. **Payload 10 (Forged Timestamp)**: Client passes a past or future timestamp instead of `request.time` for `createdAt` -> `PERMISSION_DENIED`.
11. **Payload 11 (Blanket PII List Scraping)**: Authenticated user attempts unconstrained `list` on `/users` -> `PERMISSION_DENIED`.
12. **Payload 12 (Audit Log Tampering)**: Non-admin or admin attempts to `update` or `delete` `/adminLogs/{logId}` -> `PERMISSION_DENIED`.
