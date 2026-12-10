import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { FakeAuth, profile } from '../../../testing/fake-auth';
import { RoleId, UserProfile } from '../../core/models/user.model';
import { AdBookService } from '../../core/services/ad-book.service';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { AdBookDetailComponent } from './ad-book-detail.component';

/** OPEN_QUESTIONS #23 / AD_BOOK.md AC 14: admins act on their own approved ads; non-admins keep the guard. */
describe('AdBookDetailComponent own-ad controls (OQ #23)', () => {
  let auth: FakeAuth;
  let service: AdBookService;
  let bookId: string;
  const route = { snapshot: { paramMap: convertToParamMap({}) } };

  async function approvedAdBy(uid: string, roles: RoleId[], approverUid: string, approverRoles: RoleId[]): Promise<string> {
    auth.signInAs(uid, roles);
    const ad = await service.createAd({
      title: uid + ' ad',
      sizeId: 'full',
      imageUrl: 'data:image/png;base64,AAAA',
      fit: 'cover',
      position: { x: 50, y: 50 },
    });
    await service.submitAd(ad.id);
    auth.signInAs(approverUid, approverRoles);
    await service.approveAd(ad.id);
    return ad.id;
  }

  function render(): { el: HTMLElement; fixture: ReturnType<typeof TestBed.createComponent<AdBookDetailComponent>> } {
    const fixture = TestBed.createComponent(AdBookDetailComponent);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, fixture };
  }

  const select = (el: HTMLElement, label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button[aria-label]')).filter((b) =>
      (b.getAttribute('aria-label') ?? '').includes(label)
    );

  beforeEach(() => {
    localStorage.clear();
    auth = new FakeAuth();
    TestBed.configureTestingModule({
      imports: [AdBookDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: AuthService, useValue: auth },
        { provide: AdminService, useValue: { users: signal<UserProfile[]>([profile('admin2', ['member', 'departmentAdmin'])]) } },
      ],
    });
    service = TestBed.inject(AdBookService);
    bookId = service.adBooks()[0].id;
    route.snapshot.paramMap = convertToParamMap({ bookId });
  });

  it('an admin sees their own approved ad in the picker and can place it, audited', async () => {
    await approvedAdBy('admin', ['member', 'departmentAdmin'], 'admin2', ['member', 'departmentAdmin']);
    auth.signInAs('admin', ['member', 'departmentAdmin']);
    const { el, fixture } = render();
    expect(el.textContent).toContain('admin ad');
    expect(el.querySelector('[data-testid="own-ads-note"]')).toBeNull();
    expect(el.querySelector('[data-testid="own-ads-audited-note"]')).not.toBeNull();
    await fixture.componentInstance.addSelectedAd();
    fixture.detectChanges();
    expect(service.getBookById(bookId)!.adIds.length).toBe(1);
    expect(service.audits()[0]).toMatchObject({ action: 'placeOwnAd', actorUid: 'admin' });
  });

  it('an admin can move and remove their own placed ad; each is audited', async () => {
    const other = await approvedAdBy('alice', ['member'], 'admin2', ['member', 'departmentAdmin']);
    const own = await approvedAdBy('admin', ['member', 'departmentAdmin'], 'admin2', ['member', 'departmentAdmin']);
    auth.signInAs('admin', ['member', 'departmentAdmin']);
    await service.addAdToBook(bookId, other);
    await service.addAdToBook(bookId, own);
    const { el, fixture } = render();
    expect(el.querySelector('[data-testid="own-ad-order-note"]')).toBeNull();
    expect(el.querySelector('[data-testid="own-ad-audited-note"]')).not.toBeNull();
    const up = select(el, 'Move up');
    const remove = select(el, 'Remove from book');
    expect(up.length).toBe(2);
    expect(up.every((b) => !b.disabled)).toBe(true);
    expect(remove.length).toBe(2);
    expect(remove.every((b) => !b.disabled)).toBe(true);
    await fixture.componentInstance.move(own, -1);
    expect(service.getBookById(bookId)!.adIds).toEqual([own, other]);
    await fixture.componentInstance.remove(own);
    expect(service.getBookById(bookId)!.adIds).toEqual([other]);
    expect(service.audits().map((a) => a.action).slice(0, 2)).toEqual(['removeOwnAd', 'moveAd']);
    expect(fixture.componentInstance.errorMsg()).toBeNull();
  });

  it('a non-admin approver keeps the owner guard: own ad hidden, move and remove disabled', async () => {
    const other = await approvedAdBy('alice', ['member'], 'admin2', ['member', 'departmentAdmin']);
    const own = await approvedAdBy('approver', ['member', 'adBookApprover'], 'admin2', ['member', 'departmentAdmin']);
    const second = await approvedAdBy('bob', ['member'], 'admin2', ['member', 'departmentAdmin']);
    auth.signInAs('admin2', ['member', 'departmentAdmin']);
    await service.addAdToBook(bookId, other);
    await service.addAdToBook(bookId, own);
    auth.signInAs('approver', ['member', 'adBookApprover']);
    const { el, fixture } = render();
    expect(el.querySelector('[data-testid="own-ad-order-note"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="own-ad-audited-note"]')).toBeNull();
    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('.btn-group button'));
    // Placed: other, own. Move up/down are disabled for everyone on the page (page order is blocked)...
    const moves = buttons.filter((b) => /Move (up|down)|page order/.test(b.getAttribute('aria-label') ?? ''));
    expect(moves.length).toBe(4);
    expect(moves.every((b) => b.disabled)).toBe(true);
    // ...and Remove is disabled only on the owner's own ad.
    const removes = buttons.filter((b) => /Remove from book|remove your own ad/.test(b.getAttribute('aria-label') ?? ''));
    expect(removes.map((b) => b.disabled)).toEqual([false, true]);
    await fixture.componentInstance.remove(own);
    expect(fixture.componentInstance.errorMsg()).toMatch(/your own ad/);
    expect(service.getBookById(bookId)!.adIds).toContain(own);
    // The picker lists others' ads but never their own approved ad.
    const pickerAd = await approvedAdBy('approver', ['member', 'adBookApprover'], 'admin2', ['member', 'departmentAdmin']);
    auth.signInAs('approver', ['member', 'adBookApprover']);
    const second2 = render();
    expect(second2.el.textContent).toContain('A different approver must place them');
    expect(second2.fixture.componentInstance.availableApprovedAds().some((a) => a.id === pickerAd)).toBe(false);
    expect(second2.fixture.componentInstance.availableApprovedAds().some((a) => a.id === second)).toBe(true);
  });
});
