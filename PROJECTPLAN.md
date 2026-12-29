# Project Plan — MCL Portal

## Goals

Ship a single Angular 21 + Bootstrap 5 + Firebase portal for **MCL Department of Florida** members and staff that:

1. Replaces the ChatGPT VAVS sample with multi-user, role-scoped hours tracking + audit + CSV/print.
2. Replaces the Ad Studio sample with configurable sizes, books per event, and an approval workflow.

**RibbonRackBuilder** remains a **separate** site/repo. Portal may link to it externally only. See “Future / optional” at the end of this file.

## Non-goals (this project)

- Integrating, porting, or Bootstrap-converting RibbonRackBuilder.
- Ship’s Store shopping list or order API.
- Sharing Firebase project / `ribbon-profiles` with the ribbon site.
- National multi-department tenancy beyond DoF data seeding (later).
- Payment processing for ads (open policy; out of MVP).
- Company advertiser self-serve accounts (post-MVP; design hooks only).

## Repo & Firebase (decided)

- **GitHub:** public `bhartman21/mcl-portal`
- **Firebase:** **new** project recommended, id **`mcl-portal`** → default Hosting `https://mcl-portal.web.app` (exact project id may differ if taken). Do **not** reuse `mcl-rack-builder`.
- **Hosting:** Firebase Hosting default URL for launch.

---

## Phase overview

| Phase | Name | Outcome |
|-------|------|---------|
| **0** | Portal shell | Angular app, Bootstrap, Auth, roles, detachments, VAVS/Ad stub routes; external RibbonRack link optional |
| **1** | MVP Ad Book | Draft ads, sizes config, submit/approve/reject, books per event, Storage images |
| **2** | MVP VAVS | Members log hours; reps edit scoped data with audit; CSV/print/instructions |
| **3** | Polish & DoF rollout | Hardening, docs, training, decommission ChatGPT sample URLs |
| **4+** | Later enhancements | National, payments, company accounts, dashboards, etc. |

**Dependency order:** 0 → 1 (Ad Book) → 2 (VAVS) → 3 → 4+. Prefer finishing **both MVPs** before polish.

> **Order change (Nov 13, 2026, decided by Billy):** Ad Book Studio is now Phase 1 and VAVS is Phase 2, matching the first build commit, which built Ad Book screens first. Build agents should finish the Ad Book MVP, then move to VAVS.

---

> **Status note (Nov 14, 2026):** an initial build landed on `main` on Nov 13 without a PR. Checkboxes below are ticked only after T.E.D. verifies the acceptance criteria; until then, built-but-unverified work stays unchecked.

## Phase 0 — Portal shell + auth + roles + detachment directory

### Milestone

Runnable app on Firebase Hosting (or local `ng serve`) with login, role claims/docs, nav to stub feature pages, seeded Florida detachments.

### Tasks

- [ ] Angular 21 standalone app; Bootstrap 5 + `@angular/fire`.
- [ ] Create / wire **new** Firebase project (preferred id `mcl-portal`: Auth, Firestore, Storage, Hosting); config via environment/secret, not committed.
- [ ] Shared layout: header, footer, nav (VAVS, Ad Book); optional external “Ribbon Rack” link to https://bhartman21.github.io/RibbonRackBuilder/
- [ ] STYLE_GUIDE tokens mapped to Bootstrap SCSS variables.
- [ ] Auth: Firebase built-in **email sign-in link** (passwordless; **decided** Nov 14, 2026; needs Blaze for more than 5 sign-in emails/day, see ARCHITECTURE.md "Pricing plan and cost cap"). No Cloud Functions or paid email service. Google sign-in may be added later.
- [ ] User profile document + role assignment model (see `ROLES_AND_PERMISSIONS.md`), including registration-mode lock-down switch.
- [ ] `siteAdmin` role and admin grant rules (siteAdmin grants any level; nationalAdmin grants national/department; departmentAdmin grants department only), enforced in rules with emulator tests; one-time first-admin bootstrap makes Billy siteAdmin (decided Nov 14, 2026).
- [ ] Detachment directory publicly readable (active entries only), including signed out.
- [x] Seed `detachments` from R.U.D.Y.'s directory (`docs/research/MCL_Department_of_Florida_Detachments.csv`, 51 active detachments, Nov 15, 2026): #54 = **Morris F Dixon Jr.** (Clearwater); S/Sgt Ted Archambault = **#819** (Crystal River). Fix the current seed: DeLong is #1267 (not #55); #58 is Indian River and Smedley is #64; #567 is Holiday; #755 is Tamarac and Gator is #990; #1055 Lou Ehlers is not in Florida. Mark the 3 single-source rows (#549, #1072, #1476) `needsVerification: true`. Merged in PR #35 (Nov 16, 2026). **Decided Dec 9, 2026:** remove #1055 Lou Ehlers from the Florida starter list, so the list is the 51 directory detachments (OPEN_QUESTIONS #21). Done in PR #51 (merged Dec 29, 2026, `370c0ee`): the app seed is the 51 directory detachments, with no #1055. A project that was already seeded keeps its old `detachments/dof-1055` document, because seeding only adds missing ids; if it is there, deactivate it in Admin > Detachments.
- [ ] Admin UI: users, roles, detachments (create, edit, deactivate), registration mode.
- [ ] Email-link sign-in completes on a different device: prompt for the email with a visible input.
- [ ] Hide the "Continue with Google" button until Google sign-in is approved (email link only at launch).
- [ ] In-app labels follow the current phase order (Ad Book = Phase 1, VAVS = Phase 2).
- [x] Cleaner header per STYLE_GUIDE.md "App header layout" (Nov 15, 2026): three zones, account avatar menu with theme picker, Ribbon Rack to footer, demo-mode strip, no overflow at 1200–1440px. Merged in PRs #28 and #31 (Nov 16, 2026).
- [x] Cost cap (decided Nov 15, 2026): Blaze plan, $20/month budget (raised from $10 on Nov 16, 2026) with alerts at $4/$10/$16/$20, and the `budget-guard` Cloud Function that detaches billing at $20. Include a dry-run test and owner steps in the Firebase setup guide. Function merged in PR #34 (Nov 16, 2026); $20 wording merged in PR #40 (Nov 25, 2026). Owner setup steps are in PR #30, which is still open.
- [ ] Deploy pipeline (GitHub Actions → Firebase Hosting).
- [ ] App README with run/deploy steps.

