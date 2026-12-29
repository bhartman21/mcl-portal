import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Detachment } from '../../core/models/detachment.model';
import { DetachmentService } from '../../core/services/detachment.service';
import { AdminDetachmentsComponent, unverifiedBannerParts } from './admin-detachments.component';

describe('unverifiedBannerParts', () => {
  it('uses singular grammar for one detachment', () => {
    expect(unverifiedBannerParts(1)).toEqual({
      subject: '1 detachment',
      verb: 'has',
      copula: 'is',
    });
  });

  it('uses plural grammar for more than one detachment', () => {
    expect(unverifiedBannerParts(4)).toEqual({
      subject: '4 detachments',
      verb: 'have',
      copula: 'are',
    });
  });
});

class FakeDetachments {
  private readonly rows = signal<Detachment[]>([]);
  private readonly loadError = signal<string | null>(null);
  private readonly isLoading = signal(false);

  readonly detachments = this.rows.asReadonly();
  readonly error = this.loadError.asReadonly();
  readonly loading = this.isLoading.asReadonly();
  readonly unverifiedCount = computed(
    () => this.rows().filter((d) => d.needsVerification).length
  );

  setRows(rows: Detachment[]): void {
    this.rows.set(rows);
  }
}

function detachment(overrides: Partial<Detachment> = {}): Detachment {
  return {
    id: 'dof-549',
    departmentId: 'dof',
    number: '549',
    name: 'Broward Law Enforcement',
    displayName: 'Detachment #549 — Broward Law Enforcement',
    city: 'Dania Beach',
    active: true,
    needsVerification: true,
    ...overrides,
  };
}

describe('AdminDetachmentsComponent Actions cell (#48)', () => {
  let fake: FakeDetachments;
  let fixture: ComponentFixture<AdminDetachmentsComponent>;
  let el: HTMLElement;

  beforeEach(async () => {
    fake = new FakeDetachments();
    await TestBed.configureTestingModule({
      imports: [AdminDetachmentsComponent],
      providers: [
        provideRouter([]),
        { provide: DetachmentService, useValue: fake },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminDetachmentsComponent);
    el = fixture.nativeElement as HTMLElement;
  });

  function actionsCells(): HTMLTableCellElement[] {
    return [...el.querySelectorAll('tbody tr')].map((row) => {
      const cells = row.querySelectorAll('td');
      return cells[cells.length - 1] as HTMLTableCellElement;
    });
  }

  it('keeps the non-edit Actions cell on one line for Needs Verification and verified rows', async () => {
    fake.setRows([
      detachment(),
      detachment({
        id: 'dof-054',
        number: '54',
        name: 'Morris F. Dixon Jr.',
        displayName: 'Detachment #54 — Morris F. Dixon Jr.',
        city: 'Tampa',
        needsVerification: false,
      }),
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const cells = actionsCells();
    expect(cells).toHaveLength(2);
    for (const cell of cells) {
      expect(cell.classList.contains('text-end')).toBe(true);
      expect(cell.classList.contains('text-nowrap')).toBe(true);
    }
    expect(cells[0].textContent).toContain('Verify');
    expect(cells[0].textContent).toContain('Edit');
    expect(cells[0].textContent).toContain('Deactivate');
  });
});
