import { formatHolidayHoursSummary, parseOpenHolidayEntry } from './scheduleUtils';
import type {
  AnnouncementInput,
  AnnouncementRecord,
  CustomAnnouncementStyle,
  DistributorStatusMode,
  FrenchHolidayId,
  TimeSlot,
} from './types';

export type BannerVisualTone = 'alert' | 'warning' | 'highlight' | 'positive' | 'info' | 'dark';

export interface RenderedStatusBanner {
  id: string;
  tone: BannerVisualTone;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaTarget?: string;
  dismissible: boolean;
}

export interface FrenchHolidayDefinition {
  id: FrenchHolidayId;
  label: string;
}

export const FRENCH_HOLIDAYS: FrenchHolidayDefinition[] = [
  { id: 'jour-de-lan', label: 'Jour de l’An (1er janvier)' },
  { id: 'lundi-de-paques', label: 'Lundi de Pâques' },
  { id: 'fete-du-travail', label: 'Fête du Travail (1er mai)' },
  { id: 'victoire-1945', label: 'Victoire 1945 (8 mai)' },
  { id: 'ascension', label: 'Jeudi de l’Ascension' },
  { id: 'lundi-de-pentecote', label: 'Lundi de Pentecôte' },
  { id: 'fete-nationale', label: 'Fête Nationale (14 juillet)' },
  { id: 'assomption', label: 'Assomption (15 août)' },
  { id: 'toussaint', label: 'La Toussaint (1er novembre)' },
  { id: 'armistice-1918', label: 'Armistice 1918 (11 novembre)' },
  { id: 'noel', label: 'Noël (25 décembre)' },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getParisTodayDateStr(nowDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(nowDate);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function parseDateStrUtcNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map((v) => Number.parseInt(v, 10));
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const dt = parseDateStrUtcNoon(dateStr);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function dateStrToStartOfDayMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map((v) => Number.parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0).getTime();
}

export function dateStrToEndOfDayMs(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map((v) => Number.parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999).getTime();
}

export function computeEffectiveWindowMs(input: AnnouncementInput): {
  displayStartDate: string;
  startsAtMs: number;
  endsAtMs: number;
} {
  const leadDays =
    input.kind === 'closure'
      ? Math.max(0, Math.min(10, Math.round(input.announceDaysBefore || 0)))
      : 0;
  const displayStartDate = addDaysToDateStr(input.startDate, -leadDays);
  return {
    displayStartDate,
    startsAtMs: dateStrToStartOfDayMs(displayStartDate),
    endsAtMs: dateStrToEndOfDayMs(input.endDate),
  };
}

export function formatDateStrFrench(dateStr: string, withWeekday = false): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const dt = parseDateStrUtcNoon(dateStr);
  return dt.toLocaleDateString('fr-FR', {
    timeZone: 'UTC',
    ...(withWeekday ? { weekday: 'long' } : {}),
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateStrShortFrench(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Calcule le dimanche de Pâques (algorithme de Meeus/Jones/Butcher) pour l'année `year`.
 */
function computeEasterSundayStr(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function getFrenchHolidayDateForYear(id: FrenchHolidayId, year: number): string {
  const easter = computeEasterSundayStr(year);
  switch (id) {
    case 'jour-de-lan':
      return `${year}-01-01`;
    case 'lundi-de-paques':
      return addDaysToDateStr(easter, 1);
    case 'fete-du-travail':
      return `${year}-05-01`;
    case 'victoire-1945':
      return `${year}-05-08`;
    case 'ascension':
      return addDaysToDateStr(easter, 39);
    case 'lundi-de-pentecote':
      return addDaysToDateStr(easter, 50);
    case 'fete-nationale':
      return `${year}-07-14`;
    case 'assomption':
      return `${year}-08-15`;
    case 'toussaint':
      return `${year}-11-01`;
    case 'armistice-1918':
      return `${year}-11-11`;
    case 'noel':
      return `${year}-12-25`;
  }
}

export function getNextOccurrenceForHoliday(
  id: FrenchHolidayId,
  todayStr: string
): { dateStr: string; shortLabel: string } {
  const currentYear = Number.parseInt(todayStr.slice(0, 4), 10);
  let dateStr = getFrenchHolidayDateForYear(id, currentYear);
  if (dateStr < todayStr) {
    dateStr = getFrenchHolidayDateForYear(id, currentYear + 1);
  }
  const def = FRENCH_HOLIDAYS.find((h) => h.id === id)!;
  const shortName = def.label.replace(/\s*\([^)]*\)/, '');
  return { dateStr, shortLabel: shortName };
}

function mapCustomStyleToTone(style: CustomAnnouncementStyle): BannerVisualTone {
  switch (style) {
    case 'highlight':
      return 'highlight';
    case 'warning':
      return 'alert';
    case 'positive':
      return 'positive';
    case 'info':
    default:
      return 'info';
  }
}

/**
 * Construit le rendu exact d'un message de statut pour une date donnée (`phase`: 'pre_announce' ou 'active').
 * Sert à la fois sur le site public ET dans l'aperçu en temps réel de l'interface admin !
 */
export function renderAnnouncementInputAsBanner(
  id: string,
  input: AnnouncementInput,
  phase: 'pre_announce' | 'active' = 'active'
): RenderedStatusBanner {
  if (input.kind === 'closure') {
    const singleDay = input.startDate === input.endDate;
    if (phase === 'pre_announce') {
      const baseMsg = singleDay
        ? `La pizzeria sera exceptionnellement fermée le ${formatDateStrFrench(input.startDate, true)}.`
        : `La pizzeria sera exceptionnellement fermée du ${formatDateStrFrench(input.startDate)} au ${formatDateStrFrench(input.endDate)} inclus.`;
      const distribMsg = input.redirectToDistributor
        ? ' Notre distributeur artisanal juste à côté restera ouvert 24h/24 !'
        : '';
      return {
        id,
        tone: 'warning',
        title: 'Fermeture exceptionnelle à venir',
        message: `${baseMsg}${distribMsg}`,
        ctaLabel: input.redirectToDistributor ? 'Voir le distributeur 24/7' : undefined,
        ctaTarget: input.redirectToDistributor ? '#distributeur' : undefined,
        dismissible: true,
      };
    }

    const baseMsg = singleDay
      ? `La pizzeria est exceptionnellement fermée aujourd’hui (${formatDateStrFrench(input.startDate)}).`
      : `La pizzeria est exceptionnellement fermée du ${formatDateStrFrench(input.startDate)} au ${formatDateStrFrench(input.endDate)} inclus.`;
    const distribMsg = input.redirectToDistributor
      ? ' Bonne nouvelle : notre distributeur artisanal juste à côté reste ouvert 24h/24 !'
      : '';
    return {
      id,
      tone: 'alert',
      title: 'Fermeture exceptionnelle',
      message: `${baseMsg}${distribMsg}`,
      ctaLabel: input.redirectToDistributor ? 'Voir le distributeur 24/7' : undefined,
      ctaTarget: input.redirectToDistributor ? '#distributeur' : undefined,
      dismissible: true,
    };
  }

  if (input.kind === 'distributor_state') {
    const singleDay = input.startDate === input.endDate;
    const periodText = singleDay
      ? `le ${formatDateStrFrench(input.startDate)}`
      : `du ${formatDateStrFrench(input.startDate)} au ${formatDateStrFrench(input.endDate)} inclus`;

    if (input.distributorState === 'available_notice') {
      return {
        id,
        tone: 'positive',
        title: 'Distributeur 24h/24 fraîchement garni',
        message:
          'Nos pizzas fraîches artisanales sont disponibles dans le distributeur juste à côté de la pizzeria !',
        ctaLabel: 'Voir le distributeur',
        ctaTarget: '#distributeur',
        dismissible: true,
      };
    }
    // Par défaut 'maintenance'
    return {
      id,
      tone: 'dark',
      title: 'Distributeur 24h/24 en maintenance',
      message: `Notre distributeur à pizzas est temporairement indisponible ${periodText}.`,
      dismissible: true,
    };
  }

  // 'custom_info'
  return {
    id,
    tone: mapCustomStyleToTone(input.style),
    title: input.title.trim() || 'Titre du message',
    message: input.message.trim() || 'Aperçu de votre texte d’information…',
    dismissible: true,
  };
}

export interface UpcomingOpenHoliday {
  id: FrenchHolidayId;
  label: string;
  dateStr: string;
  isToday: boolean;
  lunch: TimeSlot | null;
  dinner: TimeSlot | null;
}

export interface EvaluatedLiveStatuses {
  banners: RenderedStatusBanner[];
  isPizzeriaExceptionallyClosedToday: boolean;
  activeClosureTitle: string;
  isOpenHolidayToday: boolean;
  openHolidayTodayLabel: string;
  openHolidayTodayLunch: TimeSlot | null;
  openHolidayTodayDinner: TimeSlot | null;
  upcomingOpenHolidays: UpcomingOpenHoliday[];
  distributorStatusMode: DistributorStatusMode;
  distributorStatusText: string;
}

/**
 * Évalue à la date courante (`Europe/Paris`) tous les messages actifs + les jours fériés cochés ouverts (J-10 à J).
 */
export function evaluateLiveSiteStatuses(params: {
  announcements: AnnouncementRecord[];
  openHolidays: FrenchHolidayId[];
  phone: string;
  nowDate?: Date;
}): EvaluatedLiveStatuses {
  const todayStr = getParisTodayDateStr(params.nowDate ?? new Date());
  const banners: RenderedStatusBanner[] = [];

  let isPizzeriaExceptionallyClosedToday = false;
  let activeClosureTitle = '';
  let distributorStatusMode: DistributorStatusMode = 'available';
  let distributorStatusText = 'Distributeur en service 24h/24';

  // Dates couvertes par une fermeture exceptionnelle pour ne pas annoncer un jour férié ouvert pendant des congés
  const closureRanges: { start: string; end: string }[] = [];

  for (const rec of params.announcements) {
    const { displayStartDate } = computeEffectiveWindowMs(rec);
    if (todayStr < displayStartDate || todayStr > rec.endDate) {
      continue;
    }

    if (rec.kind === 'closure') {
      closureRanges.push({ start: rec.startDate, end: rec.endDate });
      if (todayStr < rec.startDate) {
        banners.push(renderAnnouncementInputAsBanner(rec.id, rec, 'pre_announce'));
      } else {
        isPizzeriaExceptionallyClosedToday = true;
        activeClosureTitle = 'Fermeture exceptionnelle';
        banners.push(renderAnnouncementInputAsBanner(rec.id, rec, 'active'));
      }
    } else if (rec.kind === 'distributor_state') {
      if (todayStr >= rec.startDate && todayStr <= rec.endDate) {
        banners.push(renderAnnouncementInputAsBanner(rec.id, rec, 'active'));
        if (rec.distributorState === 'available_notice') {
          distributorStatusMode = 'available';
          distributorStatusText = 'Distributeur fraîchement garni';
        } else {
          distributorStatusMode = 'maintenance';
          distributorStatusText = 'Maintenance temporaire';
        }
      }
    } else if (rec.kind === 'custom_info') {
      if (todayStr >= rec.startDate && todayStr <= rec.endDate) {
        banners.push(renderAnnouncementInputAsBanner(rec.id, rec, 'active'));
      }
    }
  }

  // Jours fériés cochés comme ouverts : annonce automatique de J-10 jusqu'au jour J inclus
  let isOpenHolidayToday = false;
  let openHolidayTodayLabel = '';
  let openHolidayTodayLunch: TimeSlot | null = null;
  let openHolidayTodayDinner: TimeSlot | null = null;
  const upcomingOpenHolidays: UpcomingOpenHoliday[] = [];

  for (const rawHolidayEntry of params.openHolidays ?? []) {
    const parsedHoliday = parseOpenHolidayEntry(rawHolidayEntry);
    const holidayId = parsedHoliday.id;
    const { dateStr, shortLabel } = getNextOccurrenceForHoliday(holidayId, todayStr);
    const overlapsClosure = closureRanges.some(
      (r) => dateStr >= r.start && dateStr <= r.end
    );
    if (overlapsClosure) continue;

    const announceStart = addDaysToDateStr(dateStr, -10);
    if (todayStr >= announceStart && todayStr <= dateStr) {
      const cleanTel = `tel:${params.phone.replace(/\s+/g, '')}`;
      const hoursSummary = formatHolidayHoursSummary(parsedHoliday.lunch, parsedHoliday.dinner);
      const hoursSuffix = hoursSummary ? ` (${hoursSummary})` : '';
      const isToday = todayStr === dateStr;

      upcomingOpenHolidays.push({
        id: holidayId,
        label: shortLabel,
        dateStr,
        isToday,
        lunch: parsedHoliday.lunch,
        dinner: parsedHoliday.dinner,
      });

      if (isToday) {
        isOpenHolidayToday = true;
        openHolidayTodayLabel = shortLabel;
        openHolidayTodayLunch = parsedHoliday.lunch;
        openHolidayTodayDinner = parsedHoliday.dinner;
        banners.push({
          id: `holiday-${holidayId}-${dateStr}`,
          tone: 'positive',
          title: `Ouvert aujourd’hui (${shortLabel})`,
          message: `La Pizz’à Jo est ouverte en ce jour férié${hoursSuffix} ! Commandes par téléphone au ${params.phone}.`,
          ctaLabel: `Appeler le ${params.phone}`,
          ctaTarget: cleanTel,
          dismissible: true,
        });
      } else {
        banners.push({
          id: `holiday-${holidayId}-${dateStr}`,
          tone: 'positive',
          title: `Ouverture jour férié — ${shortLabel}`,
          message: `La Pizz’à Jo sera ouverte le ${formatDateStrFrench(dateStr, true)}${hoursSuffix} ! Pensez à réserver au ${params.phone}.`,
          ctaLabel: 'Voir nos horaires',
          ctaTarget: '#horaires',
          dismissible: true,
        });
      }
    }
  }

  upcomingOpenHolidays.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

  return {
    banners,
    isPizzeriaExceptionallyClosedToday,
    activeClosureTitle,
    isOpenHolidayToday,
    openHolidayTodayLabel,
    openHolidayTodayLunch,
    openHolidayTodayDinner,
    upcomingOpenHolidays,
    distributorStatusMode,
    distributorStatusText,
  };
}

export interface AnnouncementConflict {
  idA: string;
  idB: string;
  message: string;
}

function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

function formatPeriodShort(startDate: string, endDate: string): string {
  return startDate === endDate
    ? `le ${formatDateStrShortFrench(startDate)}`
    : `du ${formatDateStrShortFrench(startDate)} au ${formatDateStrShortFrench(endDate)}`;
}

function checkPairConflict(
  a: AnnouncementInput & { id?: string },
  b: AnnouncementInput & { id?: string }
): string | null {
  if (!a.startDate || !a.endDate || !b.startDate || !b.endDate) return null;
  if (!datesOverlap(a.startDate, a.endDate, b.startDate, b.endDate)) return null;

  const periodA = formatPeriodShort(a.startDate, a.endDate);
  const periodB = formatPeriodShort(b.startDate, b.endDate);

  if (a.kind === 'closure' && b.kind === 'closure') {
    return `Chevauchement de fermetures exceptionnelles (${periodA} et ${periodB}).`;
  }

  if (a.kind === 'distributor_state' && b.kind === 'distributor_state') {
    if (a.distributorState !== b.distributorState) {
      return `États du distributeur contradictoires sur des dates communes (${periodA} : ${
        a.distributorState === 'maintenance' ? 'maintenance' : 'disponible'
      } vs ${periodB} : ${b.distributorState === 'maintenance' ? 'maintenance' : 'disponible'}).`;
    }
    return `Chevauchement de deux messages sur l’état du distributeur (${periodA} et ${periodB}).`;
  }

  const closure = a.kind === 'closure' ? a : b.kind === 'closure' ? b : null;
  const dist = a.kind === 'distributor_state' ? a : b.kind === 'distributor_state' ? b : null;
  if (closure && dist && closure.redirectToDistributor && dist.distributorState === 'maintenance') {
    return `Incohérence : une fermeture redirige vers le distributeur 24h/24 (${formatPeriodShort(
      closure.startDate,
      closure.endDate
    )}) alors que le distributeur est marqué en maintenance (${formatPeriodShort(
      dist.startDate,
      dist.endDate
    )}).`;
  }

  return null;
}

/**
 * Détecte les chevauchements et contradictions entre messages de statut enregistrés.
 */
export function detectAnnouncementConflicts(
  announcements: AnnouncementRecord[]
): AnnouncementConflict[] {
  const conflicts: AnnouncementConflict[] = [];
  for (let i = 0; i < announcements.length; i++) {
    for (let j = i + 1; j < announcements.length; j++) {
      const msg = checkPairConflict(announcements[i], announcements[j]);
      if (msg) {
        conflicts.push({
          idA: announcements[i].id,
          idB: announcements[j].id,
          message: msg,
        });
      }
    }
  }
  return conflicts;
}

/**
 * Détecte les conflits potentiels entre un brouillon en cours d'édition et les messages existants.
 */
export function detectDraftConflicts(
  draft: AnnouncementInput,
  existing: AnnouncementRecord[],
  ignoreId?: string
): string[] {
  const warnings: string[] = [];
  for (const item of existing) {
    if (ignoreId && item.id === ignoreId) continue;
    const msg = checkPairConflict(draft, item);
    if (msg) warnings.push(msg);
  }
  return warnings;
}
