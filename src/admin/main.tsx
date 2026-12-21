import { StrictMode, useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { environmentLabel } from '../shared/environment';
import '../styles.css';
import {
  CalendarClock,
  Check,
  ExternalLink,
  History,
  Layers,
  LogOut,
  Megaphone,
  Pizza,
  RotateCcw,
  Send,
  Settings,
  UtensilsCrossed,
} from 'lucide-react';
import { BrandLogo } from '../shared/BrandLogo';
import { diffCatalogs } from '../shared/catalogDiff';
import { DEFAULT_CATALOG } from '../shared/defaultCatalog';
import {
  auth,
  createCatalogReleaseAdmin,
  fetchAllAnnouncementsAdmin,
  fetchAllCatalogReleasesAdmin,
  onAuthStateChanged,
  pruneExcessBackupsAdmin,
  signOut,
  type User,
} from '../shared/firebaseAdmin';
import { cloneCatalog } from '../shared/scheduleUtils';
import type {
  AnnouncementRecord,
  CatalogData,
  CatalogReleaseRecord,
} from '../shared/types';
import { AdminLogin } from './components/AdminLogin';
import { adminError, type AdminError } from './adminError';
import { AnnouncementsTab } from './components/AnnouncementsTab';
import { BackupsAndScheduleTab } from './components/BackupsAndScheduleTab';
import { CategoriesTab, IngredientsTab } from './components/CategoriesAndIngredientsTabs';
import { FrenchDateTimePicker } from './components/FrenchDateTimeInputs';
import { PizzasTab } from './components/PizzasTab';
import { SiteSettingsTab } from './components/SiteSettingsTab';

type AdminTabId =
  | 'announcements'
  | 'pizzas'
  | 'categories'
  | 'ingredients'
  | 'settings'
  | 'backups';

function defaultFutureTimestampMs(): number {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  return d.getTime();
}

export function AdminDashboard({ user }: { user: User }) {
  const [activeTab, setActiveTab] = useState<AdminTabId>('pizzas');
  const [releases, setReleases] = useState<CatalogReleaseRecord[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementRecord[]>([]);
  const [baseCatalog, setBaseCatalog] = useState<CatalogData>(() => cloneCatalog(DEFAULT_CATALOG));
  const [draftCatalog, setDraftCatalog] = useState<CatalogData>(() => cloneCatalog(DEFAULT_CATALOG));
  const [restoredFromVersion, setRestoredFromVersion] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<AdminError>(null);
  const [publishError, setPublishError] = useState<AdminError>(null);

  // Modale de publication / planification
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishMode, setPublishMode] = useState<'now' | 'scheduled'>('now');
  const [scheduledMs, setScheduledMs] = useState<number>(defaultFutureTimestampMs);
  const [customSummary, setCustomSummary] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadAllAdminData = useCallback(async (resetDraft = false) => {
    setLoadError(null);
    try {
      // Nettoie également les anciens backups si une modification programmée est entrée en vigueur entre-temps
      try {
        await pruneExcessBackupsAdmin();
      } catch (pruneErr) {
        console.warn('[PizzAJo] Nettoyage automatique des backups ignoré au chargement :', pruneErr);
      }
      const [rels, notices] = await Promise.all([
        fetchAllCatalogReleasesAdmin(),
        fetchAllAnnouncementsAdmin(),
      ]);
      setReleases(rels);
      setAnnouncements(notices);

      const nowMs = Date.now();
      const latestLive =
        rels
          .filter((r) => r.status === 'published' && r.effectiveAtMs <= nowMs)
          .sort((a, b) => b.effectiveAtMs - a.effectiveAtMs)[0] ?? null;

      const reference = latestLive ? cloneCatalog(latestLive.catalog) : cloneCatalog(DEFAULT_CATALOG);
      setBaseCatalog(reference);
      if (resetDraft) {
        setDraftCatalog(cloneCatalog(reference));
        setRestoredFromVersion(0);
      }
    } catch (err: unknown) {
      setLoadError(adminError(err, 'Impossible de charger les données.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllAdminData(true);
  }, [loadAllAdminData]);

  const diff = useMemo(() => diffCatalogs(baseCatalog, draftCatalog), [baseCatalog, draftCatalog]);
  const isInitialSeedNeeded = releases.length === 0;

  useEffect(() => {
    const hasPendingDraft = diff.hasChanges || restoredFromVersion > 0;
    if (!hasPendingDraft) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [diff.hasChanges, restoredFromVersion]);

  const nextVersionNumber = useMemo(
    () => releases.reduce((max, r) => Math.max(max, r.versionNumber), 0) + 1,
    [releases]
  );

  const openPublishDialog = (mode: 'now' | 'scheduled') => {
    setPublishError(null);
    setPublishMode(mode);
    setCustomSummary(
      isInitialSeedNeeded && !diff.hasChanges
        ? 'Initialisation du catalogue de référence v1'
        : restoredFromVersion > 0
        ? `Restauration de la sauvegarde v${restoredFromVersion}`
        : diff.autoSummary
    );
    setShowPublishModal(true);
  };

  const handleConfirmPublish = async () => {
    setPublishError(null);
    setPublishing(true);
    try {
      let effectiveAtMs = Date.now();
      if (publishMode === 'scheduled') {
        if (!Number.isFinite(scheduledMs) || scheduledMs <= Date.now()) {
          window.alert('Veuillez choisir une date et une heure futures pour une modification programmée.');
          setPublishing(false);
          return;
        }
        effectiveAtMs = scheduledMs;
      }

      await createCatalogReleaseAdmin({
        catalog: draftCatalog,
        nextVersionNumber,
        effectiveAtMs,
        changeSummary: customSummary,
        restoredFromVersion,
        userUid: user.uid,
      });

      setShowPublishModal(false);
      await loadAllAdminData(publishMode === 'now');
      setToast(
        publishMode === 'now'
          ? `Version v${nextVersionNumber} publiée en ligne et sauvegardée dans les backups !`
          : `Version v${nextVersionNumber} programmée pour le ${new Date(effectiveAtMs).toLocaleString('fr-FR')} !`
      );
      window.setTimeout(() => setToast(null), 5000);
    } catch (err: unknown) {
      setPublishError(adminError(err, 'Erreur lors de la publication.'));
    } finally {
      setPublishing(false);
    }
  };

  const activeAnnouncementsCount = announcements.filter(
    (a) => a.endsAtMs >= Date.now()
  ).length;

  return (
    <div className="min-h-screen flex flex-col pb-28">
      {/* Topbar Admin */}
      <header className="bg-[#141211] text-white border-b border-white/10 px-4 py-3">
        <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span className="rounded-full bg-red-600/25 border border-red-500/40 px-2.5 py-0.5 text-xs font-bold text-red-300">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <a
              href="../"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 font-semibold text-stone-200 hover:bg-white/20"
            >
              <span>Voir le site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <span className="hidden md:inline text-stone-400">{user.email}</span>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-3 py-1.5 font-semibold text-stone-300 hover:bg-stone-700 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      {/* Navigation par onglets */}
      <div className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-4 flex items-center gap-1 overflow-x-auto no-scrollbar py-2">
          {(
            [
              { id: 'pizzas', label: 'Pizzas & Prix', icon: Pizza },
              { id: 'announcements', label: `Messages Statut (${activeAnnouncementsCount})`, icon: Megaphone },
              { id: 'categories', label: 'Catégories', icon: Layers },
              { id: 'ingredients', label: 'Ingrédients', icon: UtensilsCrossed },
              { id: 'settings', label: 'Enseigne', icon: Settings },
              {
                id: 'backups',
                label: 'Planification & Backups',
                icon: History,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition ${
                  selected
                    ? 'bg-stone-900 text-white shadow-2xs'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Contenu principal */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        {toast && (
          <div className="mb-5 rounded-2xl bg-emerald-600 text-white px-4 py-3 text-sm font-bold shadow-md flex items-center gap-2">
            <Check className="h-5 w-5 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {loadError && (
          <div className="mb-5 rounded-2xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">
            {loadError}
          </div>
        )}

        {isInitialSeedNeeded && !loading && !loadError && (
          <div className="mb-5 rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-extrabold text-amber-950">
                Bienvenue ! Initialisez votre base Firestore avec la carte actuelle de La Pizz’à Jo
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Les 29 pizzas, 8 catégories, 37 ingrédients, horaires et le distributeur sont déjà pré-chargés. Enregistrez la version v1 pour activer l’historique de backups.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openPublishDialog('now')}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-amber-700 shrink-0"
            >
              Créer la sauvegarde initiale v1
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl bg-white border border-stone-200 p-12 text-center text-sm text-stone-500">
            Chargement de l’espace administrateur…
          </div>
        ) : (
          <>
            {activeTab === 'announcements' && (
              <AnnouncementsTab
                announcements={announcements}
                userUid={user.uid}
                onReload={() => loadAllAdminData(false)}
              />
            )}
            {activeTab === 'pizzas' && (
              <PizzasTab
                catalog={draftCatalog}
                baseCatalog={baseCatalog}
                onChange={(next) => {
                  setDraftCatalog(next);
                  setRestoredFromVersion(0);
                }}
              />
            )}
            {activeTab === 'categories' && (
              <CategoriesTab
                catalog={draftCatalog}
                baseCatalog={baseCatalog}
                onChange={(next) => {
                  setDraftCatalog(next);
                  setRestoredFromVersion(0);
                }}
              />
            )}
            {activeTab === 'ingredients' && (
              <IngredientsTab
                catalog={draftCatalog}
                baseCatalog={baseCatalog}
                onChange={(next) => {
                  setDraftCatalog(next);
                  setRestoredFromVersion(0);
                }}
              />
            )}
            {activeTab === 'settings' && (
              <SiteSettingsTab
                catalog={draftCatalog}
                baseCatalog={baseCatalog}
                onChange={(next) => {
                  setDraftCatalog(next);
                  setRestoredFromVersion(0);
                }}
              />
            )}
            {activeTab === 'backups' && (
              <BackupsAndScheduleTab
                releases={releases}
                currentBaseCatalog={baseCatalog}
                onLoadCatalogIntoDraft={(cat, ver) => {
                  setDraftCatalog(cat);
                  setRestoredFromVersion(ver);
                  setToast(
                    ver > 0
                      ? `Version v${ver} chargée dans le brouillon. Cliquez sur « Publier maintenant » ou « Programmer » ci-dessous pour valider la restauration.`
                      : 'Fichier chargé dans le brouillon.'
                  );
                }}
                onReloadReleases={() => loadAllAdminData(false)}
              />
            )}
          </>
        )}
      </main>

      {/* Barre permanente de publication immédiate / planifiée */}
      {(diff.hasChanges || restoredFromVersion > 0) && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-[#141211] text-white border-t border-red-500/40 px-4 py-3.5 shadow-2xl">
          <div className="mx-auto max-w-6xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-amber-300">
                {restoredFromVersion > 0
                  ? `Prêt à restaurer la sauvegarde v${restoredFromVersion} (${diff.totalChanges} différence(s) avec le site actuel)`
                  : `${diff.totalChanges} modification(s) en attente dans votre brouillon`}
              </p>
              <p className="text-xs text-stone-300 truncate">{diff.autoSummary}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Annuler les modifications non enregistrées du brouillon ?')) {
                    setDraftCatalog(cloneCatalog(baseCatalog));
                    setRestoredFromVersion(0);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-stone-200 hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Réinitialiser
              </button>

              <button
                type="button"
                onClick={() => openPublishDialog('scheduled')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs sm:text-sm font-extrabold text-stone-950 hover:bg-amber-400"
              >
                <CalendarClock className="h-4 w-4" />
                Programmer à date / heure
              </button>

              <button
                type="button"
                onClick={() => openPublishDialog('now')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs sm:text-sm font-extrabold text-white hover:bg-red-500"
              >
                <Send className="h-4 w-4" />
                Publier maintenant
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale de validation & planification */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl border border-stone-200 space-y-4">
            <h3 className="text-xl font-black text-stone-900">
              {publishMode === 'now'
                ? `Publier la version v${nextVersionNumber} maintenant`
                : `Programmer la version v${nextVersionNumber}`}
            </h3>

            {/* Choix Immédiat vs Date/Heure */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setPublishMode('now')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  publishMode === 'now' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600'
                }`}
              >
                Appliquer immédiatement
              </button>
              <button
                type="button"
                onClick={() => setPublishMode('scheduled')}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  publishMode === 'scheduled' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600'
                }`}
              >
                À une date & heure précises
              </button>
            </div>

            {publishMode === 'scheduled' && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4">
                <label className="block text-xs font-extrabold uppercase text-amber-900 mb-2">
                  Date et heure d’entrée en vigueur automatique (format 24h) *
                </label>
                <FrenchDateTimePicker valueMs={scheduledMs} onChangeMs={setScheduledMs} />
                <p className="text-xs text-amber-800 mt-2">
                  Jusqu’à cette date et cette heure exactes, les visiteurs continueront de voir la carte actuelle.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                Note de sauvegarde (affichée dans l’historique des backups) *
              </label>
              <input
                type="text"
                lang="fr"
                spellCheck={true}
                maxLength={280}
                value={customSummary}
                onChange={(e) => setCustomSummary(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
              />
            </div>

            {diff.entries.length > 0 && (
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 max-h-44 overflow-y-auto">
                <p className="text-xs font-extrabold uppercase text-stone-500 mb-2">
                  Récapitulatif des modifications ({diff.totalChanges})
                </p>
                <ul className="space-y-1 text-xs text-stone-700 list-disc pl-4">
                  {diff.entries.map((e, i) => (
                    <li key={i}>
                      <strong>{e.label}</strong>
                      {e.detail ? ` (${e.detail})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {publishError && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{publishError}</div>}
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="rounded-xl bg-stone-100 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-200"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handleConfirmPublish()}
                className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {publishing
                  ? 'Enregistrement…'
                  : publishMode === 'now'
                  ? 'Confirmer et publier'
                  : 'Confirmer la programmation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminRoot() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setCheckingAuth(false);
    });
    return () => unsub();
  }, []);

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#141211] flex items-center justify-center text-stone-400 text-sm">
        Vérification de la session sécurisée…
      </div>
    );
  }

  if (!user) {
    return <AdminLogin />;
  }

  return <AdminDashboard user={user} />;
}

const adminRootEl = document.getElementById('admin-root');
if (adminRootEl) {
  createRoot(adminRootEl).render(
    <StrictMode>
      <div className="flex min-h-dvh flex-col">
        {environmentLabel && <div className="bg-amber-300 text-center text-sm font-bold text-stone-900">{environmentLabel} — données de test</div>}
        <AdminRoot />
      </div>
    </StrictMode>
  );
}
