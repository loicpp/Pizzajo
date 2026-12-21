import { useState, type FormEvent } from 'react';
import { adminError, type AdminError } from '../adminError';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Edit3,
  Eye,
  Info,
  Megaphone,
  Plus,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { StatusBannerStrip } from '../../public/components/AnnouncementsBar';
import {
  createAnnouncementAdmin,
  deleteAnnouncementAdmin,
  updateAnnouncementAdmin,
} from '../../shared/firebaseAdmin';
import {
  parseSpecialHoursString,
  serializeSpecialHoursString,
} from '../../shared/scheduleUtils';
import {
  addDaysToDateStr,
  computeEffectiveWindowMs,
  detectAnnouncementConflicts,
  detectDraftConflicts,
  formatDateStrShortFrench,
  getAnnouncementDisplayPriority,
  getParisTodayDateStr,
  renderAnnouncementInputAsBanner,
} from '../../shared/statusEngine';
import type {
  AnnouncementInput,
  AnnouncementKind,
  AnnouncementRecord,
  CustomAnnouncementStyle,
  DistributorAnnouncementState,
} from '../../shared/types';
import {
  CUSTOM_INFO_MESSAGE_MAX_LEN,
  CUSTOM_INFO_TITLE_MAX_LEN,
} from '../../shared/validation';
import { FrenchDateOnlyPicker, FrenchTimeSelect } from './FrenchDateTimeInputs';

function createDefaultInput(kind: AnnouncementKind): AnnouncementInput {
  const today = getParisTodayDateStr();
  return {
    kind,
    startDate: today,
    endDate: kind === 'special_hours' ? today : addDaysToDateStr(today, 2),
    redirectToDistributor: true,
    announceDaysBefore: 5,
    distributorState: 'maintenance',
    style: 'info',
    title: '',
    message: kind === 'special_hours' ? serializeSpecialHoursString(null, { open: '18:00', close: '21:00' }) : '',
  };
}

function recordToInput(rec: AnnouncementRecord): AnnouncementInput {
  return {
    kind: rec.kind,
    startDate: rec.startDate,
    endDate: rec.endDate,
    redirectToDistributor: rec.redirectToDistributor,
    announceDaysBefore: rec.announceDaysBefore,
    distributorState:
      rec.distributorState === 'available_notice' ? 'available_notice' : 'maintenance',
    style: rec.style || 'info',
    title: rec.title,
    message: rec.message,
  };
}

const KIND_META: Record<
  AnnouncementKind,
  { label: string; desc: string; icon: typeof Info }
> = {
  closure: {
    label: 'Fermeture exceptionnelle',
    desc: 'Redirige automatiquement vers le distributeur 24h/24 (avec option pour fermer aussi le distributeur).',
    icon: AlertTriangle,
  },
  special_hours: {
    label: 'Horaires exceptionnels',
    desc: 'Annoncez une ouverture exceptionnelle jusqu’à 10 jours à l’avance.',
    icon: CalendarClock,
  },
  distributor_state: {
    label: 'État du distributeur',
    desc: 'Indique une maintenance ou une information sur le distributeur 24h/24 sur une période donnée.',
    icon: Store,
  },
  custom_info: {
    label: 'Information libre',
    desc: 'Bandeau personnalisé avec dates, style visuel, titre et texte.',
    icon: Info,
  },
};

