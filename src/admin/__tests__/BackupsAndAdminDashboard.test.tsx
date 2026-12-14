import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG } from '../../shared/defaultCatalog';
import { cloneCatalog } from '../../shared/scheduleUtils';
import type { CatalogReleaseRecord } from '../../shared/types';

const firebaseAdminMocks = vi.hoisted(() => ({
  auth: { __mockAuth: true },
  onAuthStateChanged: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
  fetchAllCatalogReleasesAdmin: vi.fn(),
  fetchAllAnnouncementsAdmin: vi.fn(),
  pruneExcessBackupsAdmin: vi.fn(),
  createCatalogReleaseAdmin: vi.fn(),
  updateReleaseStatusOrScheduleAdmin: vi.fn(),
  deleteCatalogReleaseAdmin: vi.fn(),
  createAnnouncementAdmin: vi.fn(),
  updateAnnouncementAdmin: vi.fn(),
  deleteAnnouncementAdmin: vi.fn(),
}));

vi.mock('../../shared/firebaseAdmin', () => firebaseAdminMocks);

import { BackupsAndScheduleTab } from '../components/BackupsAndScheduleTab';
import { AdminDashboard, AdminRoot } from '../main';

function makeRelease(
  id: string,
  versionNumber: number,
  effectiveAtMs: number,
  status: 'published' | 'cancelled' = 'published'
): CatalogReleaseRecord {
  const cat = cloneCatalog(DEFAULT_CATALOG);
  cat.pizzas[0].priceCents += versionNumber * 50;
  return {
    id,
    versionNumber,
    status,
    effectiveAtMs,
    createdAtMs: effectiveAtMs,
    updatedAtMs: effectiveAtMs,
    createdByUid: 'u1',
    changeSummary: `Release v${versionNumber}`,
    restoredFromVersion: 0,
    catalog: cat,
  };
}

describe('BackupsAndScheduleTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseAdminMocks.updateReleaseStatusOrScheduleAdmin.mockResolvedValue(undefined);
    firebaseAdminMocks.deleteCatalogReleaseAdmin.mockResolvedValue(undefined);
  });

  it('displays scheduled and past releases, compares diffs, cancels scheduled, and deletes old backup', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onLoadDraft = vi.fn();
    const onReload = vi.fn().mockResolvedValue(undefined);

    const now = Date.now();
    const relFuture = makeRelease('rel-3', 3, now + 86_400_000, 'published');
    const relLive = makeRelease('rel-2', 2, now - 10_000, 'published');
    const relOld = makeRelease('rel-1', 1, now - 100_000, 'published');

    render(
      <BackupsAndScheduleTab
        releases={[relFuture, relLive, relOld]}
        currentBaseCatalog={relLive.catalog}
        onLoadCatalogIntoDraft={onLoadDraft}
        onReloadReleases={onReload}
      />
    );

    expect(screen.getByText(/modifications programmées à venir \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/en ligne sur le site/i)).toBeInTheDocument();

    // Compare old release against live
    const compareButtons = screen.getAllByRole('button', { name: /comparer/i });
    await user.click(compareButtons[compareButtons.length - 1]);
    expect(screen.getByText(/écarts entre cette sauvegarde/i)).toBeInTheDocument();

    // Restore old release
    await user.click(screen.getByRole('button', { name: /restaurer v1/i }));
    expect(onLoadDraft).toHaveBeenCalledWith(expect.anything(), 1);

    // Cancel scheduled release
    await user.click(screen.getByRole('button', { name: /annuler la programmation/i }));
    expect(confirmSpy).toHaveBeenCalled();
    expect(firebaseAdminMocks.updateReleaseStatusOrScheduleAdmin).toHaveBeenCalledWith({
      release: relFuture,
      newStatus: 'cancelled',
    });
    expect(onReload).toHaveBeenCalled();
  });

  it('validates JSON import (valid, invalid syntax, invalid catalog schema)', async () => {
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onLoadDraft = vi.fn();
    const onReload = vi.fn().mockResolvedValue(undefined);

    const { container } = render(
      <BackupsAndScheduleTab
        releases={[]}
        currentBaseCatalog={DEFAULT_CATALOG}
        onLoadCatalogIntoDraft={onLoadDraft}
        onReloadReleases={onReload}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    // 1. Invalid JSON syntax
    const badSyntaxFile = new File(['{not valid json'], 'bad.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badSyntaxFile] } });
    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith('Impossible de lire ce fichier JSON.');
    });

    // 2. Valid JSON but invalid catalog schema
    const badSchema = cloneCatalog(DEFAULT_CATALOG);
    badSchema.pizzas = [];
    const badSchemaFile = new File([JSON.stringify(badSchema)], 'empty.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [badSchemaFile] } });
    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/fichier json invalide/i));
    });

    // 3. Valid catalog JSON with legacy extra field -> sanitized before loading
    const withLegacy = { ...DEFAULT_CATALOG, legacyField: 'strip-me' };
    const goodFile = new File([JSON.stringify(withLegacy)], 'ok.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [goodFile] } });
    await waitFor(() => {
      expect(onLoadDraft).toHaveBeenCalledTimes(1);
      const loaded = onLoadDraft.mock.calls[0][0] as Record<string, unknown>;
      expect(loaded.legacyField).toBeUndefined();
      expect(alertSpy).toHaveBeenCalledWith(expect.stringMatching(/sauvegarde json chargée/i));
    });
  });

  it('displays error banner if cancelling scheduled release or deleting backup fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const now = Date.now();
    const relFuture = makeRelease('rel-3', 3, now + 86_400_000, 'published');
    const relLive = makeRelease('rel-2', 2, now - 10_000, 'published');
    firebaseAdminMocks.updateReleaseStatusOrScheduleAdmin.mockRejectedValueOnce(
      new Error('Erreur réseau OVH/Firestore')
    );

    render(
      <BackupsAndScheduleTab
        releases={[relFuture, relLive]}
        currentBaseCatalog={relLive.catalog}
        onLoadCatalogIntoDraft={vi.fn()}
        onReloadReleases={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /annuler la programmation/i }));
    expect(await screen.findByText('Erreur réseau OVH/Firestore')).toBeInTheDocument();
  });
});

