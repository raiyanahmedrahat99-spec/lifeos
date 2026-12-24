# OTHOII Life — Security Specification

## 1. Data Invariants
1. A user profile at `/users/{userId}` can only be read by its owner (`request.auth.uid == userId`) or a verified administrator (`isAdmin()`).
2. A Personal User can never self-assign `role: 'admin'`; creating a profile with `role: 'admin'` requires `isAdmin()`.
3. Activity records at `/users/{userId}/activities/{activityId}` strictly belong to `userId` (`data.userId == userId`), require verified ownership for writes, and are strictly read-only for administrators.
4. Custom categories at `/users/{userId}/categories/{categoryId}` belong to `userId`, bound `subcategories` to `<= 25` strings, and are read-only for administrators.
5. Daily reflections at `/users/{userId}/reflections/{dateId}` belong to `userId`, enforce `dateId == reflectionDate` (`YYYY-MM-DD`), and are private to the owner (and read-only to authorized admin).
6. All `createdAt` and `updatedAt` fields must equal `request.time`; `createdAt` and `userId` are immutable on updates.
7. `/adminSettings/{settingId}` is accessible only to verified administrators.
8. `/admins/{adminUid}` is read-only from clients (only the user or admin can check existence); client writes are always denied.
9. All document IDs are hardened against poisoning via `^[a-zA-Z0-9_\-]+$` and `<= 128` characters.
10. Every `allow list` rule enforces explicit `resource.data.userId` or owner/admin conditions; never blanket `isSignedIn()`.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Unauthenticated read**: `GET /users/u1/activities/a1` with `auth = null` -> DENIED.
2. **Role self-escalation**: `CREATE /users/u1` with `{ role: "admin", ... }` by non-admin -> DENIED.
3. **Admin email spoof**: `GET /users/u2/activities/a1` with `{ email: "khjjvhasnhsbbs@gmail.com", email_verified: false }` -> DENIED.
4. **Shadow field on activity**: `CREATE /users/u1/activities/a1` with extra field `{ isVerified: true }` -> DENIED.
5. **Cross-user activity write**: `CREATE /users/u2/activities/a1` signed in as `u1` with `userId: "u2"` -> DENIED.
6. **Admin mutating user record**: `UPDATE /users/u1/activities/a1` signed in as admin (not owner) -> DENIED.
7. **Admin deleting user record**: `DELETE /users/u1/activities/a1` signed in as admin -> DENIED.
8. **ID poisoning**: `CREATE /users/u1/activities/<200-char-invalid-id>` -> DENIED.
9. **Client timestamp forgery**: `CREATE /users/u1/activities/a1` with `createdAt = "2020-01-01T00:00:00Z"` -> DENIED.
10. **Duration bounds overflow**: `CREATE /users/u1/activities/a1` with `durationMinutes: 99999` -> DENIED.
11. **Unbounded array injection**: `CREATE /users/u1/categories/c1` with `subcategories` length `50` -> DENIED.
12. **PII blanket list**: `LIST /users` signed in as Personal User (`role: "user"`) without matching own `uid` -> DENIED.