function AnnouncementEditorWithPreview({
  input,
  onChange,
  onSubmit,
  onCancel,
  saving,
  error,
  announcements,
  editingId,
  submitLabel,
  fixedLayout = false,
}: {
  input: AnnouncementInput;
  onChange: (next: AnnouncementInput) => void;
  onSubmit: (e: FormEvent) => void;
  onCancel?: () => void;
  saving: boolean;
  error: AdminError;
  announcements: AnnouncementRecord[];
  editingId?: string;
  submitLabel: string;
  fixedLayout?: boolean;
}) {
  const conflictWarnings = detectDraftConflicts(input, announcements, editingId);
  const hoursConflict = input.kind === 'special_hours'
    ? conflictWarnings.length > 0
    : input.kind === 'closure' && detectDraftConflicts(
        input, announcements.filter((a) => a.kind === 'special_hours'), editingId
      ).length > 0;
  const activePreview = renderAnnouncementInputAsBanner('preview-active', input, 'active');
  const preAnnouncePreview =
    (input.kind === 'closure' || input.kind === 'special_hours') && input.announceDaysBefore > 0
      ? renderAnnouncementInputAsBanner('preview-pre', input, 'pre_announce')
      : null;

  return (
    <form
      onSubmit={onSubmit}
      className={`grid gap-6 lg:gap-8 lg:grid-cols-12 min-w-0 ${
        fixedLayout ? 'items-stretch lg:h-full' : 'items-start'
      }`}
    >
      {/* Colonne Gauche : Configuration */}
      <div className="lg:col-span-7 min-w-0 flex flex-col justify-between gap-4">
        <div className="space-y-5">
          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700">
              {error}
            </div>
          )}

          {conflictWarnings.length > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-xs font-medium text-amber-900 space-y-1">
              <p className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                Incohérence détectée avec un message existant :
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                {conflictWarnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Dates en jours uniquement */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase text-stone-500 mb-1.5">
                Date de début
              </label>
              <FrenchDateOnlyPicker
                valueDateStr={input.startDate}
                onChangeDateStr={(nextStart) =>
                  onChange({
                    ...input,
                    startDate: nextStart,
                    endDate: input.endDate < nextStart ? nextStart : input.endDate,
                  })
                }
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-stone-500 mb-1.5">
                Date de fin (incluse)
              </label>
              <FrenchDateOnlyPicker
                valueDateStr={input.endDate}
                onChangeDateStr={(nextEnd) => onChange({ ...input, endDate: nextEnd })}
              />
            </div>
          </div>

          {/* Options selon le type (hauteur minimale fixe en modale pour éviter tout saut visuel) */}
          <div className={fixedLayout ? 'sm:min-h-[240px]' : ''}>
            {input.kind === 'closure' && (
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-4">
                <label className="flex items-start gap-2.5 text-sm font-semibold text-stone-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!input.redirectToDistributor}
                    onChange={(e) =>
                      onChange({ ...input, redirectToDistributor: !e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-red-600"
                  />
                  <span>
                    <span className="block">
                      Fermer également le distributeur 24h/24 sur cette période
                    </span>
                    <span className="block text-xs font-normal text-stone-500 mt-0.5">
                      Par défaut (non coché), le message redirige les clients vers le distributeur juste à côté.
                    </span>
                  </span>
                </label>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1.5">
                    Annoncer avant la fermeture (entre 0 et 10 jours)
                  </label>
                  <div className="flex items-center gap-3">
                    <select
                      value={input.announceDaysBefore}
                      onChange={(e) =>
                        onChange({
                          ...input,
                          announceDaysBefore: Number.parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full max-w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold text-stone-900"
                    >
                      {Array.from({ length: 11 }, (_, d) => (
                        <option key={d} value={d}>
                          {d === 0
                            ? '0 jour (afficher uniquement pendant la fermeture)'
                            : `${d} ${d === 1 ? 'jour' : 'jours'} avant la date de début`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-xs text-stone-500 mt-1.5 min-h-[16px]">
                    {input.announceDaysBefore > 0 ? (
                      <>
                        Le préavis s’affichera automatiquement dès le{' '}
                        <strong>
                          {formatDateStrShortFrench(
                            addDaysToDateStr(input.startDate, -input.announceDaysBefore)
                          )}
                        </strong>
                        .
                      </>
                    ) : (
                      'Aucun préavis : le message ne sera visible qu’à partir du jour de fermeture.'
                    )}
                  </p>
                </div>
              </div>
            )}

            {input.kind === 'special_hours' && (() => {
              const { lunch, dinner } = parseSpecialHoursString(input.message);
              const hasInvalidHours =
                (lunch !== null && lunch.open >= lunch.close) ||
                (dinner !== null && dinner.open >= dinner.close);
              return (
                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4 space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                      Occasion / motif (optionnel)
                    </label>
                    <input
                      type="text"
                      maxLength={CUSTOM_INFO_TITLE_MAX_LEN}
                      placeholder="Ex : Pont de mai, Fête locale…"
                      lang="fr"
                      spellCheck={true}
                      value={input.title}
                      onChange={(e) =>
                        onChange({
                          ...input,
                          title: e.target.value.slice(0, CUSTOM_INFO_TITLE_MAX_LEN),
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase text-stone-600">
                      Horaires d’ouverture particuliers (format 24h)
                    </p>
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="inline-flex items-center gap-1.5 font-bold text-stone-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={lunch !== null}
                            onChange={(e) =>
                              onChange({
                                ...input,
                                message: serializeSpecialHoursString(
                                  e.target.checked ? { open: '11:00', close: '13:00' } : null,
                                  dinner
                                ),
                              })
                            }
                            className="h-4 w-4 accent-emerald-600"
                          />
                          Midi :
                        </label>
                        {lunch && (
                          <>
                            <FrenchTimeSelect
                              value={lunch.open}
                              onChange={(val) =>
                                onChange({
                                  ...input,
                                  message: serializeSpecialHoursString(
                                    { ...lunch, open: val },
                                    dinner
                                  ),
                                })
                              }
                            />
                            <span className="text-stone-400">→</span>
                            <FrenchTimeSelect
                              value={lunch.close}
                              onChange={(val) =>
                                onChange({
                                  ...input,
                                  message: serializeSpecialHoursString(
                                    { ...lunch, close: val },
                                    dinner
                                  ),
                                })
                              }
                            />
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <label className="inline-flex items-center gap-1.5 font-bold text-stone-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={dinner !== null}
                            onChange={(e) =>
                              onChange({
                                ...input,
                                message: serializeSpecialHoursString(
                                  lunch,
                                  e.target.checked ? { open: '18:00', close: '21:00' } : null
                                ),
                              })
                            }
                            className="h-4 w-4 accent-emerald-600"
                          />
                          Soir :
                        </label>
                        {dinner && (
                          <>
                            <FrenchTimeSelect
                              value={dinner.open}
                              onChange={(val) =>
                                onChange({
                                  ...input,
                                  message: serializeSpecialHoursString(lunch, {
                                    ...dinner,
                                    open: val,
                                  }),
                                })
                              }
                            />
                            <span className="text-stone-400">→</span>
                            <FrenchTimeSelect
                              value={dinner.close}
                              onChange={(val) =>
                                onChange({
                                  ...input,
                                  message: serializeSpecialHoursString(lunch, {
                                    ...dinner,
                                    close: val,
                                  }),
                                })
                              }
                            />
                          </>
                        )}
                      </div>
                    </div>
                    {!lunch && !dinner && (
                      <p className="text-[11px] font-bold text-red-600">
                        Activez au moins un créneau (Midi ou Soir).
                      </p>
                    )}
                    {hasInvalidHours && (
                      <p className="text-[11px] font-bold text-red-600">
                        L’heure de fermeture doit être postérieure à l’heure d’ouverture.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-stone-600 mb-1.5">
                      Annoncer avant l’événement (entre 0 et 10 jours)
                    </label>
                    <select
                      value={input.announceDaysBefore}
                      onChange={(e) =>
                        onChange({
                          ...input,
                          announceDaysBefore: Number.parseInt(e.target.value, 10),
                        })
                      }
                      className="w-full max-w-full min-w-0 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold text-stone-900"
                    >
                      {Array.from({ length: 11 }, (_, d) => (
                        <option key={d} value={d}>
                          {d === 0
                            ? '0 jour (afficher uniquement le jour même)'
                            : `${d} ${d === 1 ? 'jour' : 'jours'} avant la date de début`}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-stone-500 mt-1.5">
                      {input.announceDaysBefore > 0 ? (
                        <>
                          L’annonce s’affichera automatiquement dès le{' '}
                          <strong>
                            {formatDateStrShortFrench(
                              addDaysToDateStr(input.startDate, -input.announceDaysBefore)
                            )}
                          </strong>
                          .
                        </>
                      ) : (
                        'Aucun préavis : le message ne sera visible qu’à partir de la date de début.'
                      )}
                    </p>
                  </div>
                </div>
              );
            })()}

            {input.kind === 'distributor_state' && (
              <div className="rounded-2xl bg-stone-50 border border-stone-200 p-4">
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1.5">
                  État du distributeur sur cette période
                </label>
                <select
                  value={input.distributorState || 'maintenance'}
                  onChange={(e) =>
                    onChange({
                      ...input,
                      distributorState: e.target.value as DistributorAnnouncementState,
                    })
                  }
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-bold text-stone-900"
                >
                  <option value="maintenance">🔴 En maintenance / Temporairement indisponible</option>
                  <option value="available_notice">🟢 Fraîchement réapprovisionné</option>
                </select>
              </div>
            )}

            {input.kind === 'custom_info' && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2 items-start">
                  <div>
                    <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                      Style visuel
                    </label>
                    <select
                      value={input.style}
                      onChange={(e) =>
                        onChange({ ...input, style: e.target.value as CustomAnnouncementStyle })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-semibold"
                    >
                      <option value="info">⚫ Ardoise (Information)</option>
                      <option value="highlight">🟠 Orange (Nouveauté / Mise en avant)</option>
                      <option value="warning">🔴 Rouge (Important / Alerte)</option>
                      <option value="positive">🟢 Vert (Événement / Bonne nouvelle)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                      Titre *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={CUSTOM_INFO_TITLE_MAX_LEN}
                      lang="fr"
                      spellCheck={true}
                      value={input.title}
                      onChange={(e) =>
                        onChange({
                          ...input,
                          title: e.target.value.slice(0, CUSTOM_INFO_TITLE_MAX_LEN),
                        })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold"
                    />
                    <div
                      className={`mt-1 text-right text-[11px] font-semibold tabular-nums ${
                        input.title.length >= CUSTOM_INFO_TITLE_MAX_LEN
                          ? 'text-red-600'
                          : 'text-stone-400'
                      }`}
                    >
                      {input.title.length} / {CUSTOM_INFO_TITLE_MAX_LEN} caractères
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
                    Texte *
                  </label>
                  <textarea
                    required
                    rows={fixedLayout ? 4 : 3}
                    maxLength={CUSTOM_INFO_MESSAGE_MAX_LEN}
                    lang="fr"
                    spellCheck={true}
                    value={input.message}
                    onChange={(e) =>
                      onChange({
                        ...input,
                        message: e.target.value.slice(0, CUSTOM_INFO_MESSAGE_MAX_LEN),
                      })
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm resize-none"
                  />
                  <div
                    className={`mt-1 text-right text-[11px] font-semibold tabular-nums ${
                      input.message.length >= CUSTOM_INFO_MESSAGE_MAX_LEN
                        ? 'text-red-600'
                        : 'text-stone-400'
                    }`}
                  >
                    {input.message.length} / {CUSTOM_INFO_MESSAGE_MAX_LEN} caractères
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-xl bg-stone-100 px-4 py-2.5 text-xs sm:text-sm font-semibold text-stone-700 hover:bg-stone-200"
            >
              <X className="h-4 w-4" />
              Annuler
            </button>
          )}
          <button
            type="submit"
            disabled={saving || hoursConflict}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Check className="h-4 w-4" />
            {saving ? 'Enregistrement…' : submitLabel}
          </button>
        </div>
      </div>

      {/* Colonne Droite : Aperçu en temps réel */}
      <div
        className={`lg:col-span-5 min-w-0 rounded-2xl bg-stone-100/90 border border-stone-200 p-5 space-y-4 ${
          fixedLayout ? 'lg:h-full overflow-y-auto' : ''
        }`}
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-stone-500">
          <Eye className="h-3.5 w-3.5 text-red-600" />
          <span>Aperçu en temps réel sur le site</span>
        </div>

        {preAnnouncePreview && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold text-stone-600">
              1. Pendant les {input.announceDaysBefore}{' '}
              {input.announceDaysBefore > 1 ? 'jours précédents' : 'jour précédent'} (préavis) :
            </p>
            <StatusBannerStrip banner={preAnnouncePreview} previewMode />
          </div>
        )}

        <div className="space-y-1.5">
          {preAnnouncePreview && (
            <p className="text-[11px] font-bold text-stone-600">
              {input.kind === 'special_hours'
                ? '2. Pendant les horaires exceptionnels'
                : '2. Pendant la fermeture'}{' '}
              (du {formatDateStrShortFrench(input.startDate)} au{' '}
              {formatDateStrShortFrench(input.endDate)}) :
            </p>
          )}
          <StatusBannerStrip banner={activePreview} previewMode />
        </div>
      </div>
    </form>
  );
}

export function AnnouncementsTab({
  announcements,
  userUid,
  onReload,
}: {
  announcements: AnnouncementRecord[];
  userUid: string;
  onReload: () => Promise<void>;
}) {
  // Modale de création d'un nouveau message
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedKind, setSelectedKind] = useState<AnnouncementKind>('closure');
  const [createDraft, setCreateDraft] = useState<AnnouncementInput>(() =>
    createDefaultInput('closure')
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<AdminError>(null);

  // Édition directe sur place (inline) dans la liste
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlineDraft, setInlineDraft] = useState<AnnouncementInput | null>(null);
  const [inlineSaving, setInlineSaving] = useState(false);
  const [inlineError, setInlineError] = useState<AdminError>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [listError, setListError] = useState<AdminError>(null);

  const openAddModal = () => {
    setSelectedKind('closure');
    setCreateDraft(createDefaultInput('closure'));
    setCreateError(null);
    setIsAddModalOpen(true);
  };

  const handleSelectKind = (kind: AnnouncementKind) => {
    setSelectedKind(kind);
    setCreateDraft(createDefaultInput(kind));
    setCreateError(null);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      await createAnnouncementAdmin(createDraft, userUid);
      setIsAddModalOpen(false);
      setCreateDraft(createDefaultInput(selectedKind));
      await onReload();
    } catch (err: unknown) {
      setCreateError(adminError(err, 'Erreur lors de la création.'));
    } finally {
      setCreating(false);
    }
  };

  const startInlineEdit = (rec: AnnouncementRecord) => {
    setInlineEditingId(rec.id);
    setInlineDraft(recordToInput(rec));
    setInlineError(null);
  };

  const handleSaveInline = async (e: FormEvent, rec: AnnouncementRecord) => {
    e.preventDefault();
    if (!inlineDraft) return;
    setInlineError(null);
    setInlineSaving(true);
    try {
      await updateAnnouncementAdmin(rec, inlineDraft);
      setInlineEditingId(null);
      setInlineDraft(null);
      await onReload();
    } catch (err: unknown) {
      setInlineError(adminError(err, 'Erreur lors de la modification.'));
    } finally {
      setInlineSaving(false);
    }
  };

  const handleDelete = async (item: AnnouncementRecord) => {
    if (!window.confirm('Supprimer ce message de statut ?')) return;
    setDeletingId(item.id);
    setListError(null);
    try {
      await deleteAnnouncementAdmin(item.id);
      await onReload();
    } catch (err: unknown) {
      setListError(adminError(err, 'Erreur lors de la suppression.'));
    } finally {
      setDeletingId(null);
    }
  };

  const todayStr = getParisTodayDateStr();
  const listConflicts = detectAnnouncementConflicts(announcements);

  const sortedAnnouncements = [...announcements].sort((a, b) => {
    const winA = computeEffectiveWindowMs(a);
    const winB = computeEffectiveWindowMs(b);
    const groupOf = (rec: AnnouncementRecord, displayStart: string) => {
      if (todayStr >= displayStart && todayStr <= rec.endDate) return 0; // Affiché en ligne (actif ou préavis)
      if (todayStr < displayStart) return 1; // Programmé à venir
      return 2; // Terminé
    };
    const gA = groupOf(a, winA.displayStartDate);
    const gB = groupOf(b, winB.displayStartDate);
    if (gA !== gB) return gA - gB;

    const phaseA =
      (a.kind === 'closure' || a.kind === 'special_hours') && todayStr < a.startDate
        ? 'pre_announce'
        : 'active';
    const phaseB =
      (b.kind === 'closure' || b.kind === 'special_hours') && todayStr < b.startDate
        ? 'pre_announce'
        : 'active';
    const pA = getAnnouncementDisplayPriority(a, phaseA);
    const pB = getAnnouncementDisplayPriority(b, phaseB);

    if (gA === 2) {
      // Pour les messages terminés : les plus récents d'abord par startDate puis priorité
      const byStartDesc = b.startDate.localeCompare(a.startDate);
      if (byStartDesc !== 0) return byStartDesc;
      return pA - pB;
    }

    if (pA !== pB) return pA - pB;
    const byStart = a.startDate.localeCompare(b.startDate);
    if (byStart !== 0) return byStart;
    return a.endDate.localeCompare(b.endDate);
  });

  return (
    <div className="space-y-6">
      {/* Liste des messages présents + bouton Ajouter ouvrant la modale */}
      <div className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-stone-700" />
              Messages programmés et en cours ({announcements.length})
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
              Pour les ouvertures les jours fériés, cochez-les directement dans l’onglet « Enseigne ».
            </p>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700 shrink-0"
          >
            <Plus className="h-4 w-4" />
            Ajouter
          </button>
        </div>

        {listError && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700">
            {listError}
          </div>
        )}

        {listConflicts.length > 0 && (
          <div className="mb-4 rounded-xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-medium text-amber-950 space-y-1">
            <p className="font-extrabold flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              Incohérences détectées entre vos messages ({listConflicts.length}) :
            </p>
            <ul className="list-disc pl-5 space-y-0.5">
              {listConflicts.map((c, idx) => (
                <li key={idx}>{c.message}</li>
              ))}
            </ul>
          </div>
        )}

        {announcements.length === 0 ? (
          <p className="text-sm text-stone-500 py-3">
            Aucun message de statut enregistré pour le moment.
          </p>
        ) : (
          <div className="space-y-3">
            {sortedAnnouncements.map((item) => {
              const isEditingThis = inlineEditingId === item.id && inlineDraft !== null;
              const { displayStartDate } = computeEffectiveWindowMs(item);
              const isExpired = todayStr > item.endDate;
              const isFuture = todayStr < displayStartDate;
              const isPreAnnounce =
                (item.kind === 'closure' || item.kind === 'special_hours') &&
                todayStr >= displayStartDate &&
                todayStr < item.startDate;
              const isLiveEvent = todayStr >= item.startDate && todayStr <= item.endDate;

              const rendered = renderAnnouncementInputAsBanner(
                item.id,
                item,
                isPreAnnounce ? 'pre_announce' : 'active'
              );

              if (isEditingThis) {
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border-2 border-stone-400 bg-stone-50/70 p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
                        Modification — {KIND_META[item.kind].label}
                      </span>
                    </div>
                    <AnnouncementEditorWithPreview
                      input={inlineDraft}
                      onChange={setInlineDraft}
                      onSubmit={(e) => void handleSaveInline(e, item)}
                      onCancel={() => {
                        setInlineEditingId(null);
                        setInlineDraft(null);
                      }}
                      saving={inlineSaving}
                      error={inlineError}
                      announcements={announcements}
                      editingId={item.id}
                      submitLabel="Enregistrer"
                    />
                  </div>
                );
              }

              return (
                <div
                  key={item.id}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isLiveEvent || isPreAnnounce
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : 'border-stone-200 bg-stone-50/50'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                          isLiveEvent
                            ? 'bg-emerald-600 text-white'
                            : isPreAnnounce
                            ? 'bg-amber-500 text-white'
                            : isFuture
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-stone-200 text-stone-500'
                        }`}
                      >
                        {isLiveEvent
                          ? '● Affiché en ligne'
                          : isPreAnnounce
                          ? '● Préavis affiché en ligne'
                          : isFuture
                          ? `⏱ Affiché dès le ${formatDateStrShortFrench(displayStartDate)}`
                          : isExpired
                          ? 'Terminé'
                          : 'Programmé'}
                      </span>

                      <span className="rounded-full bg-stone-200/80 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                        {KIND_META[item.kind].label}
                      </span>

                      <span className="text-xs text-stone-500">
                        {item.startDate === item.endDate
                          ? `Le ${formatDateStrShortFrench(item.startDate)}`
                          : `Du ${formatDateStrShortFrench(item.startDate)} au ${formatDateStrShortFrench(item.endDate)}`}
                        {(item.kind === 'closure' || item.kind === 'special_hours') &&
                          item.announceDaysBefore > 0 &&
                          ` (annoncé ${item.announceDaysBefore} j avant)`}
                      </span>
                    </div>

                    <p className="font-bold text-stone-900 break-words">{rendered.title}</p>
                    <p className="text-xs sm:text-sm text-stone-600 mt-0.5 break-words">
                      {rendered.message}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startInlineEdit(item)}
                      className="rounded-lg border border-stone-300 bg-white p-2 text-stone-700 hover:bg-stone-100"
                      title="Modifier directement"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === item.id}
                      onClick={() => void handleDelete(item)}
                      className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100 disabled:opacity-50"
                      title="Supprimer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale d'ajout d'un message de statut centrée, large et responsive */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/60 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-6xl rounded-2xl sm:rounded-3xl bg-white p-4 sm:p-8 shadow-2xl border border-stone-200 flex flex-col gap-4 sm:gap-5 max-h-[92dvh] overflow-y-auto overscroll-contain min-w-0">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-3 sm:pb-4 shrink-0">
              <div className="min-w-0">
                <h3 className="text-lg sm:text-xl font-black text-stone-900 flex items-center gap-2">
                  <Plus className="h-5 w-5 text-red-600 shrink-0" />
                  Ajouter un message de statut
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                  Choisissez l’un des 4 formats ci-dessous.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-xl p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 shrink-0"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Sélecteur des 4 types */}
            <div className="grid gap-2.5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-4 shrink-0">
              {(['closure', 'special_hours', 'distributor_state', 'custom_info'] as const).map((kind) => {
                const meta = KIND_META[kind];
                const Icon = meta.icon;
                const active = selectedKind === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleSelectKind(kind)}
                    className={`text-left rounded-2xl border p-3 sm:p-3.5 transition min-w-0 ${
                      active
                        ? 'border-red-600 bg-red-50/40 ring-1 ring-red-600'
                        : 'border-stone-200 bg-stone-50/60 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-red-600' : 'text-stone-600'}`} />
                      <span className="font-extrabold text-sm text-stone-900">{meta.label}</span>
                    </div>
                    <p className={`${active ? '' : 'hidden sm:block'} text-xs text-stone-600 leading-snug`}>{meta.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-stone-100 shrink-0">
              <AnnouncementEditorWithPreview
                input={createDraft}
                onChange={setCreateDraft}
                onSubmit={handleCreate}
                onCancel={() => setIsAddModalOpen(false)}
                saving={creating}
                error={createError}
                announcements={announcements}
                submitLabel="Ajouter ce message"
                fixedLayout
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
