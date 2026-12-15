import { describe, expect, it } from 'vitest';
import { diffCatalogs, selectBackupsToPrune } from '../catalogDiff';
import { DEFAULT_CATALOG } from '../defaultCatalog';
import { cloneCatalog, computeOpenStatus, parseOpenHolidayEntry, serializeOpenHolidayEntry } from '../scheduleUtils';
import {
  addDaysToDateStr,
  computeEffectiveWindowMs,
  detectAnnouncementConflicts,
  detectDraftConflicts,
  evaluateLiveSiteStatuses,
  formatDateStrFrench,
  formatDateStrShortFrench,
  getFrenchHolidayDateForYear,
  getNextOccurrenceForHoliday,
  renderAnnouncementInputAsBanner,
} from '../statusEngine';
import type { AnnouncementRecord, CatalogReleaseRecord } from '../types';

function makeRelease(
  id: string,
  versionNumber: number,
  effectiveAtMs: number,
  status: 'published' | 'cancelled' = 'published'
): CatalogReleaseRecord {
  return {
    id,
    versionNumber,
    status,
    effectiveAtMs,
    createdAtMs: effectiveAtMs,
    updatedAtMs: effectiveAtMs,
    createdByUid: 'u1',
    changeSummary: `v${versionNumber}`,
    restoredFromVersion: 0,
    catalog: cloneCatalog(DEFAULT_CATALOG),
  };
}

