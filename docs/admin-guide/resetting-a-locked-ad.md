# Resetting a locked ad

For: Department Admins, National Admins, and Site Administrators. Ad Book Approvers can't reset locks.

> **Please note:** once the portal is connected to Firebase, ads are saved in the Department's shared database, so you can see and reset locked ads from any computer. Until the portal is connected to Firebase, it runs in **Local Demo Mode**, and a strip above the header says **Local Demo Mode: data stays in this browser**. In that testing mode only, Ad Book data stays in the web browser on the computer you used.

## What a locked ad is

Each ad can be submitted up to **3 times**. If an ad is rejected on its 3rd submission, it is **locked**. The member can't edit, submit, or delete it. Only an administrator can unlock it.

## Reset the lock

1. Press **Ad Book** at the top of the page. On a phone or narrow screen, press the menu button (☰) at the top right first.
2. Press **Approval Queue**.
3. Scroll down to **Locked Ads**. This section only shows when there is at least one locked ad.
4. Find the ad. It shows its title, who made it, and **Submission 3 of 3**.
5. If you like, type why in **Reason (optional)**.
6. Press **Reset Lock**.
7. You will see "Lock reset. The ad is back in draft and the member can submit up to 3 more times."

There is no "Are you sure?" question. The reset happens right away.

## What happens next

- The ad goes back to **draft**.
- Its count goes back to **Submission 0 of 3**.
- The member can edit it and submit it up to 3 more times.
- The reset is recorded: who did it, when, and your reason if you gave one. Look for **Reset submission lock** in the [audit log](./notifications-and-audit-log.md).
- The portal does not tell the member. You may want to tell them yourself.

## Another way: undo the rejection

If the last rejection was a mistake, you can use **Undo Review** instead. That puts the ad back in the queue as **submitted** and unlocks it, without starting the count over. See [Approving and rejecting ads](./ad-approvals.md#undo-a-review-administrators-only).
