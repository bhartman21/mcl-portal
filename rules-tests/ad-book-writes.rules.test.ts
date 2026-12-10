/**
 * Issue #4: the exact Firestore batches and Storage uploads the app performs
 * (src/app/core/ad-book/*) must pass firestore.rules and storage.rules, and every documented
 * Ad Book rule must still hold when Firestore + Storage are the source of truth.
 */
import { assertFails, assertSucceeds, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  Firestore,
  getDoc,
  getDocs,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getBytes, ref } from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  Actor,
  AdContent,
  approveAdBatch,
  createAdBatch,
  createBookBatch,
  deleteAdBatch,
  placeAdBatch,
  rejectAdBatch,
  reorderBookBatch,
  resetLockBatch,
  selfApproveAdBatch,
  setBookStatusBatch,
  submitAdBatch,
  undoReviewBatch,
  unplaceAdBatch,
  updateAdContentBatch,
  withdrawAdBatch,
  markNotificationReadBatch,
} from '../src/app/core/ad-book/ad-book-firestore';
import { adImagePath, uploadAdImage } from '../src/app/core/ad-book/ad-image-storage';
import { AdItem } from '../src/app/core/models/ad-book.model';
import { asUser, getTestEnv, resetEnv, seedUsers, USERS } from './helpers';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await getTestEnv();
});
afterAll(async () => {
  await env.cleanup();
});
beforeEach(async () => {
  await resetEnv(env);
  await seedUsers(env, {
    alice: USERS.member,
    bob: USERS.member,
    approver: USERS.adApprover,
    approver2: USERS.adApprover,
    admin: USERS.deptAdmin,
    admin2: USERS.deptAdmin,
    natAdmin: USERS.nationalAdmin,
    siteAdmin: USERS.siteAdmin,
  });
});

const db = (uid: string): Firestore => asUser(env, uid).firestore();
const actor = (uid: string): Actor => ({ uid, name: uid });
const AD = 'ad1';

const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });

function content(owner: string, extra: Partial<AdContent> = {}): AdContent {
  return {
    title: 'Semper Fi Plumbing',
    sizeId: 'full',
    imagePath: `ad-images/${owner}/${AD}/1-art.png`,
    imageName: 'art.png',
    fit: 'cover',
    position: { x: 50, y: 50 },
    ...extra,
  };
}

async function adDoc(): Promise<Record<string, unknown>> {
  let data: Record<string, unknown> = {};
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore(), 'ads', AD))).data() ?? {};
  });
  return data;
}

async function bookDoc(id: string): Promise<Record<string, unknown>> {
  let data: Record<string, unknown> = {};
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore(), 'adBooks', id))).data() ?? {};
  });
  return data;
}

async function getAd(id: string): Promise<Record<string, unknown>> {
  let data: Record<string, unknown> = {};
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore(), 'ads', id))).data() ?? {};
  });
  return data;
}
const adDoc2 = getAd;

/** An approved ad written directly (rules off), owned by owner. */
async function seedApprovedAd(id: string, owner: string): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'ads', id), {
      title: id, sizeId: 'full', status: 'approved', createdBy: owner, createdByType: 'member',
      imagePath: 'ad-images/' + owner + '/' + id + '/1-art.png', submissionCount: 1, reviewedBy: 'admin2',
    });
  });
}

/** The ad as the app sees it (the batches only read a few fields). */
async function ad(): Promise<AdItem> {
  return { id: AD, ...(await adDoc()) } as unknown as AdItem;
}

const create = (owner = 'alice', extra: Partial<AdContent> = {}) =>
  createAdBatch(db(owner), AD, actor(owner), content(owner, extra)).commit();
const submit = (owner: string, count: number) => submitAdBatch(db(owner), AD, count).commit();
const reject = (uid: string, locked = false) =>
  rejectAdBatch(db(uid), AD, actor(uid), 'Logo too low-res', locked).commit();

