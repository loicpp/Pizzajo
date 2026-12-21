import { initializeApp } from 'firebase/app';
import {
  Timestamp,
  collection,
  connectFirestoreEmulator,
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

export const firebaseConfig = import.meta.env.VITE_FIREBASE_WEB;

export const firebaseApp = initializeApp(firebaseConfig);
export const db = getFirestore(firebaseApp);
if (import.meta.env.MODE === 'development') {
  connectFirestoreEmulator(db, window.location.hostname, Number(window.location.port));
}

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
): AnnouncementRecord | null {
  // Ne pas interpréter les anciennes annonces de réapprovisionnement comme des maintenances.
  if (raw.kind === 'distributor_state' && raw.distributorState !== 'maintenance') return null;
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
    distributorState: raw.kind === 'distributor_state' ? 'maintenance' : '',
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
      if (!rec?.startDate || !rec.endDate || rec.endsAtMs < nowMs) continue;
      results.push(rec);
    }
    return results;
  } catch (err) {
    console.warn('[PizzAJo] Impossible de charger les annonces :', err);
    return [];
  }
}
