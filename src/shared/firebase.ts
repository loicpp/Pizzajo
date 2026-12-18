import { initializeApp } from 'firebase/app';
import {
  Timestamp,
  collection,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { DEFAULT_CATALOG } from './defaultCatalog';
import { announcementsCollection, releasesCollection } from './environment';
import type { AnnouncementRecord, CatalogData } from './types';
import { sanitizeCatalogData } from './validation';

export const firebaseConfig = {
  projectId: 'pizzajo-1c02b',
  appId: '1:638560947982:web:c97290cdd32369cc19515f',
  storageBucket: 'pizzajo-1c02b.firebasestorage.app',
  apiKey: 'AIzaSyAUQNoh9xQ8JM52E0_kQVu0FJC3PPfQq1Y',
  authDomain: 'pizzajo-1c02b.firebaseapp.com',
  messagingSenderId: '638560947982',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);

export function normalizeLoadedCatalog(rawCatalog: CatalogData): CatalogData {
  return sanitizeCatalogData(rawCatalog);
}

export async function fetchActivePublicCatalog(): Promise<{
  catalog: CatalogData;
  versionNumber: number | null;
  fromFallback: boolean;
}> {
  try {
    const nowTs = Timestamp.now();
    const q = query(
      collection(db, releasesCollection),
      where('status', '==', 'published'),
      where('effectiveAt', '<=', nowTs),
      orderBy('effectiveAt', 'desc'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { catalog: DEFAULT_CATALOG, versionNumber: null, fromFallback: true };
    }
    const data = snap.docs[0].data();
    return {
      catalog: sanitizeCatalogData(data.catalog as CatalogData),
      versionNumber: Number(data.versionNumber ?? 1),
      fromFallback: false,
    };
  } catch (err) {
    console.warn('[PizzAJo] Utilisation du catalogue embarqué par défaut :', err);
    return { catalog: DEFAULT_CATALOG, versionNumber: null, fromFallback: true };
  }
}

export function mapFirestoreDocToAnnouncement(
  id: string,
  raw: Record<string, unknown>
): AnnouncementRecord {
  const tsToMs = (val: unknown) =>
    val && typeof (val as Timestamp).toMillis === 'function'
      ? (val as Timestamp).toMillis()
      : Date.now();

  return {
    id,
    kind: (raw.kind as AnnouncementRecord['kind']) ?? 'custom_info',
    startDate: String(raw.startDate ?? ''),
    endDate: String(raw.endDate ?? ''),
    redirectToDistributor: Boolean(raw.redirectToDistributor),
    announceDaysBefore: Number(raw.announceDaysBefore ?? 0),
    distributorState: (raw.distributorState as AnnouncementRecord['distributorState']) ?? '',
    style: (raw.style as AnnouncementRecord['style']) ?? 'info',
    title: String(raw.title ?? ''),
    message: String(raw.message ?? ''),
    startsAtMs: tsToMs(raw.startsAt),
    endsAtMs: tsToMs(raw.endsAt),
    createdAtMs: tsToMs(raw.createdAt),
    updatedAtMs: tsToMs(raw.updatedAt),
    createdByUid: String(raw.createdByUid ?? ''),
  };
}

export async function fetchActiveAnnouncements(): Promise<AnnouncementRecord[]> {
  try {
    const nowMs = Date.now();
    const nowTs = Timestamp.fromMillis(nowMs);
    const q = query(
      collection(db, announcementsCollection),
      where('startsAt', '<=', nowTs),
      orderBy('startsAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    const results: AnnouncementRecord[] = [];
    for (const d of snap.docs) {
      const rec = mapFirestoreDocToAnnouncement(d.id, d.data());
      if (!rec.startDate || !rec.endDate || rec.endsAtMs < nowMs) continue;
      results.push(rec);
    }
    return results;
  } catch (err) {
    console.warn('[PizzAJo] Impossible de charger les annonces :', err);
    return [];
  }
}
