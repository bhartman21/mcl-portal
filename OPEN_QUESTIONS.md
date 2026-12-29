# Open Questions — MCL Portal

Decisions still needed from Billy / DoF stakeholders. Planning docs mark interim defaults as **inferred** where noted.

## Top priority (block or strongly shape MVP)

1. ~~**Repo visibility & ownership**~~ **Decided (Nov 9, 2026):** public repo `bhartman21/mcl-portal`. Keep secrets out of the repo; inject via CI secrets.

2. ~~**Canonical production URL / hosting**~~ **Decided (Nov 9, 2026):** Firebase Hosting **default URL** for launch. A custom domain may be added later; keep app config domain-agnostic.

3. ~~**Default role on first login**~~ **Decided (Nov 9, 2026):** auto-approve. New sign-ins get `member` immediately. Registration-mode lock-down switch (`open` | `approval`) built in Phase 0.

4. **Ad payment (explicitly out of MVP — still need policy)**  
   How will staff know an approved ad is paid (cash/check/external)? Status field later? Honor system?

5. ~~**Detachment #54 duplicate**~~ **Decided (Nov 9, 2026):** #54 is the **Morris F Dixon Jr. Detachment**. S/Sgt Ted Archambault Detachment keeps a separate seed entry with `needsVerification: true` and **no number** until confirmed. **Update (Nov 15, 2026):** R.U.D.Y. confirmed Archambault is **#819** (Crystal River).

6. **Firebase project id (default, not a blocker)**  
   **Recommended (Nov 9, 2026 docs update):** create a **new** Firebase project with preferred id **`mcl-portal`** (Hosting `https://mcl-portal.web.app`) instead of reusing `mcl-rack-builder`, so RibbonRackBuilder’s data/auth stay isolated and the default URL reads correctly. Exact id may differ if taken — record the actual id in env/CI. Proceed with this default unless Billy objects.

## Product policy

7. ~~May unauthenticated users create ad drafts?~~ **Decided (Nov 14, 2026):** sign-in required. Members sign in with their email address and a sign-in link emailed to them (see question 14).

8. When companies are allowed: same Auth provider, or invite-only accounts?

9. ~~After reject, can the submitter resubmit freely?~~ **Decided (Nov 14, 2026):** an ad may be submitted at most **3 times** in total. After the 3rd rejection it is locked as `rejected`; a department or national **administrator** can reset the submission lock (decided Nov 14, 2026), which clears `locked` and resets `submissionCount` to 0; every reset is written to the audit log with who, when, and an optional reason.

10. ~~Can a member delete an ad after submit?~~ **Decided (Nov 14, 2026):** delete only while `draft`; withdrawing a `submitted` ad returns it to `draft` (does not refund a submission attempt, **inferred**).

11. VAVS: can members export CSV for **only their** entries, or export is rep-only? (Inferred: members print/export own; reps export scope.)

12. VAVS in-kind: keep **undated** (sample) or require dates for period filtering?

13. Should department VAVS reps see **all detachments by default**, or pick one?

## Auth & identity

14. ~~Email-link only vs Google vs both?~~ **Decided (Nov 14, 2026, final):** Firebase's built-in, free **email sign-in link** (passwordless). The emailed one-time-code idea was dropped because it needs Cloud Functions, the Blaze plan, and a paid email service. Google sign-in may be added later. **Update (Nov 15, 2026):** Firebase now limits Spark projects to 5 sign-in link emails a day and requires Blaze for Storage, so the project moves to Blaze with a $10/month automatic shutoff (see ARCHITECTURE.md). **Update (Nov 16, 2026):** the ceiling is now $20/month.

15. Replace any temporary hard-coded admin bootstrap with role docs in Phase 0 (expected yes). **Decided (Nov 14, 2026):** a one-time first-admin bootstrap makes Billy the only `siteAdmin`; he assigns all other admins. Grant rules are in ROLES_AND_PERMISSIONS.md.
16. **Decided (Nov 14, 2026):** the detachment directory stays publicly readable (signed-out visitors included, active entries only).
17. ~~Do revokes follow the grant table?~~ **Decided (Nov 14, 2026):** yes. Removing admin roles follows the same rules as granting them; nobody can revoke a role above their own. Also decided: nobody, admins included, can change their own roles or account status.

## Data & compliance

16. Retention policy for VAVS audit logs and ad images?

17. Staging Firebase project vs build against prod with emulators only?

## Branding

