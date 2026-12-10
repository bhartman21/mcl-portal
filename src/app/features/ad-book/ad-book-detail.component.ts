import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdBookStatus, AdItem, AdSize, AdSizeLayoutHint } from '../../core/models/ad-book.model';
import { AdBookService } from '../../core/services/ad-book.service';

interface PlacedSlot {
  ad: AdItem;
  size: AdSize;
}

interface BookletPage {
  layoutHint: AdSizeLayoutHint;
  slots: PlacedSlot[];
}

@Component({
  selector: 'app-ad-book-detail',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './ad-book-detail.component.html',
  styleUrl: './ad-book-detail.component.scss',
})
export class AdBookDetailComponent {
  readonly adBook = inject(AdBookService);
  private readonly route = inject(ActivatedRoute);

  readonly bookId = signal(this.route.snapshot.paramMap.get('bookId') || '');
  readonly book = computed(() => this.adBook.getVisibleBookById(this.bookId()));
  readonly errorMsg = signal<string | null>(null);

  selectedAdToAdd = '';

  readonly placedAds = computed<PlacedSlot[]>(() => {
    const b = this.book();
    if (!b) return [];
    const result: PlacedSlot[] = [];
    for (const id of b.adIds) {
      const ad = this.adBook.getAdById(id);
      if (!ad) continue;
      const size = this.adBook.getSizeById(ad.sizeId) ?? this.adBook.adSizes()[0];
      result.push({ ad, size });
    }
    return result;
  });

  /** You have an ad in this book (an admin's reorder is then audited). */
  readonly ownsAdInBook = computed(() => {
    const b = this.book();
    return !!b && this.adBook.ownsAdInBook(b);
  });

  /**
   * #46: a non-admin with an ad in this book can't reorder it; a different approver sets the page
   * order. Admins can (OPEN_QUESTIONS #23, AD_BOOK.md AC 14).
   */
  readonly reorderBlocked = computed(() => {
    const b = this.book();
    return !!b && !this.adBook.canReorderBook(b);
  });

  /** An admin acting on their own ads in this book: each action is logged in the audit log. */
  readonly ownActionsAudited = computed(
    () => this.adBook.isDeptOrHigherAdmin() && this.ownsAdInBook()
  );

  removeBlocked(ad: AdItem): boolean {
    return !this.adBook.canRemoveAdFromBook(ad);
  }

  readonly reorderBlockedTitle =
    'You have your own ad in this book, so a different approver must set the page order';

  /** Unplaced approved ads (an ad sits in one book at a time). */
  private readonly unplacedApprovedAds = computed(() =>
    this.adBook.approvedAds().filter((a) => !this.adBook.bookContaining(a.id))
  );

  /** Ones the current user may place: never their own (issue #43), unless they are an admin. */
  readonly availableApprovedAds = computed(() =>
    this.unplacedApprovedAds().filter((a) => this.adBook.canPlaceAd(a))
  );

  /** The current user's own unplaced approved ads they can't place (non-admins); a different approver must. */
  readonly ownUnplacedAds = computed(() =>
    this.unplacedApprovedAds().filter((a) => this.adBook.isOwnAd(a) && !this.adBook.canPlaceAd(a))
  );

  /** An admin's own unplaced approved ads: listed in the picker, and placing one is audited. */
  readonly ownPlaceableAds = computed(() =>
    this.availableApprovedAds().filter((a) => this.adBook.isOwnAd(a))
  );

  readonly pages = computed<BookletPage[]>(() => {
    const slots = this.placedAds();
    const pages: BookletPage[] = [];

    let current: BookletPage | null = null;
    for (const slot of slots) {
      const maxSlots = Math.max(1, slot.size.slotsPerPage);
      if (
        !current ||
        current.layoutHint !== slot.size.layoutHint ||
        current.slots.length >= maxSlots
      ) {
        current = { layoutHint: slot.size.layoutHint, slots: [slot] };
        pages.push(current);
      } else {
        current.slots.push(slot);
      }
    }

    return pages;
  });

  sizeLabel(sizeId: string): string {
    return this.adBook.getSizeById(sizeId)?.label ?? sizeId;
  }

  private async run(action: () => Promise<void>, fallback: string): Promise<void> {
    this.errorMsg.set(null);
    try {
      await action();
    } catch (err) {
      this.errorMsg.set(err instanceof Error ? err.message : fallback);
    }
  }

  setStatus(status: AdBookStatus): Promise<void> {
    const b = this.book();
    if (!b) return Promise.resolve();
    return this.run(() => this.adBook.updateBookStatus(b.id, status), 'Unable to change the book status.');
  }

  addSelectedAd(): Promise<void> {
    const b = this.book();
    const adId = this.selectedAdToAdd || this.availableApprovedAds()[0]?.id;
    if (!b || !adId) return Promise.resolve();
    return this.run(async () => {
      await this.adBook.addAdToBook(b.id, adId);
      this.selectedAdToAdd = '';
    }, 'Unable to add ad to book.');
  }

  move(adId: string, direction: -1 | 1): Promise<void> {
    const b = this.book();
    if (!b) return Promise.resolve();
    return this.run(() => this.adBook.moveAdInBook(b.id, adId, direction), 'Unable to reorder the book.');
  }

  remove(adId: string): Promise<void> {
    const b = this.book();
    if (!b) return Promise.resolve();
    return this.run(() => this.adBook.removeAdFromBook(b.id, adId), 'Unable to remove the ad.');
  }

  printBook(): void {
    window.print();
  }
}