describe('#4 ads in Firestore with images in Storage', () => {
  it('a member uploads the image to Storage, then creates the draft (AC 1)', async () => {
    const path = adImagePath('alice', AD, 'My Flyer!.png', 'image/png', 1);
    expect(path).toBe('ad-images/alice/ad1/1-My-Flyer.png');
    const st = asUser(env, 'alice').storage();
    await assertSucceeds(uploadAdImage(st, path, png));
    await assertSucceeds(create('alice', { imagePath: path }));
    const saved = await adDoc();
    expect(saved).toMatchObject({ status: 'draft', createdBy: 'alice', imagePath: path, submissionCount: 0 });
    expect(saved['imageUrl']).toBeUndefined();
    // An approver on another computer reads the ad and its image (issue #4 repro step 5).
    await assertSucceeds(getDoc(doc(db('approver'), 'ads', AD)));
    await assertSucceeds(getBytes(ref(asUser(env, 'approver').storage(), path)));
    await assertFails(getBytes(ref(asUser(env, 'bob').storage(), path)));
  });

  it('Firestore refuses image URLs / data URLs and image paths outside the owner\u2019s folder', async () => {
    await assertFails(
      setDoc(doc(db('alice'), 'ads', AD), {
        title: 't', sizeId: 'full', status: 'draft', createdBy: 'alice', createdByType: 'member',
        fit: 'cover', position: { x: 50, y: 50 }, imageUrl: 'data:image/png;base64,AAAA',
      })
    );
    await assertFails(create('alice', { imagePath: 'ad-images/bob/ad1/x.png' }));
    await assertFails(create('alice', { imagePath: 'ad-images/alice/other-ad/x.png' }));
    await assertSucceeds(create('alice'));
    await assertFails(updateDoc(doc(db('alice'), 'ads', AD), { imagePath: 'ad-images/bob/ad1/x.png' }));
    await assertFails(updateDoc(doc(db('alice'), 'ads', AD), { imageUrl: 'https://example.com/x.png' }));
  });

  it('owners cannot place their own ad in a book', async () => {
    await assertSucceeds(create('alice'));
    await assertFails(updateDoc(doc(db('alice'), 'ads', AD), { bookId: 'b1' }));
  });

  it('owner saves, submits, withdraws; draft-only delete (AC 2, 10)', async () => {
    await assertSucceeds(create('alice'));
    await assertSucceeds(
      updateAdContentBatch(db('alice'), AD, content('alice', { title: 'New', companyName: '' }), 'draft').commit()
    );
    await assertSucceeds(submit('alice', 1));
    await assertFails(deleteAdBatch(db('alice'), AD).commit());
    await assertFails(
      updateAdContentBatch(db('alice'), AD, content('alice', { title: 'Sneaky' }), 'draft').commit()
    );
    await assertSucceeds(withdrawAdBatch(db('alice'), AD).commit());
    expect(await adDoc()).toMatchObject({ status: 'draft', submissionCount: 1 });
    await assertFails(deleteAdBatch(db('approver'), AD).commit());
    await assertSucceeds(deleteAdBatch(db('alice'), AD).commit());
  });

  it('max 3 submissions: the 3rd rejection locks, a 4th submit is refused, admin reset (AC 9, 11)', async () => {
    await assertSucceeds(create('alice'));
    for (let n = 1; n <= 3; n++) {
      await assertSucceeds(submit('alice', n));
      await assertFails(reject('approver', n < 3)); // lock flag must match the count
      await assertSucceeds(reject('approver', n === 3));
      if (n < 3) {
        await assertSucceeds(
          updateAdContentBatch(db('alice'), AD, content('alice', { title: `Try ${n + 1}` }), 'rejected').commit()
        );
      }
    }
    expect(await adDoc()).toMatchObject({ status: 'rejected', locked: true, submissionCount: 3 });
    await assertFails(submit('alice', 4));
    await assertFails(
      updateAdContentBatch(db('alice'), AD, content('alice'), 'rejected').commit()
    );
    await assertFails(resetLockBatch(db('approver'), await ad(), actor('approver'), '', 'now').batch.commit());
    await assertFails(resetLockBatch(db('alice'), await ad(), actor('alice'), '', 'now').batch.commit());
    const { batch, auditId } = resetLockBatch(db('admin'), await ad(), actor('admin'), 'New artwork', '2026-11-16T13:00:00Z');
    await assertSucceeds(batch.commit());
    expect(await adDoc()).toMatchObject({ status: 'draft', locked: false, submissionCount: 0, lastAuditId: auditId });
    // The reset reason stays optional (AD_BOOK.md FR-A-3).
    await assertSucceeds(getDoc(doc(db('admin'), 'audits', auditId)));
    await assertSucceeds(submit('alice', 1));
  });

  it('no self-review by approvers; approve and reject by someone else (AC 2, 3, 12)', async () => {
    await assertSucceeds(create('approver'));
    await assertSucceeds(submit('approver', 1));
    await assertFails(approveAdBatch(db('approver'), AD, actor('approver')).commit());
    await assertFails(reject('approver'));
    await assertFails(
      selfApproveAdBatch(db('approver'), { id: AD, title: 't' }, actor('approver'), 'reason', []).batch.commit()
    );
    await assertSucceeds(approveAdBatch(db('admin'), AD, actor('admin')).commit());
  });

  it('admin self-approval needs a reason, is audited, and notifies each other admin', async () => {
    await assertSucceeds(create('admin'));
    await assertSucceeds(submit('admin', 1));
    await assertFails(approveAdBatch(db('admin'), AD, actor('admin')).commit());
    await assertFails(
      selfApproveAdBatch(db('admin'), { id: AD, title: 't' }, actor('admin'), ' ', ['admin2']).batch.commit()
    );
    // Notifying a non-admin is refused.
    await assertFails(
      selfApproveAdBatch(db('admin'), { id: AD, title: 't' }, actor('admin'), 'Deadline', ['bob']).batch.commit()
    );
    const { batch, auditId } = selfApproveAdBatch(
      db('admin'),
      { id: AD, title: 'Semper Fi Plumbing' },
      actor('admin'),
      'Deadline; no other admin',
      ['admin2', 'natAdmin', 'siteAdmin']
    );
    await assertSucceeds(batch.commit());
    expect(await adDoc()).toMatchObject({ status: 'approved', selfApproved: true, lastAuditId: auditId });
    const auditSnap = await getDoc(doc(db('admin2'), 'audits', auditId));
    expect(auditSnap.data()).toMatchObject({ action: 'selfApprove', actorUid: 'admin', reason: 'Deadline; no other admin' });
  });

  it('no self-reject, admins included', async () => {
    await assertSucceeds(create('admin'));
    await assertSucceeds(submit('admin', 1));
    await assertFails(reject('admin'));
  });

  it('recipients read and mark their own notifications read', async () => {
    await assertSucceeds(create('admin'));
    await assertSucceeds(submit('admin', 1));
    await assertSucceeds(
      selfApproveAdBatch(db('admin'), { id: AD, title: 't' }, actor('admin'), 'Deadline', ['admin2']).batch.commit()
    );
    const { getDocs, query, collection, where } = await import('firebase/firestore');
    const mine = await getDocs(query(collection(db('admin2'), 'notifications'), where('recipientUid', '==', 'admin2')));
    expect(mine.size).toBe(1);
    const id = mine.docs[0].id;
    await assertFails(markNotificationReadBatch(db('natAdmin'), id).commit());
    await assertSucceeds(markNotificationReadBatch(db('admin2'), id).commit());
  });
});

