import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG } from '../defaultCatalog';
import { cloneCatalog } from '../scheduleUtils';

const firestoreMocks = vi.hoisted(() => ({
  addDoc: vi.fn(),
  collection: vi.fn((_db, name: string) => ({ __collection: name })),
  deleteDoc: vi.fn(),
  doc: vi.fn((_db, col: string, id: string) => ({ __doc: `${col}/${id}` })),
  getDocs: vi.fn(),
  orderBy: vi.fn((field: string, dir: string) => ({ field, dir })),
  query: vi.fn((col, ord) => ({ col, ord })),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  updateDoc: vi.fn(),
  fromMillis: vi.fn((ms: number) => ({ __tsMs: ms })),
}));

vi.mock('firebase/auth', () => ({
  getAuth: vi.fn(() => ({})),
  onAuthStateChanged: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  Timestamp: { fromMillis: firestoreMocks.fromMillis },
  addDoc: firestoreMocks.addDoc,
  collection: firestoreMocks.collection,
  deleteDoc: firestoreMocks.deleteDoc,
  doc: firestoreMocks.doc,
  getDocs: firestoreMocks.getDocs,
  orderBy: firestoreMocks.orderBy,
  query: firestoreMocks.query,
  serverTimestamp: firestoreMocks.serverTimestamp,
  updateDoc: firestoreMocks.updateDoc,
}));

vi.mock('../firebase', () => ({
  db: { __mockDb: true },
  firebaseApp: {},
  mapFirestoreDocToAnnouncement: vi.fn((id: string, data: Record<string, unknown>) => ({
    id,
    kind: data.kind ?? 'custom_info',
    startDate: data.startDate ?? '',
    endDate: data.endDate ?? '',
    redirectToDistributor: Boolean(data.redirectToDistributor),
    announceDaysBefore: Number(data.announceDaysBefore ?? 0),
    distributorState: data.distributorState ?? '',
    style: data.style ?? 'info',
    title: data.title ?? '',
    message: data.message ?? '',
    startsAtMs: 1000,
    endsAtMs: 2000,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    createdByUid: 'u1',
  })),
}));

import {
  createAnnouncementAdmin,
  createCatalogReleaseAdmin,
  deleteAnnouncementAdmin,
  deleteCatalogReleaseAdmin,
  fetchAllAnnouncementsAdmin,
  fetchAllCatalogReleasesAdmin,
  updateAnnouncementAdmin,
  updateReleaseStatusOrScheduleAdmin,
} from '../firebaseAdmin';
import type { AnnouncementRecord, CatalogReleaseRecord } from '../types';