### Acceptance criteria

1. Unauthenticated user sees landing + sign-in; cannot write VAVS/Ad collections.
2. New sign-in is auto-granted `member` while `settings/registration.mode == 'open'`; with `mode == 'approval'` the user sees pending and cannot write.
3. Department admin can assign `detachmentVavsRep` scoped to a detachment id.
4. Detachment directory lists DoF entries; UI marks `needsVerification` for admins.
5. Routes `/vavs` and `/ad-book` exist as stubs with auth guards (no `/ribbons` in-app route).
6. Theme matches STYLE_GUIDE (navy/scarlet/gold).
7. Hosting serves from the new Firebase project’s default URL.

### Exit risks

- Hard-coding admin to one email does **not** scale; Phase 0 must use role docs/custom claims.
- Creating Firebase project id `mcl-portal` may fail if taken — pick nearest available and record in env docs.

---

## Phase 1 — MVP Ad Book

**Spec:** `features/AD_BOOK.md`

### Tasks

- [ ] Configurable ad sizes (seed: full, half, quarter, business card) with dimensions.
- [ ] Ad draft editor (photo/layout inspired by sample; Storage for images — not only base64 in Firestore).
- [ ] Workflow: `draft` → `submitted` → `approved` | `rejected` (with notes).
- [ ] `adBooks` per event/convention with status and page assembly.
- [ ] Approver queue for staff roles. Approvers cannot review their own ads; admins may self-approve only with a required reason (audited, other admins notified). Admins can undo an approval or rejection with a reason (back to submitted, no submission used). Decided Nov 14, 2026.
- [ ] Print / Save PDF via browser print for book preview (MVP).
- [ ] Signed-in users can create drafts (**decided** Nov 14, 2026; company accounts later).
- [x] **Ad data on Firestore + Storage** (added Nov 14, 2026; done in PR #42, merged Nov 28, 2026, fd84367): the first build saves ads only in browser localStorage, so approvers on other computers can't see them. All ad, book, and size data must live in Firestore, with images in Storage. Remove localStorage as the source of truth.
- [ ] **Submission limit and lock** (decided Nov 14, 2026): `submissionCount`/`maxSubmissions` (3), lock after the 3rd rejection, enforced in the UI and Firestore rules.
- [ ] **Admin lock reset + audit**: department or national admins reset a locked ad (count to 0, back to draft); each reset is written to `audits`.
- [ ] Withdraw (submitted back to draft) and draft-only delete, enforced in rules.
- [ ] Confirmation dialogs for destructive or final actions (delete, approve, reject, suspend user).
- [ ] Event book form includes event date (per FR-A-4).
- [x] Admins can place/move/remove their own approved ad in a book; each action audited (OQ #23, decided Dec 9, 2026). Done in PR #51 (merged Dec 29, 2026, `370c0ee`, with the review fixes for #52 and #53). Placing or removing an admin's own approved ad writes `placeOwnAd` or `removeOwnAd`. An admin who owns any ad in a book writes a `moveAd` audit for every reorder of that book, even when the ad they move belongs to someone else; an admin who owns no ad in the book reorders it without an audit.

### Acceptance criteria

1. Member creates full/half/quarter/business-card ad; image in Storage; metadata in Firestore.
2. Submit moves status; editor cannot change approved content without resubmit. An ad can be submitted at most 3 times; the 4th submit is blocked in UI and security rules. Delete only while draft; withdraw returns a submitted ad to draft.
3. Approver can approve/reject with notes; reject returns to editable state.
4. Approved ads can be added to an event book; print preview shows Letter pages.
5. Payment fields absent or marked “not collected” — no checkout.

### Dependencies

Phase 0 auth/roles; Storage rules.

### Pushback

Approval without payment means unpaid ads can be approved — process must be offline (cash/check). Document that risk; do not fake a payment system in MVP.

---

## Phase 2 — MVP VAVS

**Spec:** `features/VAVS.md`

### Tasks

- [ ] Port Activity + In-kind field sets, categories, reporting instructions from sample.
- [ ] Member CRUD on own entries for selected period + detachment.
- [ ] Detachment VAVS rep: R/W entries for their detachment(s); department rep: whole department.
- [ ] Audit log on every create/update/delete by a rep (and optionally all writes).
- [ ] Live totals matching sample semantics (tolls, hours, cash, in-kind VA/non-VA, miles).
- [ ] CSV export + print report (period/week/month/custom).
- [ ] Half-year reporting periods + year.
- [ ] Optional: import JSON backup from sample for migration testing.

### Acceptance criteria

1. Member A cannot edit Member B’s entries; detachment rep for A’s detachment can.
2. Department rep can export CSV for all DoF detachments for a period.
3. Totals match sample formulas for a golden fixture dataset.
4. Every rep edit creates an audit document with who/when/before/after (or field diffs).
5. Print and CSV include org, detachment, period, both worksheets.
6. Archambault entry stays separate from #54 Morris F Dixon Jr.

### Dependencies

Phase 0 roles + detachments.

---

## Phase 3 — DoF rollout polish

- [ ] Training one-pager for VAVS reps and ad approvers.
- [x] Confirm Archambault detachment number (#819, Crystal River, per R.U.D.Y. Nov 15, 2026).
- [ ] Monitoring: Auth error rates, Storage quotas.
- [ ] Point ChatGPT sample links to the portal (or retire them).
- [ ] Backup/export runbooks for VAVS periods.

### Acceptance criteria

Department staff complete one real reporting period export and one ad book print for a convention without engineering help.

---

## Phase 4+ — Later enhancements (backlog)

- National multi-department tenancy
- Company advertiser accounts + public draft entry
- Payments for ads
- Dashboards (hours by detachment, ad fill rate)
- Server-side PDF generation
- Offline PWA for VAVS
- **Guarded AI Image / Asset Assistant (reusable)**: Reusable Angular component + Firebase Cloud Function proxy (e.g. Gemini free tier / provider-agnostic) accepting 1–2 reference photos and structured, topic-locked prompts with per-user rate limits. Initially for Ad Book Studio artwork, designed cleanly so other portal features can reuse it later.

---

## Cross-cutting milestones

| Milestone | Definition of done |
|-----------|-------------------|
| M0 Shell live | Phase 0 AC met on Firebase Hosting default URL |
| M1 Ad MVP | Phase 1 AC met; one event book created |
| M2 VAVS MVP | Phase 2 AC met; DoF pilot detachment using it |
| M3 Production DoF | Phase 3 AC met |

## Risks (pushback)

| Risk | Severity | Mitigation |
|------|----------|------------|
| Firebase project id `mcl-portal` unavailable | Low | Use alternate id; keep Hosting default URL; document in README |
| Ad approval without payment | Med | Offline process; status ≠ paid |
| ChatGPT samples set UX expectations that conflict with Bootstrap | Low | Spec fields over pixels |
| Department-wide VAVS edit power is sensitive | High | Audit trail mandatory; optional soft-delete |
| Accidental coupling to RibbonRack Firebase | High | Dedicated `mcl-portal` project; no `ribbon-profiles` in this app |

## Suggested timeline (inferred — not owner-committed)

| Phase | Effort (rough) |
|-------|----------------|
| 0 | 1–2 weeks |
| 1 (Ad Book) | 2–4 weeks |
| 2 (VAVS) | 2–3 weeks |
| 3 | 1 week |

Adjust for volunteer availability; do not treat as a contract.

---

## Future / optional: RibbonRackBuilder

**Out of scope for `mcl-portal`.** If pursued later, do the work **in the RibbonRackBuilder repo** (https://github.com/bhartman21/RibbonRackBuilder), not by folding it into this portal unless Billy revisits the decision.

Possible future work *there* (see deferred `features/RIBBON_RACK.md`):

- Ship’s Store **shopping list** (printable / emailable; no external order API — Ship’s Store does not accept orders from other sites).
- Optional Bootstrap conversion of chrome **preserving** rack/ribbon CSS (legacy stylesheet + git tag for revert).
- PIN / Firestore security hardening (backlog).
- Optional later “portal deep-link” or shared SSO — only if both products intentionally share Auth; default remains isolated Firebase projects.

Portal may keep a simple external nav link to https://bhartman21.github.io/RibbonRackBuilder/ indefinitely.
