import {
  parseOpenHolidayEntry,
  serializeOpenHolidayEntry,
} from '../../shared/scheduleUtils';
import {
  FRENCH_HOLIDAYS,
  formatDateStrFrench,
  getNextOccurrenceForHoliday,
  getParisTodayDateStr,
} from '../../shared/statusEngine';
import { formatFrenchPhoneNumber } from '../../shared/textFormat';
import type { CatalogData, DaySchedule, FrenchHolidayId, TimeSlot } from '../../shared/types';
import { DIRTY_ROW_CLASS } from './CategoriesAndIngredientsTabs';
import { FrenchTimeSelect } from './FrenchDateTimeInputs';

export function SiteSettingsTab({
  catalog,
  baseCatalog,
  onChange,
}: {
  catalog: CatalogData;
  baseCatalog: CatalogData;
  onChange: (next: CatalogData) => void;
}) {
  const { schedule, openHolidays, contact } = catalog.generalInfo;
  const baseInfo = baseCatalog.generalInfo;
  const todayStr = getParisTodayDateStr();

  const updateDay = (dayIndex: number, patch: Partial<DaySchedule>) => {
    onChange({
      ...catalog,
      generalInfo: {
        ...catalog.generalInfo,
        schedule: schedule.map((d) => (d.dayIndex === dayIndex ? { ...d, ...patch } : d)),
      },
    });
  };

  const toggleOpenHoliday = (holidayId: FrenchHolidayId) => {
    const exists = openHolidays.some((entry) => parseOpenHolidayEntry(entry).id === holidayId);
    const nextHolidays = exists
      ? openHolidays.filter((entry) => parseOpenHolidayEntry(entry).id !== holidayId)
      : [
          ...openHolidays,
          serializeOpenHolidayEntry(holidayId, null, { open: '18:00', close: '21:00' }) as FrenchHolidayId,
        ];
    onChange({
      ...catalog,
      generalInfo: {
        ...catalog.generalInfo,
        openHolidays: nextHolidays,
      },
    });
  };

  const updateOpenHolidaySchedule = (
    holidayId: FrenchHolidayId,
    lunch: TimeSlot | null,
    dinner: TimeSlot | null
  ) => {
    const serialized = serializeOpenHolidayEntry(holidayId, lunch, dinner) as FrenchHolidayId;
    onChange({
      ...catalog,
      generalInfo: {
        ...catalog.generalInfo,
        openHolidays: openHolidays.map((entry) =>
          parseOpenHolidayEntry(entry).id === holidayId ? serialized : entry
        ),
      },
    });
  };

  const isContactDirty =
    contact.phone !== baseInfo.contact.phone ||
    contact.addressLine1 !== baseInfo.contact.addressLine1 ||
    contact.addressLine2 !== baseInfo.contact.addressLine2;

  return (
    <div className="space-y-6">
      {/* 1. Horaires d'ouverture des 7 jours */}
      <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
        <div className="p-5 sm:px-6 border-b border-stone-100">
          <h3 className="text-lg font-extrabold text-stone-900">
            Horaires de la Pizzeria (Format 24h)
          </h3>
          <p className="text-xs text-stone-500">
            Le badge « Ouverte / Fermée » en haut du site se calcule automatiquement à partir de cette grille.
          </p>
        </div>

        <div className="divide-y divide-stone-100">
          {schedule.map((day) => {
            const baseDay = baseInfo.schedule.find((d) => d.dayIndex === day.dayIndex);
            const isDayDirty = JSON.stringify(day) !== JSON.stringify(baseDay);
            const hasInvalidHours =
              !day.closed &&
              ((day.lunch !== null && day.lunch.open >= day.lunch.close) ||
                (day.dinner !== null && day.dinner.open >= day.dinner.close));

            return (
              <div
                key={day.dayIndex}
                className={`py-3.5 px-5 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-3 transition ${
                  isDayDirty ? DIRTY_ROW_CLASS : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-3 w-44">
                  <span className="font-bold text-sm text-stone-900 w-24">{day.dayName}</span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={day.closed}
                      onChange={(e) => updateDay(day.dayIndex, { closed: e.target.checked })}
                      className="h-4 w-4 accent-red-600"
                    />
                    Fermée
                  </label>
                </div>

                {!day.closed && (
                  <div className="flex flex-col items-start md:items-end gap-1.5">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                    {/* Créneau Midi */}
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 font-bold text-stone-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={day.lunch !== null}
                          onChange={(e) =>
                            updateDay(day.dayIndex, {
                              lunch: e.target.checked ? { open: '11:00', close: '13:00' } : null,
                            })
                          }
                          className="accent-red-600"
                        />
                        Midi :
                      </label>
                      {day.lunch && (
                        <>
                          <FrenchTimeSelect
                            value={day.lunch.open}
                            onChange={(val) =>
                              updateDay(day.dayIndex, {
                                lunch: { ...day.lunch!, open: val },
                              })
                            }
                          />
                          <span className="text-stone-400">→</span>
                          <FrenchTimeSelect
                            value={day.lunch.close}
                            onChange={(val) =>
                              updateDay(day.dayIndex, {
                                lunch: { ...day.lunch!, close: val },
                              })
                            }
                          />
                        </>
                      )}
                    </div>

                    {/* Créneau Soir */}
                    <div className="flex items-center gap-1.5">
                      <label className="inline-flex items-center gap-1 font-bold text-stone-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={day.dinner !== null}
                          onChange={(e) =>
                            updateDay(day.dayIndex, {
                              dinner: e.target.checked ? { open: '18:00', close: '21:00' } : null,
                            })
                          }
                          className="accent-red-600"
                        />
                        Soir :
                      </label>
                      {day.dinner && (
                        <>
                          <FrenchTimeSelect
                            value={day.dinner.open}
                            onChange={(val) =>
                              updateDay(day.dayIndex, {
                                dinner: { ...day.dinner!, open: val },
                              })
                            }
                          />
                          <span className="text-stone-400">→</span>
                          <FrenchTimeSelect
                            value={day.dinner.close}
                            onChange={(val) =>
                              updateDay(day.dayIndex, {
                                dinner: { ...day.dinner!, close: val },
                              })
                            }
                          />
                        </>
                      )}
                    </div>
                  </div>
                    {hasInvalidHours && (
                      <p className="text-[11px] font-bold text-red-600">
                        L’heure de fermeture doit être postérieure à l’heure d’ouverture.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Ouverture les Jours Fériés (annonce automatique de J-10 à J) */}
      <div className="rounded-2xl bg-white border border-stone-200 overflow-hidden">
        <div className="p-5 sm:px-6 border-b border-stone-100">
          <h3 className="text-lg font-extrabold text-stone-900">
            Ouverture les Jours Fériés
          </h3>
          <p className="text-xs text-stone-500">
            Cochez les jours fériés où la pizzeria est ouverte : un message de statut s’affichera automatiquement sur le site <strong>10 jours avant</strong> et jusqu’au jour férié inclus pour prévenir vos clients.
          </p>
        </div>

        <div className="divide-y divide-stone-100">
          {FRENCH_HOLIDAYS.map((holiday) => {
            const rawEntry = openHolidays.find(
              (entry) => parseOpenHolidayEntry(entry).id === holiday.id
            );
            const checked = Boolean(rawEntry);
            const parsedEntry = rawEntry
              ? parseOpenHolidayEntry(rawEntry)
              : { id: holiday.id, lunch: null, dinner: null, hasExplicitSchedule: false };
            const baseRawEntry = (baseInfo.openHolidays ?? []).find(
              (entry) => parseOpenHolidayEntry(entry).id === holiday.id
            );
            const isDirty = rawEntry !== baseRawEntry;
            const nextOcc = getNextOccurrenceForHoliday(holiday.id, todayStr);
            const hasInvalidHolidayHours =
              checked &&
              ((parsedEntry.lunch !== null && parsedEntry.lunch.open >= parsedEntry.lunch.close) ||
                (parsedEntry.dinner !== null &&
                  parsedEntry.dinner.open >= parsedEntry.dinner.close));

            return (
              <div
                key={holiday.id}
                className={`py-3 px-5 sm:px-6 flex flex-col gap-2.5 transition ${
                  isDirty ? DIRTY_ROW_CLASS : 'bg-white hover:bg-stone-50/70'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOpenHoliday(holiday.id)}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span className="text-sm font-bold text-stone-900">{holiday.label}</span>
                    {checked && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                        Ouverte • Annonce auto J-10
                      </span>
                    )}
                  </label>
                  <span className="text-xs text-stone-500 pl-7 sm:pl-0">
                    Prochaine date : {formatDateStrFrench(nextOcc.dateStr, true)}
                  </span>
                </div>

                {checked && (
                  <div className="pl-7 flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex items-center gap-1 font-bold text-stone-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={parsedEntry.lunch !== null}
                            onChange={(e) =>
                              updateOpenHolidaySchedule(
                                holiday.id,
                                e.target.checked ? { open: '11:00', close: '13:00' } : null,
                                parsedEntry.dinner
                              )
                            }
                            className="accent-emerald-600"
                          />
                          Midi :
                        </label>
                        {parsedEntry.lunch && (
                          <>
                            <FrenchTimeSelect
                              value={parsedEntry.lunch.open}
                              onChange={(val) =>
                                updateOpenHolidaySchedule(
                                  holiday.id,
                                  { ...parsedEntry.lunch!, open: val },
                                  parsedEntry.dinner
                                )
                              }
                            />
                            <span className="text-stone-400">→</span>
                            <FrenchTimeSelect
                              value={parsedEntry.lunch.close}
                              onChange={(val) =>
                                updateOpenHolidaySchedule(
                                  holiday.id,
                                  { ...parsedEntry.lunch!, close: val },
                                  parsedEntry.dinner
                                )
                              }
                            />
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <label className="inline-flex items-center gap-1 font-bold text-stone-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={parsedEntry.dinner !== null}
                            onChange={(e) =>
                              updateOpenHolidaySchedule(
                                holiday.id,
                                parsedEntry.lunch,
                                e.target.checked ? { open: '18:00', close: '21:00' } : null
                              )
                            }
                            className="accent-emerald-600"
                          />
                          Soir :
                        </label>
                        {parsedEntry.dinner && (
                          <>
                            <FrenchTimeSelect
                              value={parsedEntry.dinner.open}
                              onChange={(val) =>
                                updateOpenHolidaySchedule(
                                  holiday.id,
                                  parsedEntry.lunch,
                                  { ...parsedEntry.dinner!, open: val }
                                )
                              }
                            />
                            <span className="text-stone-400">→</span>
                            <FrenchTimeSelect
                              value={parsedEntry.dinner.close}
                              onChange={(val) =>
                                updateOpenHolidaySchedule(
                                  holiday.id,
                                  parsedEntry.lunch,
                                  { ...parsedEntry.dinner!, close: val }
                                )
                              }
                            />
                          </>
                        )}
                      </div>
                    </div>
                    {hasInvalidHolidayHours && (
                      <p className="text-[11px] font-bold text-red-600">
                        L’heure de fermeture doit être postérieure à l’heure d’ouverture.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Coordonnées de Contact */}
      <div
        className={`rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-3 transition ${
          isContactDirty ? DIRTY_ROW_CLASS : 'bg-white'
        }`}
      >
        <h3 className="text-base font-extrabold text-stone-900">Coordonnées de Contact</h3>
        {(!contact.phone.trim() || !contact.addressLine1.trim() || !contact.addressLine2.trim()) && (
          <p className="text-xs font-bold text-red-600">
            Tous les champs de contact sont requis pour pouvoir publier.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="contact-phone" className="block text-xs font-bold uppercase text-stone-500 mb-1">
              Téléphone (format français)
            </label>
            <input
              id="contact-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="04 72 19 66 37"
              maxLength={14}
              value={contact.phone}
              onChange={(e) =>
                onChange({
                  ...catalog,
                  generalInfo: {
                    ...catalog.generalInfo,
                    contact: { ...contact, phone: formatFrenchPhoneNumber(e.target.value) },
                  },
                })
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold tabular-nums"
            />
            {contact.phone.trim() && !/^0[1-9]\d{8}$/.test(contact.phone.replace(/\s/g, '')) && (
              <p className="mt-1 text-[11px] font-semibold text-red-600">
                10 chiffres requis, commençant par 01 à 09 (ex : 04 72 19 66 37).
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
              Rue / Voie
            </label>
            <input
              type="text"
              lang="fr"
              spellCheck={true}
              maxLength={160}
              value={contact.addressLine1}
              onChange={(e) =>
                onChange({
                  ...catalog,
                  generalInfo: {
                    ...catalog.generalInfo,
                    contact: { ...contact, addressLine1: e.target.value },
                  },
                })
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
              Code postal & Ville
            </label>
            <input
              type="text"
              lang="fr"
              spellCheck={true}
              maxLength={160}
              value={contact.addressLine2}
              onChange={(e) =>
                onChange({
                  ...catalog,
                  generalInfo: {
                    ...catalog.generalInfo,
                    contact: { ...contact, addressLine2: e.target.value },
                  },
                })
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