18. Official DoF / MCL logo files and usage rules for header?

19. Portal product name for UI (“MCL DoF Portal”, “Marine Corps League Member Tools”, other)?

## National later

20. When national expands: single Firebase project multi-tenant, or separate projects per department?

21. ~~**#1055 Lou Ehlers**~~ **Decided (Dec 9, 2026): remove it from the Florida starter list.** The National locator lists #1055 as Yakima, WA, and it is not on the Department of Florida district page (R.U.D.Y., Nov 15, 2026). The Florida list is the 51 detachments in R.U.D.Y.'s directory. Done in PR #51 (merged Dec 29, 2026, `370c0ee`): the app seed (`src/app/core/models/detachment.model.ts`) no longer includes #1055 and has the 51 directory detachments. A project that was already seeded keeps its old `detachments/dof-1055` document, because seeding only adds missing ids; if it is there, deactivate it in Admin > Detachments.

---

## Deferred (RibbonRackBuilder repo — not portal blockers)

Moved out of portal open questions (Nov 9, 2026: ribbon stays separate):

- Shopping-list line items / Ship’s Store catalog encoding  
- Shopping-list email vs PDF  
- Tie ribbon `profileId` to Auth `uid`  
- Ribbon PIN / profile PII hardening  
- Bootstrap conversion of ribbon chrome  

See `features/RIBBON_RACK.md` and PROJECTPLAN “Future / optional”.

---

## Resolved (for reference)

| Topic | Decision |
|-------|----------|
| Audience first | DoF members + staff; national later |
| Portal scope | **VAVS + Ad Book only**; RibbonRackBuilder separate |
| Stack | Angular 21 + Bootstrap 5 + Firebase |
| Firebase project | **New** `mcl-portal` recommended (not `mcl-rack-builder`) |
| Hosting | Firebase Hosting default URL |
| Repo | Public `bhartman21/mcl-portal` |
| Priority | Shell → Ad Book MVP (Phase 1) → VAVS MVP (Phase 2) → polish (reordered Nov 13, 2026) |
| Registration | Auto-approve members + lock-down switch |
| #54 | Morris F Dixon Jr.; Archambault is #819 |
| Ad layouts | Expand beyond full/half; configurable sizes |
| Ad approval | Required before book inclusion |
| Payment | Not in MVP |
| VAVS roles | Members log own; det/dept reps monitor & modify; audit trail |

22. ~~**Budget-guard re-link**~~ **Decided (Nov 16, 2026): no override; raise the budget first, then re-link.** Original question: if Billy re-links billing while the month's cost is still over the budget ($20 since Nov 16, 2026), `budget-guard` detaches it again. Add an override switch, or is "raise the budget first, then re-link" enough?

23. ~~**Ad owners placing their own ad in a book**~~ **Decided (Dec 9, 2026): admins may place, move, or remove their own approved ad in a book, and every such action is written to `audits`.** Non-admin owners still cannot place, move, or remove their own ad. "Admins" means `departmentAdmin`, `nationalAdmin`, and `siteAdmin` (`siteAdmin` has every power of `nationalAdmin`, see `ROLES_AND_PERMISSIONS.md`); an `adBookApprover` who is not an admin is still blocked on their own ad. Original question (from T.E.D. bug #43 and B.O.B.'s PR #42): PR #42 blocks every owner, admins included, from placing their own approved ad in a book, as an extension of the no-self-review rule. Keep that, or allow it because only already-approved ads can be placed? Built in PR #51 (merged Dec 29, 2026, `370c0ee`). Placing or removing an admin's own approved ad writes `placeOwnAd` or `removeOwnAd` to `audits` in the same batch. An admin who owns any ad in a book writes a `moveAd` audit for every reorder of that book, even when the ad they move belongs to someone else; an admin who owns no ad in the book reorders it without an audit.

24. **One book per ad?** PR #42 follows ARCHITECTURE's single `bookId`, so an ad can sit in only one book. Should an approved ad be reusable across books (for example, the same ad in two conventions)?

25. **Who can see approved-ad images?** Storage download URLs are bearer links: anyone who has the link can open the image. That ties into B.O.B.'s earlier question about who may see images on approved ads. Is that acceptable, or should images be served only through rules-checked reads?

26. **Orphaned uploads:** images uploaded to Storage but never saved on an ad stay there. Cleaning them up automatically would need a Cloud Function (only `budget-guard` exists today). Accept them for now, clean up by hand, or add a cleanup function?