describe('#4 books: placement, locking, and undo', () => {
  async function approvedAd(): Promise<void> {
    await assertSucceeds(create('alice'));
    await assertSucceeds(submit('alice', 1));
    await assertSucceeds(approveAdBatch(db('approver'), AD, actor('approver')).commit());
  }

  async function newBook(id: string): Promise<void> {
    await assertSucceeds(createBookBatch(db('approver'), id, actor('approver'), { title: 'Convention', eventName: 'DoF' }).commit());
  }

  it('members cannot create books; new books start empty', async () => {
    await assertFails(createBookBatch(db('alice'), 'b1', actor('alice'), { title: 't', eventName: 'e' }).commit());
    await assertFails(setDoc(doc(db('approver'), 'adBooks', 'b1'), { title: 't', status: 'open', adIds: ['x'] }));
    await newBook('b1');
  });

  it('an approver places an approved ad in an open book; a locked book refuses placements (AC 4)', async () => {
    await approvedAd();
    await newBook('b1');
    await assertFails(placeAdBatch(db('alice'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), 'b1', 'locked').commit());
    await assertFails(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), 'b1', 'open').commit());
    await assertSucceeds(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [AD] });
    expect(await adDoc()).toMatchObject({ bookId: 'b1' });
  });

  it('only approved ads are placed, one book at a time, and the book list must match', async () => {
    await assertSucceeds(create('alice'));
    await assertSucceeds(submit('alice', 1));
    await newBook('b1');
    await newBook('b2');
    await assertFails(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(approveAdBatch(db('approver'), AD, actor('approver')).commit());
    // Book list alone, without the ad's bookId, is refused.
    await assertFails(updateDoc(doc(db('approver'), 'adBooks', 'b1'), { adIds: [AD] }));
    await assertSucceeds(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertFails(placeAdBatch(db('approver'), { id: 'b2', adIds: [] }, AD, 'alice').commit());
  });

  it('#43: an approver-owner cannot place (or remove) their own approved ad; another approver can', async () => {
    await newBook('b1');
    // Approver-owned ad, approved by a different approver.
    await assertSucceeds(create('approver'));
    await assertSucceeds(submit('approver', 1));
    await assertSucceeds(approveAdBatch(db('approver2'), AD, actor('approver2')).commit());
    await assertFails(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'approver').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [] });
    // Another approver can place it; the owner cannot take it back out.
    await assertSucceeds(placeAdBatch(db('approver2'), { id: 'b1', adIds: [] }, AD, 'approver').commit());
    await assertFails(unplaceAdBatch(db('approver'), { id: 'b1', adIds: [AD] }, AD, 'approver').commit());
    await assertSucceeds(unplaceAdBatch(db('approver2'), { id: 'b1', adIds: [AD] }, AD, 'approver').commit());
  });

  it('#43: an admin who self-approved their own ad cannot place it without an audit; another approver can', async () => {
    await newBook('b1');
    await assertSucceeds(create('admin'));
    await assertSucceeds(submit('admin', 1));
    await assertSucceeds(
      selfApproveAdBatch(db('admin'), { id: AD, title: 't' }, actor('admin'), 'Deadline', ['admin2']).batch.commit()
    );
    await assertFails(placeAdBatch(db('admin'), { id: 'b1', adIds: [] }, AD, 'admin').commit());
    await assertSucceeds(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'admin').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [AD] });
  });

  /** A second approved ad, written directly (rules off), owned by `owner`. */
  async function seedApprovedAd(id: string, owner: string): Promise<void> {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'ads', id), {
        title: id, sizeId: 'full', status: 'approved', createdBy: owner, createdByType: 'member',
        imagePath: `ad-images/${owner}/${id}/1-art.png`, submissionCount: 1, reviewedBy: 'admin2',
      });
    });
  }

  it('#45: an owner-approver cannot drop their own ad with a book-only write', async () => {
    await approvedAd();
    await seedApprovedAd('own', 'approver');
    await newBook('b1');
    await assertSucceeds(placeAdBatch(db('approver2'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(placeAdBatch(db('approver2'), { id: 'b1', adIds: [AD] }, 'own', 'approver').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [AD, 'own'], ownerCounts: { alice: 1, approver: 1 } });
    const bookRef = doc(db('approver'), 'adBooks', 'b1');
    await assertFails(updateDoc(bookRef, { adIds: [AD] }));
    await assertFails(updateDoc(bookRef, { adIds: [AD], 'ownerCounts.approver': increment(-1) }));
    await assertFails(updateDoc(bookRef, { adIds: [] }));
    // Paired with clearing bookId is still refused for the owner (the ad side needs !isOwner too).
    await assertFails(unplaceAdBatch(db('approver'), { id: 'b1', adIds: [AD, 'own'] }, 'own', 'approver').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [AD, 'own'] });
  });

  it('#45: removal must clear the ad\u2019s bookId in the same batch and keep ownerCounts right', async () => {
    await approvedAd();
    await newBook('b1');
    await assertSucceeds(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    const bookRef = doc(db('approver2'), 'adBooks', 'b1');
    // Book-only removal by a non-owner approver: bookId would go stale, refused.
    await assertFails(updateDoc(bookRef, { adIds: [] }));
    await assertFails(updateDoc(bookRef, { adIds: [], 'ownerCounts.alice': increment(-1) }));
    // Paired, but the owner count not decremented (or the wrong owner's): refused.
    const fs = db('approver2');
    let b = writeBatch(fs);
    b.update(doc(fs, 'adBooks', 'b1'), { adIds: [] });
    b.update(doc(fs, 'ads', AD), { bookId: deleteField() });
    await assertFails(b.commit());
    b = writeBatch(fs);
    b.update(doc(fs, 'adBooks', 'b1'), { adIds: [], 'ownerCounts.bob': increment(-1) });
    b.update(doc(fs, 'ads', AD), { bookId: deleteField() });
    await assertFails(b.commit());
    // The app's paired unplace works.
    await assertSucceeds(unplaceAdBatch(fs, { id: 'b1', adIds: [AD] }, AD, 'alice').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [], ownerCounts: { alice: 0 } });
    expect((await adDoc())['bookId']).toBeUndefined();
    // Placing also needs the paired ad write and the owner count.
    await assertFails(updateDoc(bookRef, { adIds: [AD], 'ownerCounts.alice': increment(1) }));
    b = writeBatch(fs);
    b.update(doc(fs, 'adBooks', 'b1'), { adIds: [AD] });
    b.update(doc(fs, 'ads', AD), { bookId: 'b1' });
    await assertFails(b.commit());
  });

  it('#46: nobody who owns an ad in a book can reorder it; a non-owner approver can', async () => {
    await approvedAd();
    await seedApprovedAd('own', 'approver');
    await newBook('b1');
    await assertSucceeds(placeAdBatch(db('approver2'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(placeAdBatch(db('approver2'), { id: 'b1', adIds: [AD] }, 'own', 'approver').commit());
    // The owner moves their ad to the front: refused (also with ownerCounts tampered).
    await assertFails(reorderBookBatch(db('approver'), 'b1', ['own', AD]).commit());
    await assertFails(
      updateDoc(doc(db('approver'), 'adBooks', 'b1'), { adIds: ['own', AD], 'ownerCounts.approver': 0 })
    );
    expect(await bookDoc('b1')).toMatchObject({ adIds: [AD, 'own'] });
    // A non-owner approver can reorder, but not reorder while appending or removing.
    await assertSucceeds(reorderBookBatch(db('approver2'), 'b1', ['own', AD]).commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: ['own', AD] });
    await seedApprovedAd('ad3', 'bob');
    await assertFails(placeAdBatch(db('approver2'), { id: 'b1', adIds: [AD, 'own'] }, 'ad3', 'bob').commit());
    await assertSucceeds(placeAdBatch(db('approver2'), { id: 'b1', adIds: ['own', AD] }, 'ad3', 'bob').commit());
  });

  it('reorder and removal work on open books, never on locked or printed books', async () => {
    await approvedAd();
    await newBook('b1');
    await assertSucceeds(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(reorderBookBatch(db('approver'), 'b1', [AD]).commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), 'b1', 'printed').commit());
    await assertFails(unplaceAdBatch(db('approver'), { id: 'b1', adIds: [AD] }, AD, 'alice').commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), 'b1', 'open').commit());
    await assertSucceeds(unplaceAdBatch(db('approver'), { id: 'b1', adIds: [AD] }, AD, 'alice').commit());
    expect(await bookDoc('b1')).toMatchObject({ adIds: [] });
    expect((await adDoc())['bookId']).toBeUndefined();
  });

  it('admin undo: reason, audited, back to submitted, count unchanged; locked book first (AC 13)', async () => {
    await approvedAd();
    await newBook('b1');
    await assertSucceeds(placeAdBatch(db('approver'), { id: 'b1', adIds: [] }, AD, 'alice').commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), 'b1', 'locked').commit());
    const book = { id: 'b1', adIds: [AD] };
    await assertFails(undoReviewBatch(db('admin'), await ad(), actor('admin'), 'Wrong version', book).batch.commit());
    await assertFails(undoReviewBatch(db('approver'), await ad(), actor('approver'), 'Wrong version', book).batch.commit());

    await assertSucceeds(setBookStatusBatch(db('approver'), 'b1', 'open').commit());
    await assertFails(undoReviewBatch(db('admin'), await ad(), actor('admin'), ' ', book).batch.commit());
    // Undo without taking it out of the book is refused.
    await assertFails(undoReviewBatch(db('admin'), await ad(), actor('admin'), 'Wrong version').batch.commit());
    const { batch, auditId } = undoReviewBatch(db('admin'), await ad(), actor('admin'), 'Wrong version', book);
    await assertSucceeds(batch.commit());
    const after = await adDoc();
    expect(after).toMatchObject({ status: 'submitted', submissionCount: 1, lastAuditId: auditId });
    expect(after['reviewedBy']).toBeUndefined();
    expect(after['bookId']).toBeUndefined();
    expect(await bookDoc('b1')).toMatchObject({ adIds: [] });
  });

  it('undo of a rejection keeps the submission count', async () => {
    await assertSucceeds(create('alice'));
    await assertSucceeds(submit('alice', 1));
    await assertSucceeds(reject('approver'));
    await assertSucceeds(undoReviewBatch(db('natAdmin'), await ad(), actor('natAdmin'), 'Rejected by mistake').batch.commit());
    expect(await adDoc()).toMatchObject({ status: 'submitted', submissionCount: 1 });
  });
});