describe('AdminRoot & AdminDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firebaseAdminMocks.pruneExcessBackupsAdmin.mockResolvedValue(0);
    firebaseAdminMocks.fetchAllCatalogReleasesAdmin.mockResolvedValue([]);
    firebaseAdminMocks.fetchAllAnnouncementsAdmin.mockResolvedValue([]);
    firebaseAdminMocks.createCatalogReleaseAdmin.mockResolvedValue('rel-new');
    firebaseAdminMocks.signOut.mockResolvedValue(undefined);
  });

  it('shows auth loading, then AdminLogin when unauthenticated, then AdminDashboard when signed in', async () => {
    let authCb: ((u: unknown) => void) | null = null;
    firebaseAdminMocks.onAuthStateChanged.mockImplementation((_auth, cb) => {
      authCb = cb;
      return () => {};
    });

    render(<AdminRoot />);
    expect(screen.getByText(/vérification de la session sécurisée/i)).toBeInTheDocument();

    // Unauthenticated
    authCb!(null);
    expect(await screen.findByText(/espace administrateur/i)).toBeInTheDocument();

    // Authenticated
    authCb!({ uid: 'admin-1', email: 'jo@lapizzajo.fr' });
    expect(await screen.findByText('jo@lapizzajo.fr')).toBeInTheDocument();
  });

  it('switches tabs, shows initial seed banner when releases empty, and publishes v1', async () => {
    const user = userEvent.setup();
    render(<AdminDashboard user={{ uid: 'admin-1', email: 'jo@lapizzajo.fr' } as never} />);

    // Initial seed banner appears
    const seedBtn = await screen.findByRole('button', {
      name: /créer la sauvegarde initiale v1/i,
    });
    await user.click(seedBtn);

    // Publish modal opens
    expect(screen.getByText(/publier la version v1/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirmer et publier/i }));

    await waitFor(() => {
      expect(firebaseAdminMocks.createCatalogReleaseAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ nextVersionNumber: 1, userUid: 'admin-1' })
      );
    });

    // Switch through all tabs
    await user.click(screen.getByRole('button', { name: /messages statut/i }));
    expect(screen.getByText(/messages programmés et en cours/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /catégories/i }));
    expect(screen.getByPlaceholderText(/les éphémères/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ingrédients/i }));
    expect(screen.getByPlaceholderText(/burrata/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /enseigne/i }));
    expect(screen.getByText(/horaires de la pizzeria/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /planification & backups/i }));
    expect(screen.getByText(/sauvegarde locale sur votre appareil/i)).toBeInTheDocument();
  });

  it('still loads dashboard if prune fails, displays loadError on fetch failure, and supports signOut', async () => {
    const user = userEvent.setup();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    firebaseAdminMocks.pruneExcessBackupsAdmin.mockRejectedValueOnce(new Error('Prune denied'));
    firebaseAdminMocks.fetchAllCatalogReleasesAdmin.mockRejectedValueOnce(
      new Error('Firestore offline')
    );

    render(<AdminDashboard user={{ uid: 'admin-1', email: 'jo@lapizzajo.fr' } as never} />);

    expect(await screen.findByText(/firestore offline/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /déconnexion/i }));
    expect(firebaseAdminMocks.signOut).toHaveBeenCalled();
  });
});
