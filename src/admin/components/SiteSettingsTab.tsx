import {
  FRENCH_HOLIDAYS,
  formatDateStrFrench,
  getNextOccurrenceForHoliday,
  getParisTodayDateStr,
} from '../../shared/statusEngine';
import type { CatalogData, DaySchedule, FrenchHolidayId } from '../../shared/types';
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
    const exists = openHolidays.includes(holidayId);
    const nextHolidays = exists
      ? openHolidays.filter((h) => h !== holidayId)
      : [...openHolidays, holidayId];
    onChange({
      ...catalog,
      generalInfo: {
        ...catalog.generalInfo,
        openHolidays: nextHolidays,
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
            Le badge « Ouvert / Fermé » en haut du site se calcule automatiquement à partir de cette grille.
          </p>
        </div>

        <div className="divide-y divide-stone-100">
          {schedule.map((day) => {
            const baseDay = baseInfo.schedule.find((d) => d.dayIndex === day.dayIndex);
            const isDayDirty = JSON.stringify(day) !== JSON.stringify(baseDay);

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
                    Fermé
                  </label>
                </div>

                {!day.closed && (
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
            const checked = openHolidays.includes(holiday.id);
            const wasChecked = (baseInfo.openHolidays ?? []).includes(holiday.id);
            const isDirty = checked !== wasChecked;
            const nextOcc = getNextOccurrenceForHoliday(holiday.id, todayStr);

            return (
              <label
                key={holiday.id}
                className={`py-3 px-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer transition ${
                  isDirty ? DIRTY_ROW_CLASS : 'bg-white hover:bg-stone-50/70'
                }`}
              >
                <span className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOpenHoliday(holiday.id)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  <span className="text-sm font-bold text-stone-900">{holiday.label}</span>
                  {checked && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      Ouvert • Annonce auto J-10
                    </span>
                  )}
                </span>
                <span className="text-xs text-stone-500 pl-7 sm:pl-0">
                  Prochaine date : {formatDateStrFrench(nextOcc.dateStr, true)}
                </span>
              </label>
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
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
              Téléphone
            </label>
            <input
              type="text"
              value={contact.phone}
              onChange={(e) =>
                onChange({
                  ...catalog,
                  generalInfo: {
                    ...catalog.generalInfo,
                    contact: { ...contact, phone: e.target.value },
                  },
                })
              }
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-stone-500 mb-1">
              Rue / Voie
            </label>
            <input
              type="text"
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
