# Security Specification — Roop Polymers Call Log System

## Data Invariants
1. A `callLog` document ID MUST equal its `ticketNumber` matching `^CL[0-9]{5,8}$`, with `ticketSeq >= 30000`.
2. Creating a `callLog` requires atomically advancing `/counters/tickets.nextNumber` to `ticketSeq + 1` in the same Firestore transaction (`getAfter`).
3. A regular employee (`user`) can ONLY create tickets for their own `userId == request.auth.uid` with initial `status == 'Pending'`, and can ONLY `get` or `list` their own tickets (`resource.data.userId == request.auth.uid`).
4. A Sub-Admin (`sub_admin`) can `get`/`list` all call logs and employee profiles ONLY when their Admin-controlled `/roles/{uid}` document has `role == 'sub_admin'` AND `canViewAllLogs == true`. They can ONLY update `status`, `resolutionNote`, `resolvedByUid`, `resolvedByName`, `resolvedAt`, and `updatedAt` on call logs.
5. An Admin (`admin`, or verified bootstrap admin `harshksltc1221@gmail.com`) has full CRUD access across tickets, users, roles, sub-admin invites, departments, locations, issue types, and support settings.
6. Users CANNOT self-assign roles (`admin` or `sub_admin`), cannot read other users' `/users/{uid}` profiles or `/roles/{uid}` docs, and cannot modify immutable fields (`userId`, `ticketNumber`, `ticketSeq`, `createdAt`).
7. All writes require verified emails (`request.auth.token.email_verified == true`), server timestamps (`request.time`), strict key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly` on update), and explicit string length limits.

## Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Ticket Create**: Regular user attempts `create /callLogs/CL30005` with `userId: "other-user-uid"` -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: Regular user attempts `create /roles/{ownUid}` with `{ role: "admin", canViewAllLogs: true }` -> `PERMISSION_DENIED`.
3. **Privilege Escalation via Profile Shadow Field**: Regular user attempts `update /users/{ownUid}` adding `{ role: "admin" }` -> `PERMISSION_DENIED`.
4. **Blanket Ticket Scrape by Regular User**: Regular user runs unfiltered `list /callLogs` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
5. **PII Leak on Another User's Profile**: Regular user attempts `get /users/other-uid` -> `PERMISSION_DENIED`.
6. **Email Spoof Attack**: Unverified account with `email: "harshksltc1221@gmail.com"` and `email_verified: false` attempts `delete /callLogs/CL30000` -> `PERMISSION_DENIED`.
7. **Skipped Atomic Counter**: User attempts `create /callLogs/CL39999` without incrementing `/counters/tickets` in the same transaction -> `PERMISSION_DENIED`.
8. **Sub-Admin Scope Violation (Delete)**: Sub-Admin attempts `delete /callLogs/CL30000` -> `PERMISSION_DENIED`.
9. **Sub-Admin Scope Violation (Tampering Comment)**: Sub-Admin attempts `update /callLogs/CL30000` modifying `comment` or `department` -> `PERMISSION_DENIED`.
10. **Sub-Admin Revoked Access**: Sub-Admin whose `canViewAllLogs` was set to `false` by Admin runs `list /callLogs` -> `PERMISSION_DENIED`.
11. **ID Poisoning Attack**: Attacker attempts `create /callLogs/<1500-char-id>` -> `PERMISSION_DENIED`.
12. **Client-Forged Timestamp / Oversized Comment**: Attacker sends `createdAt: 2020-01-01` or `comment: "x".repeat(5000)` -> `PERMISSION_DENIED`.