describe('statusEngine: French holidays & date helpers', () => {
  it('computes fixed and movable French holidays accurately', () => {
    expect(getFrenchHolidayDateForYear('jour-de-lan', 2026)).toBe('2026-01-01');
    expect(getFrenchHolidayDateForYear('noel', 2026)).toBe('2026-12-25');
    // Pâques 2026 = 5 avril -> Lundi de Pâques = 6 avril
    expect(getFrenchHolidayDateForYear('lundi-de-paques', 2026)).toBe('2026-04-06');
    // Ascension 2026 = +39 jours après Pâques = 14 mai
    expect(getFrenchHolidayDateForYear('ascension', 2026)).toBe('2026-05-14');
    // Pentecôte 2026 = +50 jours après Pâques = 25 mai
    expect(getFrenchHolidayDateForYear('lundi-de-pentecote', 2026)).toBe('2026-05-25');
  });

  it('finds next occurrence in current or next year', () => {
    const before = getNextOccurrenceForHoliday('noel', '2026-12-20');
    expect(before.dateStr).toBe('2026-12-25');
    const after = getNextOccurrenceForHoliday('noel', '2026-12-26');
    expect(after.dateStr).toBe('2027-12-25');
  });

  it('adds days and formats French dates', () => {
    expect(addDaysToDateStr('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDaysToDateStr('2024-02-28', 1)).toBe('2024-02-29'); // leap year
    expect(formatDateStrShortFrench('2026-12-25')).toMatch(/25/);
    expect(formatDateStrFrench('2026-12-25', true)).toMatch(/2026/);
  });
});

describe('statusEngine: evaluateLiveSiteStatuses', () => {
  it('handles distributor_state (maintenance vs available_notice) and custom_info banners', () => {
    const maintWin = computeEffectiveWindowMs({
      kind: 'distributor_state',
      startDate: '2026-12-14',
      endDate: '2026-12-16',
      redirectToDistributor: false,
      announceDaysBefore: 0,
      distributorState: 'maintenance',
      style: 'info',
      title: '',
      message: '',
    });
    const infoWin = computeEffectiveWindowMs({
      kind: 'custom_info',
      startDate: '2026-12-14',
      endDate: '2026-12-15',
      redirectToDistributor: false,
      announceDaysBefore: 0,
      distributorState: '',
      style: 'highlight',
      title: 'Promo Soirée',
      message: 'Boisson offerte dès 3 pizzas.',
    });

    const records: AnnouncementRecord[] = [
      {
        id: 'm1',
        kind: 'distributor_state',
        startDate: '2026-12-14',
        endDate: '2026-12-16',
        redirectToDistributor: false,
        announceDaysBefore: 0,
        distributorState: 'maintenance',
        style: 'info',
        title: '',
        message: '',
        startsAtMs: maintWin.startsAtMs,
        endsAtMs: maintWin.endsAtMs,
        createdAtMs: 1,
        updatedAtMs: 1,
        createdByUid: 'u1',
      },
      {
        id: 'c1',
        kind: 'custom_info',
        startDate: '2026-12-14',
        endDate: '2026-12-15',
        redirectToDistributor: false,
        announceDaysBefore: 0,
        distributorState: '',
        style: 'highlight',
        title: 'Promo Soirée',
        message: 'Boisson offerte dès 3 pizzas.',
        startsAtMs: infoWin.startsAtMs,
        endsAtMs: infoWin.endsAtMs,
        createdAtMs: 2,
        updatedAtMs: 2,
        createdByUid: 'u1',
      },
    ];

    const res = evaluateLiveSiteStatuses({
      announcements: records,
      openHolidays: ['noel'],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-14T15:00:00Z'),
    });

    expect(res.distributorStatusMode).toBe('maintenance');
    expect(res.banners.length).toBe(2);
    expect(res.banners.some((b) => b.title === 'Promo Soirée' && b.tone === 'highlight')).toBe(true);
    // 14 déc -> Noël est dans 11 jours -> pas encore annoncé (D-10)
    expect(res.banners.some((b) => b.id.startsWith('holiday-'))).toBe(false);
  });

  it('renders available_notice and closure without distributor redirect', () => {
    const avail = renderAnnouncementInputAsBanner(
      'a1',
      {
        kind: 'distributor_state',
        startDate: '2026-12-14',
        endDate: '2026-12-14',
        redirectToDistributor: false,
        announceDaysBefore: 0,
        distributorState: 'available_notice',
        style: 'info',
        title: '',
        message: '',
      },
      'active'
    );
    expect(avail.title).toMatch(/24h\/24/);
    expect(avail.ctaTarget).toBe('#distributeur');

    const closureNoRedir = renderAnnouncementInputAsBanner(
      'c2',
      {
        kind: 'closure',
        startDate: '2026-12-20',
        endDate: '2026-12-20',
        redirectToDistributor: false,
        announceDaysBefore: 2,
        distributorState: '',
        style: 'info',
        title: '',
        message: '',
      },
      'active'
    );
    expect(closureNoRedir.ctaTarget).toBeUndefined();
    expect(closureNoRedir.message).toMatch(/distributeur 24h\/24 est également indisponible/i);

    // Pre-announce vs active evaluation when distributor is also closed (!redirectToDistributor)
    const win = computeEffectiveWindowMs({
      kind: 'closure',
      startDate: '2026-12-20',
      endDate: '2026-12-22',
      redirectToDistributor: false,
      announceDaysBefore: 3,
      distributorState: '',
      style: 'info',
      title: '',
      message: '',
    });
    const recBothClosed: AnnouncementRecord = {
      id: 'cl-both',
      kind: 'closure',
      startDate: '2026-12-20',
      endDate: '2026-12-22',
      redirectToDistributor: false,
      announceDaysBefore: 3,
      distributorState: '',
      style: 'info',
      title: '',
      message: '',
      startsAtMs: win.startsAtMs,
      endsAtMs: win.endsAtMs,
      createdAtMs: 1,
      updatedAtMs: 1,
      createdByUid: 'u1',
    };

    // During pre-announce (18 dec): distributor stays available
    const preRes = evaluateLiveSiteStatuses({
      announcements: [recBothClosed],
      openHolidays: [],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-18T12:00:00Z'),
    });
    expect(preRes.distributorStatusMode).toBe('available');
    expect(preRes.banners[0].message).toMatch(/sera également fermé/i);

    // During closure (21 dec): distributor automatically switches to closed (not maintenance wrench)
    const activeRes = evaluateLiveSiteStatuses({
      announcements: [recBothClosed],
      openHolidays: [],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-21T12:00:00Z'),
    });
    expect(activeRes.isPizzeriaExceptionallyClosedToday).toBe(true);
    expect(activeRes.distributorStatusMode).toBe('closed');
    expect(activeRes.distributorStatusText).toBe('Distributeur fermé temporairement');
  });
});

describe('catalogDiff & selectBackupsToPrune', () => {
  it('detects no changes on identical catalogs', () => {
    const base = cloneCatalog(DEFAULT_CATALOG);
    const draft = cloneCatalog(DEFAULT_CATALOG);
    const diff = diffCatalogs(base, draft);
    expect(diff.hasChanges).toBe(false);
    expect(diff.totalChanges).toBe(0);
  });

  it('detects additions, removals, price/field changes across pizzas, categories, ingredients, and generalInfo', () => {
    const base = cloneCatalog(DEFAULT_CATALOG);
    const draft = cloneCatalog(DEFAULT_CATALOG);

    // Add pizza, remove pizza, modify price
    draft.pizzas[0].priceCents += 100;
    draft.pizzas.pop();
    draft.pizzas.push({
      ...base.pizzas[0],
      id: 'nouvelle-test',
      name: 'Nouvelle Test',
      order: 99,
    });

    // Category rename & add
    draft.categories[0].name = 'Classiques';
    draft.categories.push({ id: 'ete', name: 'Été', description: '', order: 9 });

    // Ingredient add & modify
    draft.ingredients[0].isVegetarian = !draft.ingredients[0].isVegetarian;
    draft.ingredients.push({ id: 'truffe', name: 'Truffe', category: 'legume', isVegetarian: true });

    // GeneralInfo
    draft.generalInfo.pizzaDiameterCm = 35;
    draft.generalInfo.meatCheeseExtraCents += 50;
    draft.generalInfo.openHolidays = ['noel'];
    draft.generalInfo.contact.phone = '04 00 00 00 00';
    draft.generalInfo.schedule[0].closed = false;

    const diff = diffCatalogs(base, draft);
    expect(diff.hasChanges).toBe(true);
    expect(diff.totalChanges).toBeGreaterThanOrEqual(10);
    expect(diff.autoSummary).toContain('Nouvelle Test');
  });

  it('prunes old past/cancelled backups while preserving active live and future scheduled releases', () => {
    const now = 1_000_000;
    const releases: CatalogReleaseRecord[] = [
      makeRelease('r-future', 6, now + 50_000, 'published'),
      makeRelease('r-live', 5, now - 1_000, 'published'),
      makeRelease('r-past-4', 4, now - 2_000, 'published'),
      makeRelease('r-past-3', 3, now - 3_000, 'published'),
      makeRelease('r-past-2', 2, now - 4_000, 'cancelled'),
      makeRelease('r-past-1', 1, now - 5_000, 'published'),
    ];

    const toPrune = selectBackupsToPrune(releases, now, 3);
    const prunedIds = toPrune.map((r) => r.id);
    expect(prunedIds).not.toContain('r-future');
    expect(prunedIds).not.toContain('r-live');
    expect(prunedIds).toEqual(['r-past-2', 'r-past-1']);
  });
});

describe('holiday lunch/dinner schedules & announcement conflict detection', () => {
  it('serializes/parses holiday hours, populates upcomingOpenHolidays (J-10..J), and evaluates computeOpenStatus', () => {
    const serialized = serializeOpenHolidayEntry(
      'noel',
      { open: '11:00', close: '13:00' },
      { open: '18:00', close: '21:00' }
    );
    expect(parseOpenHolidayEntry(serialized)).toEqual({
      id: 'noel',
      lunch: { open: '11:00', close: '13:00' },
      dinner: { open: '18:00', close: '21:00' },
      hasExplicitSchedule: true,
    });

    // 18 décembre 2026 = J-7 avant Noël -> dans upcomingOpenHolidays avec horaires
    const res = evaluateLiveSiteStatuses({
      announcements: [],
      openHolidays: [serialized as 'noel'],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-18T12:00:00Z'),
    });
    expect(res.upcomingOpenHolidays).toHaveLength(1);
    expect(res.upcomingOpenHolidays[0].label).toBe('Noël');
    expect(res.banners[0].message).toContain('Midi 11h - 13h');

    // Jour de Noël à 15h00 (entre midi et soir) -> fermé jusqu'à 18h
    const closedBetweenSlots = computeOpenStatus(
      DEFAULT_CATALOG.generalInfo.schedule,
      {
        isOpenHolidayToday: true,
        openHolidayTodayLabel: 'Noël',
        openHolidayTodayLunch: { open: '11:00', close: '13:00' },
        openHolidayTodayDinner: { open: '18:00', close: '21:00' },
      },
      new Date('2026-12-25T14:00:00Z')
    );
    expect(closedBetweenSlots.isOpen).toBe(false);
    expect(closedBetweenSlots.label).toContain('Ouvre à 18h');
  });

  it('detects overlapping closures, contradictory distributor states, and redirect-vs-maintenance conflicts', () => {
    const closureA: AnnouncementRecord = {
      id: 'c1',
      kind: 'closure',
      startDate: '2026-12-20',
      endDate: '2026-12-25',
      redirectToDistributor: true,
      announceDaysBefore: 2,
      distributorState: '',
      style: 'info',
      title: '',
      message: '',
      startsAtMs: 1,
      endsAtMs: 2,
      createdAtMs: 1,
      updatedAtMs: 1,
      createdByUid: 'u1',
    };
    const closureB: AnnouncementRecord = {
      ...closureA,
      id: 'c2',
      startDate: '2026-12-24',
      endDate: '2026-12-27',
    };
    const distMaint: AnnouncementRecord = {
      ...closureA,
      id: 'd1',
      kind: 'distributor_state',
      startDate: '2026-12-22',
      endDate: '2026-12-23',
      redirectToDistributor: false,
      distributorState: 'maintenance',
    };
    const distAvail: AnnouncementRecord = {
      ...distMaint,
      id: 'd2',
      startDate: '2026-12-23',
      endDate: '2026-12-24',
      distributorState: 'available_notice',
    };

    const conflicts = detectAnnouncementConflicts([closureA, closureB, distMaint, distAvail]);
    expect(conflicts.some((c) => c.message.includes('Chevauchement de fermetures'))).toBe(true);
    expect(conflicts.some((c) => c.message.includes('États du distributeur contradictoires'))).toBe(
      true
    );
    expect(conflicts.some((c) => c.message.includes('redirige vers le distributeur'))).toBe(true);

    // Non-overlapping draft produces 0 warnings
    const nonOverlapping = detectDraftConflicts(
      { ...closureA, startDate: '2027-01-10', endDate: '2027-01-12' },
      [closureA, distMaint]
    );
    expect(nonOverlapping).toHaveLength(0);
  });

  it('maps upcoming closure dates (16 to 18 Dec) onto Mercredi, Jeudi, Vendredi when today is Mardi 15 Dec', () => {
    const win = computeEffectiveWindowMs({
      kind: 'closure',
      startDate: '2026-12-16',
      endDate: '2026-12-18',
      redirectToDistributor: true,
      announceDaysBefore: 5,
      distributorState: '',
      style: 'info',
      title: '',
      message: '',
    });
    const rec: AnnouncementRecord = {
      id: 'vac-dec',
      kind: 'closure',
      startDate: '2026-12-16',
      endDate: '2026-12-18',
      redirectToDistributor: true,
      announceDaysBefore: 5,
      distributorState: '',
      style: 'info',
      title: '',
      message: '',
      startsAtMs: win.startsAtMs,
      endsAtMs: win.endsAtMs,
      createdAtMs: 1,
      updatedAtMs: 1,
      createdByUid: 'u1',
    };

    const evaluated = evaluateLiveSiteStatuses({
      announcements: [rec],
      openHolidays: [],
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-15T12:00:00Z'), // Mardi 15 déc. 2026
    });

    // 3 = Mercredi (16), 4 = Jeudi (17), 5 = Vendredi (18)
    expect(Object.keys(evaluated.upcomingClosuresByDayIndex).map(Number).sort()).toEqual([3, 4, 5]);
    expect(evaluated.upcomingClosuresByDayIndex[3].dateStr).toBe('2026-12-16');
    expect(evaluated.upcomingClosuresByDayIndex[4].dateStr).toBe('2026-12-17');
    expect(evaluated.upcomingClosuresByDayIndex[5].dateStr).toBe('2026-12-18');
  });

  it('orders simultaneous banners by business priority first, then by startDate ascending (ignoring createdAtMs)', () => {
    const mk = (
      id: string,
      partial: Partial<AnnouncementRecord> & Pick<AnnouncementRecord, 'kind' | 'startDate' | 'endDate'>
    ): AnnouncementRecord => {
      const base = {
        redirectToDistributor: true,
        announceDaysBefore: 5,
        distributorState: '' as const,
        style: 'info' as const,
        title: '',
        message: '',
        ...partial,
      };
      const win = computeEffectiveWindowMs(base);
      return {
        ...base,
        id,
        startsAtMs: win.startsAtMs,
        endsAtMs: win.endsAtMs,
        createdAtMs: partial.createdAtMs ?? 1,
        updatedAtMs: 1,
        createdByUid: 'u1',
      };
    };

    // Today = 2026-12-15
    const infoSlateLater = mk('info-later', {
      kind: 'custom_info',
      style: 'info',
      title: 'Info du 15',
      message: 'A',
      startDate: '2026-12-15',
      endDate: '2026-12-20',
      createdAtMs: 999_999, // created most recently, but startDate is 15
    });
    const infoSlateEarlier = mk('info-earlier', {
      kind: 'custom_info',
      style: 'info',
      title: 'Info du 12',
      message: 'B',
      startDate: '2026-12-12',
      endDate: '2026-12-20',
      createdAtMs: 100, // created earlier, startDate is 12 -> should come before info-later!
    });
    const infoWarning = mk('info-warning', {
      kind: 'custom_info',
      style: 'warning',
      title: 'Alerte Rouge',
      message: 'C',
      startDate: '2026-12-15',
      endDate: '2026-12-16',
    });
    const preClosure = mk('closure-pre', {
      kind: 'closure',
      startDate: '2026-12-18',
      endDate: '2026-12-20',
      announceDaysBefore: 5,
    });
    const distMaint = mk('dist-maint', {
      kind: 'distributor_state',
      distributorState: 'maintenance',
      startDate: '2026-12-15',
      endDate: '2026-12-16',
    });
    const activeClosure = mk('closure-active', {
      kind: 'closure',
      startDate: '2026-12-14',
      endDate: '2026-12-16',
      announceDaysBefore: 0,
    });

    const evaluated = evaluateLiveSiteStatuses({
      // Passed in shuffled order
      announcements: [
        infoSlateLater,
        preClosure,
        infoSlateEarlier,
        distMaint,
        infoWarning,
        activeClosure,
      ],
      openHolidays: ['noel'], // J-10 on 2026-12-15 -> priority 9 (last)
      phone: '04 72 19 66 37',
      nowDate: new Date('2026-12-15T12:00:00Z'),
    });

    expect(evaluated.banners.map((b) => b.id)).toEqual([
      'closure-active', // 1. Active closure
      'dist-maint', // 2. Distributor maintenance
      'closure-pre', // 3. Pre-announced closure
      'info-warning', // 4. Custom info (warning)
      'info-earlier', // 7. Custom info (info) with earlier startDate (12 dec)
      'info-later', // 7. Custom info (info) with later startDate (15 dec)
      'holiday-noel-2026-12-25', // 9. Upcoming open holiday
    ]);
  });
});
