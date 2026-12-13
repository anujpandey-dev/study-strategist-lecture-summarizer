# Study Strategist Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict PII Isolation**: A `UserProfile` at `/users/{userId}` can only be read, created, or updated by `request.auth.uid == userId` with a verified email (`request.auth.token.email_verified == true`). No blanket `list` access exists on `/users`.
2. **Owner-Scoped Study Guides**: A `StudyGuideDoc` at `/users/{userId}/studyGuides/{guideId}` requires an existing parent `/users/{userId}` document, `ownerId == request.auth.uid`, `id == guideId`, and strict server timestamps (`request.time`).
3. **Owner-Scoped Margin Notes**: A `MarginNote` at `/users/{userId}/studyGuides/{guideId}/marginNotes/{noteId}` cannot exist without an existing parent study guide owned by `request.auth.uid`.
4. **Mastery Integrity**: `perfectSetsCompleted` must be an integer `0..1000`, `masteredBadgeUnlocked` must be consistent (`masteredBadgeUnlocked == (perfectSetsCompleted >= 3)`), and immutable fields (`id`, `ownerId`, `createdAt`) can never change after creation.
5. **Anti-Update-Gap & Anti-Shadow-Fields**: Every create enforces `hasAll` + `hasOnly`; every update executes inside a named action branch using `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/alice/studyGuides/guide-1` with `auth = null`.
2. **Cross-User PII Snooping**: `GET /users/alice` authenticated as `bob` (`email_verified: true`).
3. **Unverified Email Write**: `CREATE /users/alice` with `auth.uid = 'alice'` and `email_verified: false`.
4. **Identity Spoofing on Create**: `CREATE /users/alice/studyGuides/g1` with `ownerId: 'bob'`.
5. **Shadow Field Injection on Profile**: `CREATE /users/alice` including extra ghost field `isAdmin: true`.
6. **Shadow Field Injection on Study Guide Update**: `UPDATE /users/alice/studyGuides/g1` adding `role: 'superadmin'`.
7. **ID Poisoning Attack**: `CREATE /users/alice/studyGuides/<200-char-junk-$%-id>` violating `isValidId`.
8. **Orphaned Margin Note**: `CREATE /users/alice/studyGuides/nonexistent-guide/marginNotes/n1`.
9. **Client Timestamp Forgery**: `CREATE /users/alice/studyGuides/g1` with `createdAt: Timestamp(2020-01-01)` != `request.time`.
10. **Immutable Field Tampering**: `UPDATE /users/alice/studyGuides/g1` modifying `createdAt` or `ownerId`.
11. **Array Flood / Denial of Wallet**: `CREATE /users/alice/studyGuides/g1` with 60 topics (`> 50`) or 50 flashcards (`> 40`).
12. **Mastery Badge Forgery**: `UPDATE /users/alice/studyGuides/g1` setting `perfectSetsCompleted: 1` with `masteredBadgeUnlocked: true`.
