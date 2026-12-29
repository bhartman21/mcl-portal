# Notifications and audit log

For: Department Admins, National Admins, and Site Administrators.

> **Please note:** once the portal is connected to Firebase, notifications and the Ad Book audit log are saved in the Department's shared database, so admins see the same records from any computer. Until the portal is connected to Firebase, it runs in **Local Demo Mode**, and a strip above the header says **Local Demo Mode: data stays in this browser**. In that testing mode only, Ad Book data stays in the web browser on the computer you used.

## Open the page

Use either:

- The bell icon at the top right of the page. A red number shows how many notifications are new. On a phone or narrow screen, press the menu button (☰); it is listed as **Notifications**.
- **Admin → Activity**.

The **Notifications & Audit Log** page opens.

## Notifications

When an admin approves their own ad, every **other** admin gets a notification. It says who approved which ad, and their reason.

- New notifications are in bold.
- Press **Mark read** on one notification, or **Mark all read** for all of them.
- If there are none, you will see "No notifications."

## Ad Book Audit Log

This table lists Ad Book actions that must be recorded. Each row shows **When**, **Who**, **Action**, **Ad**, **Status** (before → after), and **Reason**.

The actions are:

| Action shown | What happened |
|--------------|---------------|
| **Self-approved own ad** | An admin approved their own ad, with a reason. |
| **Undid review** | An admin undid an approval or rejection, with a reason. |
| **Reset submission lock** | An admin reset a locked ad. The reason is optional. |
| **Placed own ad in a book** | An admin placed their own approved ad in a program book. |
| **Removed own ad from a book** | An admin took their own ad out of a program book. |
| **Moved an ad in a book (owns an ad there)** | An admin who has their own ad in a book changed the order of ads in that book. |

For the three book actions, the **Status** column shows the book, for example "Book: 2026 Fall Conference Program". For a move, it also shows the positions, for example "Book: 2026 Fall Conference Program, position 3 to 2".

**Moves may be missing from this table.** Once the portal is connected to Firebase, the page loads only the records kept for ads. A move is kept for the book, so it is saved but may not show in the table. In **Local Demo Mode**, moves do show. Placements and removals of an admin's own ad show either way. This is being checked.

If nothing has been recorded yet, you will see "No audited actions yet."

The log can't be edited or deleted.

## Not shown here

- Role changes are also recorded (who changed whose roles, and before and after) once the portal is live. They are not shown on this page. *(From the code: role-change records are kept in the database, but no screen lists them yet.)*
- Ordinary approvals and rejections by someone other than the ad's owner are not in this log.
