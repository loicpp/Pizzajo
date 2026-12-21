import {
  getAuth,
  connectAuthEmulator,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { MAX_BACKUPS_TO_KEEP, selectBackupsToPrune } from './catalogDiff';
import { db, firebaseApp, mapFirestoreDocToAnnouncement } from './firebase';
import { announcementsCollection, releasesCollection } from './environment';
import { computeEffectiveWindowMs } from './statusEngine';
import type {
  AnnouncementInput,
  AnnouncementRecord,
  CatalogData,
  CatalogReleaseRecord,
  ReleaseStatus,
} from './types';
import {
  sanitizeCatalogData,
  validateAnnouncementInput,
  validateCatalogBeforeSave,
} from './validation';

export const auth = getAuth(firebaseApp);
if (import.meta.env.MODE === 'development') connectAuthEmulator(auth, window.location.origin);

export { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User };

export async function fetchAllCatalogReleasesAdmin(): Promise<CatalogReleaseRecord[]> {
  const q = query(collection(db, releasesCollection), orderBy('versionNumber', 'desc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const raw = d.data();
    const tsToMs = (val: unknown) =>
      val && typeof (val as Timestamp).toMillis === 'function'
        ? (val as Timestamp).toMillis()
        : Date.now();
    return {
      id: d.id,
      versionNumber: Number(raw.versionNumber ?? 1),
      status: raw.status as ReleaseStatus,
      effectiveAtMs: tsToMs(raw.effectiveAt),
      createdAtMs: tsToMs(raw.createdAt),
      updatedAtMs: tsToMs(raw.updatedAt),
      createdByUid: String(raw.createdByUid ?? ''),
      changeSummary: String(raw.changeSummary ?? ''),
      restoredFromVersion: Number(raw.restoredFromVersion ?? 0),
      catalog: sanitizeCatalogData(raw.catalog as CatalogData),
    };
  });
}

export async function createCatalogReleaseAdmin(params: {
  catalog: CatalogData;
  nextVersionNumber: number;
  effectiveAtMs: number;
  changeSummary: string;
  restoredFromVersion?: number;
  userUid: string;
}): Promise<string> {
  const cleanCatalog = sanitizeCatalogData(params.catalog);
  const validationError = validateCatalogBeforeSave(cleanCatalog);
  if (validationError) {
    throw new Error(validationError);
  }

  const effectiveTs = Timestamp.fromMillis(params.effectiveAtMs);
  const summary =
    params.changeSummary.trim().slice(0, 300) || `Mise à jour v${params.nextVersionNumber}`;

  const docRef = await addDoc(collection(db, releasesCollection), {
    versionNumber: Math.round(params.nextVersionNumber),
    status: 'published',
    effectiveAt: effectiveTs,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdByUid: params.userUid,
    changeSummary: summary,
    restoredFromVersion: Math.round(params.restoredFromVersion ?? 0),
    catalog: cleanCatalog,
  });

  try {
    await pruneExcessBackupsAdmin(MAX_BACKUPS_TO_KEEP);
  } catch (err) {
    console.warn('[PizzAJo] Nettoyage automatique des anciens backups ignoré :', err);
  }

  return docRef.id;
}

export async function updateReleaseStatusOrScheduleAdmin(params: {
  release: CatalogReleaseRecord;
  newStatus: ReleaseStatus;
  newEffectiveAtMs?: number;
}): Promise<void> {
  const { release, newStatus, newEffectiveAtMs } = params;
  if (newEffectiveAtMs !== undefined) {
    await updateDoc(doc(db, releasesCollection, release.id), {
      status: newStatus,
      effectiveAt: Timestamp.fromMillis(newEffectiveAtMs),
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(doc(db, releasesCollection, release.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function deleteCatalogReleaseAdmin(releaseId: string): Promise<void> {
  await deleteDoc(doc(db, releasesCollection, releaseId));
}

export async function pruneExcessBackupsAdmin(
  maxKeep: number = MAX_BACKUPS_TO_KEEP
): Promise<number> {
  const all = await fetchAllCatalogReleasesAdmin();
  const toDelete = selectBackupsToPrune(all, Date.now(), maxKeep);
  for (const oldRel of toDelete) {
    await deleteDoc(doc(db, releasesCollection, oldRel.id));
  }
  return toDelete.length;
}

export async function fetchAllAnnouncementsAdmin(): Promise<AnnouncementRecord[]> {
  const q = query(collection(db, announcementsCollection), orderBy('createdAt', 'desc'));
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => mapFirestoreDocToAnnouncement(d.id, d.data()))
    .filter((rec): rec is AnnouncementRecord => Boolean(rec?.startDate && rec.endDate));
}

function buildSanitizedAnnouncementPayload(input: AnnouncementInput) {
  const err = validateAnnouncementInput(input);
  if (err) throw new Error(err);

  const { startsAtMs, endsAtMs } = computeEffectiveWindowMs(input);

  return {
    kind: input.kind,
    startDate: input.startDate,
    endDate: input.endDate,
    redirectToDistributor: input.kind === 'closure' ? Boolean(input.redirectToDistributor) : false,
    announceDaysBefore:
      input.kind === 'closure' || input.kind === 'special_hours'
        ? Math.round(input.announceDaysBefore)
        : 0,
    distributorState:
      input.kind === 'distributor_state' ? input.distributorState : '',
    style: input.kind === 'custom_info' ? input.style : 'info',
    title:
      input.kind === 'custom_info' || input.kind === 'special_hours' ? input.title.trim() : '',
    message:
      input.kind === 'custom_info' || input.kind === 'special_hours' ? input.message.trim() : '',
    startsAt: Timestamp.fromMillis(startsAtMs),
    endsAt: Timestamp.fromMillis(endsAtMs),
  };
}

export async function createAnnouncementAdmin(
  input: AnnouncementInput,
  userUid: string
): Promise<string> {
  const payload = buildSanitizedAnnouncementPayload(input);

  const docRef = await addDoc(collection(db, announcementsCollection), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdByUid: userUid,
  });
  return docRef.id;
}

export async function updateAnnouncementAdmin(
  existing: AnnouncementRecord,
  input: AnnouncementInput
): Promise<void> {
  const payload = buildSanitizedAnnouncementPayload(input);

  // Ne pas réécrire createdAt ni createdByUid pour préserver les nanosecondes exactes du Timestamp original
  await updateDoc(doc(db, announcementsCollection, existing.id), {
    ...payload,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteAnnouncementAdmin(id: string): Promise<void> {
  await deleteDoc(doc(db, announcementsCollection, id));
}
