# Event books and ad sizes

For: Ad Book Approvers, Department Admins, National Admins, and Site Administrators.

> **Please note:** once the portal is connected to Firebase, program books and ad sizes are saved in the Department's shared database, so everyone sees the same books. Until the portal is connected to Firebase, it runs in **Local Demo Mode**, and a strip above the header says **Local Demo Mode: data stays in this browser**. In that testing mode only, Ad Book data stays in the web browser on the computer you used.

## Program books

A program book holds approved ads for one event, such as the Department convention.

**Who sees which books:** members only see books that are **Open**. Approvers and administrators see every book, including **Locked** and **Printed** ones.

### Make a new book

1. Press **Ad Book** at the top of the page. On a phone or narrow screen, press the menu button (☰) at the top right first.
2. Under **Event Program Books**, press **New Event Book**.
3. Type the **Book Title**. Example: "2026 Fall Conference Program".
4. Type the **Event Name**. Example: "DoF Fall Conference".
5. Press **Create Book**.
6. You will see "Event book created."

### Open a book

1. Under **Event Program Books**, find the book.
2. Press **Open Book & Print Preview**.

### Place an approved ad in a book

1. Open the book.
2. Make sure the book is **Open**. (See "Book status" below.)
3. Under **Place Approved Ad**, pick an ad from the list.
4. Press **Add**.
5. The ad appears under **Placed Ads**.

Only approved ads can be placed. If none are waiting, you will see "No unplaced approved ads available. Approve submitted ads in the Approval Queue first."

### Your own ads in a book

**Ad Book Approvers (who are not admins):** you can't place your own approved ad in a book. It is not in the **Place Approved Ad** list, and a note says: "Your own approved ads aren't listed here. A different approver must place them." If your own ad is already in a book, a different approver must remove it. While your own ad is in an **Open** book, the up and down arrows on every row are turned off for you, and so is the X on your own ad. A note says: "You have your own ad in this book, so a different approver must set the page order."

**Department Admins, National Admins, and Site Administrators:** you can place, move, and remove your own approved ads, the same as anyone else's. Each of these actions is recorded in the [audit log](./notifications-and-audit-log.md).

- **Place:** your own approved ads are in the **Place Approved Ad** list. A note says: "You can place your own approved ads as an admin. Each one is recorded in the audit log." Pick your ad and press **Add**.
- **Move or remove:** if your own ad is in the book, a note says: "You have your own ad in this book. As an admin you can move or remove it; each move, placement, and removal is recorded in the audit log." Use the up arrow, down arrow, or X as usual.
- A move is recorded whenever you have your own ad in that book, even if the ad you moved is someone else's.
- Placing, moving, or removing someone else's ad is not recorded.
- The book must be **Open**, the same as for any other ad.

### Change the order of ads

Under **Placed Ads**, use the buttons on each row:

- Up arrow (**Move up**)
- Down arrow (**Move down**)
- X (**Remove from book**)

These buttons only show while the book is **Open**.

### Book status

Under **Book Controls**, press one of:

- **Open** — ads can be added, moved, and removed.
- **Locked** — no ads can be added, moved, or removed.
- **Printed** — the same as Locked. Use it to show the book has been printed.

To make changes to a Locked or Printed book, press **Open** again.

While a book is **Locked** or **Printed**, members can't see it in Ad Book Studio.

### Print the book

1. Open the book.
2. Press **Print / Save PDF**.
3. Your computer's print window opens.
4. To make a PDF, choose "Save as PDF" (or similar) as the printer.

The preview shows Letter-size (8.5 × 11 inch) pages. Each page shows the book title and page number at the bottom.

## Ad sizes

### Open the ad sizes page

1. Press **Ad Book** at the top of the page. On a phone or narrow screen, press the menu button (☰) at the top right first.
2. Press **Ad Sizes**.
3. The **Configurable Ad Sizes** page opens.

Sizes marked **Inferred** have measurements that the Department has not confirmed yet (Quarter Page and Business Card).

### Add a size

1. Under **Add Custom Size**, type a **Label**. Example: "Two-Thirds Page".
2. Type the **Width (in)** and **Height (in)** in inches.
3. Type **Slots / Page** — how many of these ads fit on one page.
4. Press **Add Size**.

### Turn a size off or on

- Press **Deactivate** to hide a size from the ad editor.
- Press **Activate** to show it again.

Members can only pick sizes that are active.