describe('OQ #23: admins place, move, and remove their own approved ad (audited)', () => {
  const OWN = 'own';
  const BOOK = 'b1';

  async function newBook(id = BOOK): Promise<void> {
    await assertSucceeds(createBookBatch(db('approver'), id, actor('approver'), { title: 'Convention', eventName: 'DoF' }).commit());
  }

  /** An approved ad (rules off) owned by uid, with no lastAuditId. */
  async function seedOwnApproved(id: string, owner: string): Promise<void> {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'ads', id), {
        title: id, sizeId: 'full', status: 'approved', createdBy: owner, createdByType: 'member',
        imagePath: 'ad-images/' + owner + '/' + id + '/1-art.png', submissionCount: 1, reviewedBy: 'admin2',
      });
    });
  }

  async function audits(): Promise<Record<string, unknown>[]> {
    const out: Record<string, unknown>[] = [];
    await env.withSecurityRulesDisabled(async (ctx) => {
      const snap = await getDocs(collection(ctx.firestore(), 'audits'));
      snap.forEach((d) => out.push({ id: d.id, ...d.data() }));
    });
    return out;
  }

  /** A placeOwnAd/removeOwnAd batch built by hand so a test can forge parts of it. */
  function rawOwnAction(
    uid: string,
    kind: 'place' | 'remove',
    opts: { auditId?: string; audit?: Record<string, unknown> | null; adExtra?: Record<string, unknown>; adIds?: string[] } = {}
  ) {
    const fs = db(uid);
    const auditRef = doc(collection(fs, 'audits'));
    const lastAuditId = opts.auditId ?? auditRef.id;
    const b = writeBatch(fs);
    const ids = opts.adIds ?? (kind === 'place' ? [OWN] : []);
    b.update(doc(fs, 'adBooks', BOOK), { adIds: ids, ['ownerCounts.' + uid]: increment(kind === 'place' ? 1 : -1) });
    b.update(doc(fs, 'ads', OWN), {
      bookId: kind === 'place' ? BOOK : deleteField(),
      lastAuditId,
      ...opts.adExtra,
    });
    if (opts.audit !== null) {
      b.set(auditRef, {
        entityType: 'ad', entityId: OWN, action: kind === 'place' ? 'placeOwnAd' : 'removeOwnAd',
        actorUid: uid, actorName: uid, at: serverTimestamp(), bookId: BOOK, ...opts.audit,
      });
    }
    return b;
  }

  it('an admin places their own approved ad: allowed with the audit doc, and the audit is written', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, OWN, 'admin', actor('admin')).commit());
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: [OWN], ownerCounts: { admin: 1 } });
    const ad = await getAd(OWN);
    expect(ad).toMatchObject({ bookId: BOOK });
    const log = await audits();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      id: ad['lastAuditId'], entityType: 'ad', entityId: OWN, action: 'placeOwnAd', actorUid: 'admin', bookId: BOOK,
    });
  });

  it('department, national, and site admins can all place their own ad', async () => {
    await newBook();
    for (const [i, uid] of ['admin', 'natAdmin', 'siteAdmin'].entries()) {
      await seedOwnApproved('own-' + uid, uid);
      const book = await bookDoc(BOOK);
      await assertSucceeds(
        placeAdBatch(db(uid), { id: BOOK, adIds: book['adIds'] as string[] }, 'own-' + uid, uid, actor(uid)).commit()
      );
      expect((await bookDoc(BOOK))['adIds']).toHaveLength(i + 1);
    }
  });

  it('an admin is denied placing their own ad without the audit doc, or with a wrong or forged one', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    // No audit at all (the app's non-audited batch).
    await assertFails(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, OWN, 'admin').commit());
    // lastAuditId points at a doc that is not created in the batch.
    await assertFails(rawOwnAction('admin', 'place', { audit: null }).commit());
    // Wrong action, wrong book, wrong actor, wrong entity, reused id.
    await assertFails(rawOwnAction('admin', 'place', { audit: { action: 'removeOwnAd' } }).commit());
    await assertFails(rawOwnAction('admin', 'place', { audit: { bookId: 'other' } }).commit());
    await assertFails(rawOwnAction('admin', 'place', { audit: { actorUid: 'admin2' } }).commit());
    await assertFails(rawOwnAction('admin', 'place', { audit: { entityId: 'someone-else' } }).commit());
    await assertFails(rawOwnAction('admin', 'place', { audit: { action: 'selfApprove', reason: 'x' } }).commit());
    await assertFails(rawOwnAction('admin', 'place', { audit: { entityType: 'adBook' } }).commit());
    // The audit doc alone (ad and book untouched) is refused, too.
    await assertFails(rawOwnAction('admin', 'place', { adExtra: { bookId: 'other' } }).commit());
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: [] });
    expect(await audits()).toHaveLength(0);
    // The real thing still works afterwards.
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, OWN, 'admin', actor('admin')).commit());
  });

  it('own-ad placement keeps the other invariants: approved only, open book, one ad, ownerCounts +1', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    // ownerCounts must move by exactly +1.
    await assertFails(rawOwnAction('admin', 'place', { adIds: [OWN, 'x'] }).commit());
    const fs = db('admin');
    const noCount = writeBatch(fs);
    const ref = doc(collection(fs, 'audits'));
    noCount.update(doc(fs, 'adBooks', BOOK), { adIds: [OWN] });
    noCount.update(doc(fs, 'ads', OWN), { bookId: BOOK, lastAuditId: ref.id });
    noCount.set(ref, { entityType: 'ad', entityId: OWN, action: 'placeOwnAd', actorUid: 'admin', at: serverTimestamp(), bookId: BOOK });
    await assertFails(noCount.commit());
    // A locked book takes no placements.
    await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, 'locked').commit());
    await assertFails(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, OWN, 'admin', actor('admin')).commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, 'open').commit());
    // Not-approved ads are never placed, even by their admin owner.
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'ads', 'sub'), {
        title: 'sub', sizeId: 'full', status: 'submitted', createdBy: 'admin', createdByType: 'member', submissionCount: 1,
      });
    });
    await assertFails(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, 'sub', 'admin', actor('admin')).commit());
    // An admin cannot use an own-ad audit to place someone else's ad this way either.
    await assertFails(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, 'sub', 'alice', actor('admin')).commit());
    // A second book cannot take an ad that is already placed.
    await newBook('b2');
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, OWN, 'admin', actor('admin')).commit());
    await assertFails(placeAdBatch(db('admin'), { id: 'b2', adIds: [] }, OWN, 'admin', actor('admin')).commit());
  });

  it('an admin removes their own ad: allowed with the audit doc, bookId cleared, count -1; denied without', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    await seedApprovedAd('other', 'bob');
    await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: [] }, 'other', 'bob').commit());
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: ['other'] }, OWN, 'admin', actor('admin')).commit());
    const book = { id: BOOK, adIds: ['other', OWN] };
    await assertFails(unplaceAdBatch(db('admin'), book, OWN, 'admin').commit());
    await assertFails(rawOwnAction('admin', 'remove', { adIds: ['other'], audit: null }).commit());
    await assertFails(rawOwnAction('admin', 'remove', { adIds: ['other'], audit: { action: 'placeOwnAd' } }).commit());
    await assertFails(rawOwnAction('admin', 'remove', { adIds: ['other'], audit: { bookId: 'other' } }).commit());
    // Book-only removal (bookId left stale) is still refused.
    await assertFails(updateDoc(doc(db('admin'), 'adBooks', BOOK), { adIds: ['other'], 'ownerCounts.admin': increment(-1) }));
    await assertSucceeds(unplaceAdBatch(db('admin'), book, OWN, 'admin', actor('admin')).commit());
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: ['other'], ownerCounts: { admin: 0, bob: 1 } });
    expect((await getAd(OWN))['bookId']).toBeUndefined();
    const removal = (await audits()).find((a) => a['action'] === 'removeOwnAd');
    expect(removal).toMatchObject({ entityId: OWN, actorUid: 'admin', bookId: BOOK });
  });

  it('removal keeps exactly one ad out and the rest in order (an audit does not widen it)', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    await seedApprovedAd('a', 'bob');
    await seedApprovedAd('c', 'bob');
    await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: [] }, 'a', 'bob').commit());
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: ['a'] }, OWN, 'admin', actor('admin')).commit());
    await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: ['a', OWN] }, 'c', 'bob').commit());
    // Removing own ad while also reordering the rest, or removing two, is refused.
    await assertFails(rawOwnAction('admin', 'remove', { adIds: ['c', 'a'] }).commit());
    await assertFails(rawOwnAction('admin', 'remove', { adIds: ['a'] }).commit());
    await assertSucceeds(unplaceAdBatch(db('admin'), { id: BOOK, adIds: ['a', OWN, 'c'] }, OWN, 'admin', actor('admin')).commit());
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: ['a', 'c'] });
  });

  it('an admin who owns an ad in a book reorders it with an audit; without it, or with a bad one, is refused', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    await seedApprovedAd('a', 'bob');
    await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: [] }, 'a', 'bob').commit());
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: ['a'] }, OWN, 'admin', actor('admin')).commit());
    const fs = db('admin');
    const move = { adId: OWN, fromIndex: 1, toIndex: 0 };
    await assertFails(reorderBookBatch(fs, BOOK, [OWN, 'a']).commit());
    // Wrong move details, wrong actor, wrong action.
    await assertFails(reorderBookBatch(fs, BOOK, [OWN, 'a'], { actor: actor('admin'), move: { ...move, fromIndex: 0 } }).commit());
    await assertFails(reorderBookBatch(fs, BOOK, [OWN, 'a'], { actor: actor('admin'), move: { ...move, toIndex: 1 } }).commit());
    await assertFails(reorderBookBatch(fs, BOOK, [OWN, 'a'], { actor: actor('admin'), move: { ...move, adId: 'a' } }).commit());
    await assertFails(reorderBookBatch(fs, BOOK, [OWN, 'a'], { actor: actor('admin2'), move }).commit());
    // An audit-looking write that is not a reorder (ids or counts changed) is refused.
    await assertFails(reorderBookBatch(fs, BOOK, [OWN], { actor: actor('admin'), move }).commit());
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: ['a', OWN] });
    await assertSucceeds(reorderBookBatch(fs, BOOK, [OWN, 'a'], { actor: actor('admin'), move }).commit());
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: [OWN, 'a'] });
    const log = (await audits()).filter((a) => a['action'] === 'moveAd');
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ entityType: 'adBook', entityId: BOOK, adId: OWN, fromIndex: 1, toIndex: 0, actorUid: 'admin' });
    // A locked book can't be reordered, audit or not.
    await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, 'locked').commit());
    await assertFails(
      reorderBookBatch(fs, BOOK, ['a', OWN], { actor: actor('admin'), move: { adId: OWN, fromIndex: 0, toIndex: 1 } }).commit()
    );
  });

  it('an admin with no ad in the book reorders without an audit (unchanged), and cannot forge a move audit', async () => {
    await newBook();
    await seedApprovedAd('a', 'bob');
    await seedApprovedAd('c', 'bob');
    await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: [] }, 'a', 'bob').commit());
    await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: ['a'] }, 'c', 'bob').commit());
    await assertSucceeds(reorderBookBatch(db('admin'), BOOK, ['c', 'a']).commit());
    // A moveAd audit is only valid for someone who owns an ad in the book.
    await assertFails(
      reorderBookBatch(db('admin'), BOOK, ['a', 'c'], { actor: actor('admin'), move: { adId: 'a', fromIndex: 1, toIndex: 0 } }).commit()
    );
  });

  it('undo review of your own ad still waits until it is out of the book (self-undo rule unchanged)', async () => {
    await newBook();
    await assertSucceeds(create('admin'));
    await assertSucceeds(submit('admin', 1));
    await assertSucceeds(selfApproveAdBatch(db('admin'), { id: AD, title: 't' }, actor('admin'), 'Deadline', ['admin2']).batch.commit());
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, AD, 'admin', actor('admin')).commit());
    const book = { id: BOOK, adIds: [AD] };
    await assertFails(undoReviewBatch(db('admin'), await ad(), actor('admin'), 'Wrong version', book).batch.commit());
    await assertSucceeds(unplaceAdBatch(db('admin'), book, AD, 'admin', actor('admin')).commit());
    await assertSucceeds(undoReviewBatch(db('admin'), await ad(), actor('admin'), 'Wrong version').batch.commit());
    expect(await adDoc()).toMatchObject({ status: 'submitted' });
  });

  it('a non-admin approver who owns an approved ad is denied placing, removing, and reordering', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'approver');
    await seedApprovedAd('a', 'bob');
    await assertSucceeds(placeAdBatch(db('approver2'), { id: BOOK, adIds: [] }, 'a', 'bob').commit());
    // Place: plain and with an audit-shaped batch.
    await assertFails(placeAdBatch(db('approver'), { id: BOOK, adIds: ['a'] }, OWN, 'approver').commit());
    await assertFails(placeAdBatch(db('approver'), { id: BOOK, adIds: ['a'] }, OWN, 'approver', actor('approver')).commit());
    await assertFails(rawOwnAction('approver', 'place', { adIds: ['a', OWN] }).commit());
    // Placed by someone else: the owner can't remove it or reorder the book, audited or not.
    await assertSucceeds(placeAdBatch(db('approver2'), { id: BOOK, adIds: ['a'] }, OWN, 'approver').commit());
    const book = { id: BOOK, adIds: ['a', OWN] };
    await assertFails(unplaceAdBatch(db('approver'), book, OWN, 'approver').commit());
    await assertFails(unplaceAdBatch(db('approver'), book, OWN, 'approver', actor('approver')).commit());
    await assertFails(reorderBookBatch(db('approver'), BOOK, [OWN, 'a']).commit());
    await assertFails(
      reorderBookBatch(db('approver'), BOOK, [OWN, 'a'], { actor: actor('approver'), move: { adId: OWN, fromIndex: 1, toIndex: 0 } }).commit()
    );
    expect(await bookDoc(BOOK)).toMatchObject({ adIds: ['a', OWN] });
    expect(await audits()).toHaveLength(0);
    // A non-admin approver who also owns an ad cannot write audits directly.
    await assertFails(
      setDoc(doc(db('approver'), 'audits', 'x1'), {
        entityType: 'ad', entityId: OWN, action: 'placeOwnAd', actorUid: 'approver', at: serverTimestamp(), bookId: BOOK,
      })
    );
  });

  it('a plain member-owned approved ad is never placed or removed by its owner', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'alice');
    await assertFails(placeAdBatch(db('alice'), { id: BOOK, adIds: [] }, OWN, 'alice').commit());
    await assertFails(placeAdBatch(db('alice'), { id: BOOK, adIds: [] }, OWN, 'alice', actor('alice')).commit());
  });

  it('audit docs are immutable and only admins read them', async () => {
    await newBook();
    await seedOwnApproved(OWN, 'admin');
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: [] }, OWN, 'admin', actor('admin')).commit());
    const id = (await adDoc2(OWN))['lastAuditId'] as string;
    await assertSucceeds(getDoc(doc(db('admin2'), 'audits', id)));
    await assertFails(getDoc(doc(db('approver'), 'audits', id)));
    await assertFails(updateDoc(doc(db('admin'), 'audits', id), { bookId: 'x' }));
    await assertFails(deleteDoc(doc(db('admin'), 'audits', id)));
  });
});


