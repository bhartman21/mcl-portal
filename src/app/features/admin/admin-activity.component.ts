import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuditEntry } from '../../core/models/ad-book.model';
import { AdBookService } from '../../core/services/ad-book.service';
import { NotificationService } from '../../core/services/notification.service';

/** Admin page: in-app notifications (AD_BOOK.md AC 2, 12) and the Ad Book audit log. */
@Component({
  selector: 'app-admin-activity',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './admin-activity.component.html',
})
export class AdminActivityComponent {
  readonly notifications = inject(NotificationService);
  readonly adBook = inject(AdBookService);

  actionLabel(action: string): string {
    switch (action) {
      case 'selfApprove':
        return 'Self-approved own ad';
      case 'undoReview':
        return 'Undid review';
      case 'lockReset':
        return 'Reset submission lock';
      case 'placeOwnAd':
        return 'Placed own ad in a book';
      case 'removeOwnAd':
        return 'Removed own ad from a book';
      case 'moveAd':
        return 'Moved an ad in a book (owns an ad there)';
      default:
        return action;
    }
  }

  adTitle(adId: string): string {
    return this.adBook.getAdById(adId)?.title ?? adId;
  }

  /** The ad an entry is about: entityId for ad entries, adId for a book move. */
  auditAdTitle(a: AuditEntry): string {
    return this.adTitle(a.entityType === 'adBook' ? (a.adId ?? a.entityId) : a.entityId);
  }

  /** Status change for review entries; the book (and positions for a move) for book actions. */
  auditDetail(a: AuditEntry): string {
    const bookId = a.entityType === 'adBook' ? a.entityId : a.bookId;
    if (bookId) {
      const book = this.adBook.getBookById(bookId)?.title ?? bookId;
      const moved = a.fromIndex != null && a.toIndex != null;
      return 'Book: ' + book + (moved ? ', position ' + (a.fromIndex! + 1) + ' to ' + (a.toIndex! + 1) : '');
    }
    return (a.fromStatus ?? '') + ' to ' + (a.toStatus ?? '');
  }
}
