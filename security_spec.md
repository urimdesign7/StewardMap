# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every document under `/users/{userId}` and its subcollections belongs exclusively to `request.auth.uid == userId`. No user can read, list, create, update, or delete another user's profile, ledger entries, budgets, debts, covenants, or verse memos.
2. **Master Gate Parent Sync**: Every subcollection document under `/users/{userId}/...` requires the parent `/users/{userId}` document to exist on single-document operations (`get`, `create`, `update`, `delete`).
3. **Verified Identity for Writes**: All write operations require `request.auth != null && request.auth.token.email_verified == true`.
4. **Temporal & Immutability Integrity**: `createdAt` MUST equal `request.time` on `create` and MUST remain immutable (`incoming().createdAt == existing().createdAt`) on `update`. `updatedAt` MUST equal `request.time` on `create` and `update`. `uid` / `ownerId` MUST equal `request.auth.uid` and remain immutable.
5. **Strict Key & Volumetric Bounds**: All documents enforce `keys().hasAll(...) && keys().hasOnly(...)` on `create`, `affectedKeys().hasOnly(...)` on `update`, explicit `.size()` caps on every string/list/map, and `isValidId()` regex guards (`^[a-zA-Z0-9_\-]+$`, max 128 chars) on path document IDs.
6. **Zero Client-Delegated List Security**: Every `allow list` rule explicitly evaluates `resource.data.ownerId == request.auth.uid` without `get()` or `exists()` lookups.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Cross-Tenant Read (PII Leak)**: User B attempts `get` on `/users/userA`.
2. **Cross-Tenant List Scraping**: User B attempts `list` on `/users/userA/entries`.
3. **Identity Spoofing on Create**: User A attempts to create `/users/userA/entries/e1` with `ownerId: "userB"`.
4. **Shadow Field Injection (Ghost Field)**: User A attempts to create `/users/userA` with extra field `isAdmin: true`.
5. **Unverified Email Spoofing**: Authenticated user with `email_verified: false` attempts to write `/users/userA/debts/d1`.
6. **Orphan Subcollection Write**: User A attempts to create `/users/userA/entries/e1` when parent `/users/userA` does not exist.
7. **ID Poisoning Attack**: User A attempts to write `/users/userA/entries/<200-char-or-invalid-chars-id>`.
8. **Immutable Field Tampering (`createdAt`)**: User A attempts to update `/users/userA/entries/e1` changing `createdAt`.
9. **Client Timestamp Forgery**: User A attempts to create `/users/userA/debts/d1` with a backdated `createdAt` instead of `request.time`.
10. **Value Poisoning on Allowed Update Key**: User A attempts to update `/users/userA/entries/e1` setting `amount: -5000` or `description: "<500-char-string>"`.
11. **Unbounded Array Exhaustion**: User A attempts to update `/users/userA/covenants/ownership` with `assets` array of 60 items (limit 50).
12. **Invalid Enum Injection**: User A attempts to create `/users/userA/accounts/a1` with `group: "crypto_hacking"`.