describe('firebaseAdmin service functions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.getDocs.mockResolvedValue({ docs: [] });
    firestoreMocks.addDoc.mockResolvedValue({ id: 'new-doc-id' });
    firestoreMocks.updateDoc.mockResolvedValue(undefined);
    firestoreMocks.deleteDoc.mockResolvedValue(undefined);
  });

  it('fetches and sanitizes catalog releases from Firestore', async () => {
    firestoreMocks.getDocs.mockResolvedValueOnce({
      docs: [
        {
          id: 'rel-1',
          data: () => ({
            versionNumber: 2,
            status: 'published',
            effectiveAt: { toMillis: () => 5000 },
            createdAt: { toMillis: () => 4000 },
            updatedAt: { toMillis: () => 4500 },
            createdByUid: 'admin-1',
            changeSummary: 'Test v2',
            restoredFromVersion: 0,
            catalog: { ...cloneCatalog(DEFAULT_CATALOG), legacyField: 'drop-me' },
          }),
        },
      ],
    });

    const releases = await fetchAllCatalogReleasesAdmin();
    expect(releases).toHaveLength(1);
    expect(releases[0].id).toBe('rel-1');
    expect(releases[0].versionNumber).toBe(2);
    expect(releases[0].effectiveAtMs).toBe(5000);
    expect((releases[0].catalog as unknown as Record<string, unknown>).legacyField).toBeUndefined();
  });

  it('throws validation error when creating release with invalid catalog', async () => {
    const invalid = cloneCatalog(DEFAULT_CATALOG);
    invalid.pizzas = [];

    await expect(
      createCatalogReleaseAdmin({
        catalog: invalid,
        nextVersionNumber: 2,
        effectiveAtMs: Date.now(),
        changeSummary: 'Bad',
        userUid: 'u1',
      })
    ).rejects.toThrow(/pizzas/i);
    expect(firestoreMocks.addDoc).not.toHaveBeenCalled();
  });

  it('creates release, truncates summary to 300 chars, and ignores prune errors', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    firestoreMocks.getDocs.mockRejectedValueOnce(new Error('Permission denied on prune'));

    const id = await createCatalogReleaseAdmin({
      catalog: DEFAULT_CATALOG,
      nextVersionNumber: 3,
      effectiveAtMs: 123456789,
      changeSummary: 'A'.repeat(400),
      restoredFromVersion: 1,
      userUid: 'admin-uid',
    });

    expect(id).toBe('new-doc-id');
    const writtenPayload = firestoreMocks.addDoc.mock.calls[0][1];
    expect(writtenPayload.versionNumber).toBe(3);
    expect(writtenPayload.changeSummary).toHaveLength(300);
    expect(writtenPayload.restoredFromVersion).toBe(1);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('updates release status with or without newEffectiveAtMs and deletes release', async () => {
    const rel: CatalogReleaseRecord = {
      id: 'rel-9',
      versionNumber: 9,
      status: 'published',
      effectiveAtMs: 99999,
      createdAtMs: 1000,
      updatedAtMs: 1000,
      createdByUid: 'u1',
      changeSummary: 'v9',
      restoredFromVersion: 0,
      catalog: DEFAULT_CATALOG,
    };

    await updateReleaseStatusOrScheduleAdmin({ release: rel, newStatus: 'cancelled' });
    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { __doc: 'dev_catalog_releases/rel-9' },
      expect.objectContaining({ status: 'cancelled' })
    );

    await updateReleaseStatusOrScheduleAdmin({
      release: rel,
      newStatus: 'published',
      newEffectiveAtMs: 222222,
    });
    expect(firestoreMocks.updateDoc).toHaveBeenLastCalledWith(
      { __doc: 'dev_catalog_releases/rel-9' },
      expect.objectContaining({ status: 'published', effectiveAt: { __tsMs: 222222 } })
    );

    await deleteCatalogReleaseAdmin('rel-9');
    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({ __doc: 'dev_catalog_releases/rel-9' });
  });

  it('fetches announcements and filters out malformed records missing dates', async () => {
    firestoreMocks.getDocs.mockResolvedValueOnce({
      docs: [
        { id: 'ok', data: () => ({ startDate: '2026-12-14', endDate: '2026-12-15' }) },
        { id: 'bad', data: () => ({ startDate: '', endDate: '' }) },
      ],
    });
    const list = await fetchAllAnnouncementsAdmin();
    expect(list.map((a) => a.id)).toEqual(['ok']);
  });

  it('creates, updates, and deletes announcements with validation and payload sanitization', async () => {
    await expect(
      createAnnouncementAdmin(
        {
          kind: 'custom_info',
          startDate: '2026-12-20',
          endDate: '2026-12-18',
          redirectToDistributor: false,
          announceDaysBefore: 0,
          distributorState: '',
          style: 'info',
          title: 'Test',
          message: 'Msg',
        },
        'u1'
      )
    ).rejects.toThrow(/date de fin/i);

    const id = await createAnnouncementAdmin(
      {
        kind: 'closure',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        redirectToDistributor: true,
        announceDaysBefore: 4,
        distributorState: 'maintenance', // should be stripped for closure
        style: 'highlight', // should be reset to 'info' for closure
        title: 'Ignored',
        message: 'Ignored',
      },
      'u1'
    );
    expect(id).toBe('new-doc-id');
    const payload = firestoreMocks.addDoc.mock.calls[0][1];
    expect(payload.distributorState).toBe('');
    expect(payload.title).toBe('');
    expect(payload.redirectToDistributor).toBe(true);

    const existing: AnnouncementRecord = {
      id: 'ann-1',
      kind: 'custom_info',
      startDate: '2026-12-14',
      endDate: '2026-12-15',
      redirectToDistributor: false,
      announceDaysBefore: 0,
      distributorState: '',
      style: 'info',
      title: 'Old',
      message: 'Old msg',
      startsAtMs: 1,
      endsAtMs: 2,
      createdAtMs: 1,
      updatedAtMs: 1,
      createdByUid: 'u1',
    };
    await updateAnnouncementAdmin(existing, {
      kind: 'custom_info',
      startDate: '2026-12-14',
      endDate: '2026-12-16',
      redirectToDistributor: false,
      announceDaysBefore: 0,
      distributorState: '',
      style: 'warning',
      title: '  Nouveau titre  ',
      message: '  Nouveau message  ',
    });
    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { __doc: 'dev_announcements/ann-1' },
      expect.objectContaining({ title: 'Nouveau titre', message: 'Nouveau message', style: 'warning' })
    );

    await deleteAnnouncementAdmin('ann-1');
    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({ __doc: 'dev_announcements/ann-1' });
  });
});