describe('#52 / #53: audited reorders describe the whole change; adBooks.lastAuditId is pinned', () => {
  const BOOK = 'b1';
  const OWN = 'own';
  const ORDER = ['x', 'y', 'z', OWN];

  async function setup(): Promise<void> {
    await assertSucceeds(createBookBatch(db('approver'), BOOK, actor('approver'), { title: 'Convention', eventName: 'DoF' }).commit());
    for (const id of ['x', 'y', 'z']) await seedApprovedAd(id, 'bob');
    await seedApprovedAd(OWN, 'admin');
    let ids: string[] = [];
    for (const id of ['x', 'y', 'z']) {
      await assertSucceeds(placeAdBatch(db('approver'), { id: BOOK, adIds: ids }, id, 'bob').commit());
      ids = [...ids, id];
    }
    await assertSucceeds(placeAdBatch(db('admin'), { id: BOOK, adIds: ids }, OWN, 'admin', actor('admin')).commit());
    expect((await bookDoc(BOOK))['adIds']).toEqual(ORDER);
  }

  /** A reorder batch built by hand: new order, a moveAd audit (fields overridable), optional book fields. */
  function rawMove(
    uid: string,
    adIds: string[],
    audit: Record<string, unknown> | null,
    bookExtra: Record<string, unknown> = {}
  ) {
    const fs = db(uid);
    const ref = doc(collection(fs, 'audits'));
    const b = writeBatch(fs);
    b.update(doc(fs, 'adBooks', BOOK), {
      adIds,
      ...(audit ? { lastAuditId: ref.id } : {}),
      updatedAt: serverTimestamp(),
      ...bookExtra,
    });
    if (audit) {
      b.set(ref, {
        entityType: 'adBook', entityId: BOOK, action: 'moveAd', actorUid: uid, actorName: uid,
        at: serverTimestamp(), ...audit,
      });
    }
    return b;
  }

  const m = (adId: string, fromIndex: number, toIndex: number) => ({ adId, fromIndex, toIndex });
  const lastAudit = async () => (await bookDoc(BOOK))['lastAuditId'];

  it('#52 probe 1: own ad moved from page 4 to page 1 with an audit naming another ad is denied', async () => {
    await setup();
    await assertFails(rawMove('admin', [OWN, 'x', 'y', 'z'], m('x', 0, 1)).commit());
    expect((await bookDoc(BOOK))['adIds']).toEqual(ORDER);
  });

  it('#52 probe 2: a full reshuffle with a one-move audit is denied', async () => {
    await setup();
    await assertSucceeds(reorderBookBatch(db('admin'), BOOK, [OWN, 'x', 'y', 'z'], { actor: actor('admin'), move: m(OWN, 3, 0) }).commit());
    await assertFails(rawMove('admin', ['z', OWN, 'x', 'y'], m(OWN, 0, 1)).commit());
    await assertFails(rawMove('admin', ['z', 'y', 'x', OWN], m(OWN, 0, 3)).commit());
    expect((await bookDoc(BOOK))['adIds']).toEqual([OWN, 'x', 'y', 'z']);
  });

  it('#52: a mismatched from/to or the wrong adId in the audit is denied', async () => {
    await setup();
    const moved = [OWN, 'x', 'y', 'z'];
    await assertFails(rawMove('admin', moved, m(OWN, 3, 1)).commit()); // wrong toIndex
    await assertFails(rawMove('admin', moved, m(OWN, 2, 0)).commit()); // wrong fromIndex (z is at 2)
    await assertFails(rawMove('admin', moved, m(OWN, 0, 3)).commit()); // from and to swapped
    await assertFails(rawMove('admin', moved, m('z', 2, 0)).commit()); // another ad, real indexes
    await assertFails(rawMove('admin', moved, m('missing', 3, 0)).commit()); // an ad not in the book
    await assertFails(rawMove('admin', moved, m(OWN, 3, 3)).commit()); // no-op audit
    await assertFails(rawMove('admin', moved, m(OWN, 3, -1)).commit());
    await assertFails(rawMove('admin', moved, m(OWN, -1, 0)).commit());
    await assertFails(rawMove('admin', ORDER, m(OWN, 3, 4)).commit());
    // Swapping two other ads with an audit that claims the admin's own ad moved is denied.
    await assertFails(rawMove('admin', ['y', 'x', 'z', OWN], m(OWN, 3, 2)).commit());
    expect((await bookDoc(BOOK))['adIds']).toEqual(ORDER);
    expect(await lastAudit()).toBeUndefined();
  });

  it('#52: a non-admin approver cannot use a matching moveAd audit', async () => {
    await setup();
    await assertFails(rawMove('approver', [OWN, 'x', 'y', 'z'], m(OWN, 3, 0)).commit());
    await assertFails(rawMove('approver', ['y', 'x', 'z', OWN], m('x', 0, 1)).commit());
  });

  it('#52 valid: a correct audited move passes, near or far, up or down, of the own ad or another', async () => {
    await setup();
    const fs = db('admin');
    const go = (ids: string[], mv: ReturnType<typeof m>) =>
      assertSucceeds(reorderBookBatch(fs, BOOK, ids, { actor: actor('admin'), move: mv }).commit());
    await go([OWN, 'x', 'y', 'z'], m(OWN, 3, 0)); // far up
    await go(['x', OWN, 'y', 'z'], m('x', 1, 0)); // another ad
    await go(['x', 'y', 'z', OWN], m(OWN, 1, 3)); // far down
    await go(['x', 'y', OWN, 'z'], m(OWN, 3, 2)); // one step up
    await go(['x', 'y', 'z', OWN], m(OWN, 2, 3)); // one step down
    expect((await bookDoc(BOOK))['adIds']).toEqual(ORDER);
    expect(await lastAudit()).toBeDefined();
  });

  it('#52: an admin with no ad in the book still reorders without an audit; the book fields stay pinned', async () => {
    await setup();
    await assertSucceeds(reorderBookBatch(db('admin2'), BOOK, ['y', 'z', 'x', OWN]).commit());
    await assertSucceeds(reorderBookBatch(db('approver2'), BOOK, [OWN, 'z', 'x', 'y']).commit());
    expect(await lastAudit()).toBeUndefined();
  });

  it('#53: a book editor cannot set or clear lastAuditId without an audit, on open, locked or printed books', async () => {
    await setup();
    // Give the book a real link first, so clearing it is a real change.
    await assertSucceeds(reorderBookBatch(db('admin'), BOOK, [OWN, 'x', 'y', 'z'], { actor: actor('admin'), move: m(OWN, 3, 0) }).commit());
    const link = await lastAudit();
    expect(typeof link).toBe('string');
    for (const uid of ['approver', 'admin', 'admin2', 'natAdmin']) {
      const ref = doc(db(uid), 'adBooks', BOOK);
      await assertFails(updateDoc(ref, { lastAuditId: 'forged-link' }));
      await assertFails(updateDoc(ref, { lastAuditId: deleteField() }));
    }
    // Reorder (by an editor with no own ad) cannot smuggle a lastAuditId in either.
    await assertFails(updateDoc(doc(db('approver2'), 'adBooks', BOOK), { adIds: ['x', OWN, 'y', 'z'], lastAuditId: 'forged-link' }));
    await assertFails(updateDoc(doc(db('approver2'), 'adBooks', BOOK), { adIds: ['x', OWN, 'y', 'z'], lastAuditId: deleteField() }));
    // Neither can a status change.
    await assertFails(updateDoc(doc(db('approver'), 'adBooks', BOOK), { status: 'locked', lastAuditId: 'forged-link' }));
    for (const status of ['locked', 'printed'] as const) {
      await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, status).commit());
      for (const uid of ['approver', 'admin']) {
        const ref = doc(db(uid), 'adBooks', BOOK);
        await assertFails(updateDoc(ref, { lastAuditId: 'forged-link' }));
        await assertFails(updateDoc(ref, { lastAuditId: deleteField() }));
        await assertFails(updateDoc(ref, { status: 'open', lastAuditId: 'forged-link' }));
      }
      // An audited move is denied on a frozen book too.
      await assertFails(rawMove('admin', ['x', OWN, 'y', 'z'], m(OWN, 0, 1)).commit());
      await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, 'open').commit());
    }
    expect(await lastAudit()).toBe(link);
  });

  it('#53: an audited move cannot be undone or rewritten later without a new audit; a real link survives status changes', async () => {
    await setup();
    await assertSucceeds(reorderBookBatch(db('admin'), BOOK, [OWN, 'x', 'y', 'z'], { actor: actor('admin'), move: m(OWN, 3, 0) }).commit());
    const link = await lastAudit();
    expect(typeof link).toBe('string');
    await assertFails(updateDoc(doc(db('approver'), 'adBooks', BOOK), { lastAuditId: deleteField() }));
    await assertFails(updateDoc(doc(db('admin'), 'adBooks', BOOK), { lastAuditId: 'other' }));
    // Reusing the old audit id for another move is denied (it must be fresh).
    await assertFails(updateDoc(doc(db('admin'), 'adBooks', BOOK), { adIds: ['x', OWN, 'y', 'z'], lastAuditId: link }));
    await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, 'locked').commit());
    await assertSucceeds(setBookStatusBatch(db('approver'), BOOK, 'open').commit());
    expect(await lastAudit()).toBe(link);
    // The next audited move writes a new link.
    await assertSucceeds(reorderBookBatch(db('admin'), BOOK, ['x', OWN, 'y', 'z'], { actor: actor('admin'), move: m(OWN, 0, 1) }).commit());
    expect(await lastAudit()).not.toBe(link);
  });

  it('#53: new books cannot start with a lastAuditId', async () => {
    await assertFails(setDoc(doc(db('approver'), 'adBooks', 'b9'), { title: 't', status: 'open', adIds: [], ownerCounts: {}, lastAuditId: 'x' }));
    await assertSucceeds(setDoc(doc(db('approver'), 'adBooks', 'b9'), { title: 't', status: 'open', adIds: [], ownerCounts: {} }));
  });
});

describe('#4 nobody changes their own roles or status', () => {
  it('a member cannot raise their own roles or status; an admin cannot change their own', async () => {
    await assertFails(updateDoc(doc(db('alice'), 'users', 'alice'), { roles: ['member', 'adBookApprover'] }));
    await assertFails(updateDoc(doc(db('alice'), 'users', 'alice'), { status: 'suspended' }));
    await assertFails(updateDoc(doc(db('admin'), 'users', 'admin'), { roles: ['member'] }));
    await assertFails(updateDoc(doc(db('admin'), 'users', 'admin'), { status: 'suspended' }));
    await assertFails(deleteDoc(doc(db('admin'), 'users', 'admin')));
  });
});

