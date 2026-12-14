import { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  History,
  RotateCcw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { diffCatalogs, MAX_BACKUPS_TO_KEEP } from '../../shared/catalogDiff';
import {
  deleteCatalogReleaseAdmin,
  updateReleaseStatusOrScheduleAdmin,
} from '../../shared/firebaseAdmin';
import { cloneCatalog } from '../../shared/scheduleUtils';
import type { CatalogData, CatalogReleaseRecord } from '../../shared/types';
import { sanitizeCatalogData, validateCatalogBeforeSave } from '../../shared/validation';

export function BackupsAndScheduleTab({
  releases,
  currentBaseCatalog,
  onLoadCatalogIntoDraft,
  onReloadReleases,
}: {
  releases: CatalogReleaseRecord[];
  currentBaseCatalog: CatalogData;
  onLoadCatalogIntoDraft: (catalog: CatalogData, restoredVersionNumber: number) => void;
  onReloadReleases: () => Promise<void>;
}) {
  const [inspectReleaseId, setInspectReleaseId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const nowMs = Date.now();
  const scheduledReleases = releases.filter(
    (r) => r.status === 'published' && r.effectiveAtMs > nowMs
  );
  const activeLiveRelease = releases
    .filter((r) => r.status === 'published' && r.effectiveAtMs <= nowMs)
    .sort((a, b) => b.effectiveAtMs - a.effectiveAtMs)[0];

  const handleCancelScheduled = async (rel: CatalogReleaseRecord) => {
    if (
      !window.confirm(
        `Annuler la mise à jour programmée v${rel.versionNumber} prévue le ${new Date(
          rel.effectiveAtMs
        ).toLocaleString('fr-FR')} ?`
      )
    ) {
      return;
    }
    setBusyId(rel.id);
    setActionError(null);
    try {
      await updateReleaseStatusOrScheduleAdmin({
        release: rel,
        newStatus: 'cancelled',
      });
      await onReloadReleases();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Erreur lors de l’annulation de la programmation.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleExportJson = (catalog: CatalogData, label: string) => {
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lapizzajo-backup-${label}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<CatalogData>;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.pizzas)) {
          window.alert('Fichier JSON invalide : structure de catalogue manquante.');
          return;
        }
        const sanitized = sanitizeCatalogData(parsed);
        const err = validateCatalogBeforeSave(sanitized);
        if (err) {
          window.alert(`Fichier JSON invalide : ${err}`);
          return;
        }
        onLoadCatalogIntoDraft(cloneCatalog(sanitized), 0);
        window.alert(
          'Sauvegarde JSON chargée dans votre brouillon ! Vérifiez l’aperçu des modifications en bas d’écran puis cliquez sur Publier.'
        );
      } catch {
        window.alert('Impossible de lire ce fichier JSON.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {actionError && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-700">
          {actionError}
        </div>
      )}
      {/* Export / Import local de secours */}
      <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-stone-900">
            Sauvegarde locale sur votre appareil (JSON)
          </h2>
          <p className="text-xs text-stone-500">
            En plus des backups automatiques conservés dans Cloud Firestore, vous pouvez télécharger ou réimporter un fichier complet.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExportJson(currentBaseCatalog, new Date().toISOString().slice(0, 10))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50"
          >
            <Download className="h-4 w-4" />
            Télécharger backup JSON
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-stone-800 cursor-pointer">
            <Upload className="h-4 w-4" />
            Importer un JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportJson(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Modifications programmées à venir */}
      <div className="rounded-2xl bg-white border border-stone-200 p-5">
        <h3 className="text-base font-extrabold text-stone-900 mb-3 flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-amber-600" />
          Modifications programmées à venir ({scheduledReleases.length})
        </h3>

        {scheduledReleases.length === 0 ? (
          <p className="text-sm text-stone-500">
            Aucune modification planifiée en attente. Lorsque vous modifiez des pizzas, catégories ou prix, choisissez « Programmer à une date/heure » dans la barre de publication.
          </p>
        ) : (
          <div className="space-y-3">
            {scheduledReleases.map((rel) => (
              <div
                key={rel.id}
                className="rounded-xl border border-amber-300 bg-amber-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-extrabold text-white">
                      v{rel.versionNumber} • Programmée
                    </span>
                    <span className="text-xs font-bold text-amber-900">
                      Entrée en vigueur automatique le{' '}
                      {new Date(rel.effectiveAtMs).toLocaleString('fr-FR', {
                        dateStyle: 'full',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-stone-800">{rel.changeSummary}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onLoadCatalogIntoDraft(cloneCatalog(rel.catalog), rel.versionNumber)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100"
                  >
                    Charger dans l’éditeur
                  </button>
                  <button
                    type="button"
                    disabled={busyId === rel.id}
                    onClick={() => void handleCancelScheduled(rel)}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Annuler la programmation
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Historique des Backups avec rotation automatique (max 3) */}
      <div className="rounded-2xl bg-white border border-stone-200 p-5">
        <div className="mb-4">
          <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
            <History className="h-5 w-5 text-stone-700" />
            Historique des Backups ({releases.length} / {MAX_BACKUPS_TO_KEEP} versions conservées)
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Conservation automatique des {MAX_BACKUPS_TO_KEEP} sauvegardes les plus récentes : au-delà de {MAX_BACKUPS_TO_KEEP}, la plus ancienne est automatiquement supprimée (hors modifications programmées à venir).
          </p>
        </div>

        {releases.length === 0 ? (
          <p className="text-sm text-stone-500">
            Aucune version publiée dans Firestore pour le moment. Le site utilise le catalogue initial embarqué : cliquez sur « Publier » en bas d’écran pour créer la version v1 de référence.
          </p>
        ) : (
          <div className="space-y-3">
            {releases.map((rel) => {
              const isCurrentLive = activeLiveRelease?.id === rel.id;
              const isInspecting = inspectReleaseId === rel.id;
              const diffFromLive = isInspecting ? diffCatalogs(rel.catalog, currentBaseCatalog) : null;

              return (
                <div
                  key={rel.id}
                  className={`rounded-xl border p-4 ${
                    isCurrentLive
                      ? 'border-emerald-400 bg-emerald-50/35'
                      : rel.status === 'cancelled'
                      ? 'border-stone-200 bg-stone-50 opacity-65'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="rounded-lg bg-stone-900 px-2.5 py-0.5 text-xs font-black text-white">
                          v{rel.versionNumber}
                        </span>
                        {isCurrentLive && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                            <CheckCircle2 className="h-3 w-3" />
                            En ligne sur le site
                          </span>
                        )}
                        {rel.status === 'cancelled' && (
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-600">
                            Programmation annulée
                          </span>
                        )}
                        {rel.restoredFromVersion > 0 && (
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-bold text-purple-800">
                            Restaurée depuis v{rel.restoredFromVersion}
                          </span>
                        )}
                        <span className="text-xs text-stone-500">
                          Créée le{' '}
                          {new Date(rel.createdAtMs).toLocaleString('fr-FR', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })}
                          {rel.effectiveAtMs !== rel.createdAtMs &&
                            ` • Effet : ${new Date(rel.effectiveAtMs).toLocaleString('fr-FR', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}`}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-stone-900">{rel.changeSummary}</p>
                      <p className="text-xs text-stone-500 mt-0.5">
                        {rel.catalog.pizzas.length} pizzas • {rel.catalog.categories.length} catégories •{' '}
                        {rel.catalog.ingredients.length} ingrédients
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setInspectReleaseId(isInspecting ? null : rel.id)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                      >
                        {isInspecting ? 'Masquer détails' : 'Comparer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportJson(rel.catalog, `v${rel.versionNumber}`)}
                        className="rounded-lg border border-stone-300 bg-white p-1.5 text-stone-600 hover:bg-stone-50"
                        title="Télécharger cette version en JSON"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      {!isCurrentLive && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onLoadCatalogIntoDraft(cloneCatalog(rel.catalog), rel.versionNumber);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restaurer v{rel.versionNumber}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === rel.id}
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Supprimer définitivement la sauvegarde v${rel.versionNumber} ?`
                                )
                              ) {
                                return;
                              }
                              setBusyId(rel.id);
                              setActionError(null);
                              try {
                                await deleteCatalogReleaseAdmin(rel.id);
                                await onReloadReleases();
                              } catch (err: unknown) {
                                setActionError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Erreur lors de la suppression de la sauvegarde.'
                                );
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-600 hover:bg-red-100"
                            title="Supprimer cette sauvegarde"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isInspecting && diffFromLive && (
                    <div className="mt-3 pt-3 border-t border-stone-200 text-xs">
                      {!diffFromLive.hasChanges ? (
                        <p className="text-emerald-700 font-semibold">
                          Cette version est strictement identique à la carte de référence actuelle.
                        </p>
                      ) : (
                        <>
                          <p className="font-bold text-stone-700 mb-1.5">
                            Écarts entre cette sauvegarde (v{rel.versionNumber}) et la version actuelle :
                          </p>
                          <ul className="space-y-1 text-stone-600 list-disc pl-4">
                            {diffFromLive.entries.map((entry, idx) => (
                              <li key={idx}>
                                <strong>{entry.label}</strong>
                                {entry.detail ? ` — ${entry.detail}` : ''}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
