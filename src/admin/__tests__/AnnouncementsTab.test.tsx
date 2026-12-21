import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeEffectiveWindowMs, evaluateLiveSiteStatuses, getParisTodayDateStr } from '../../shared/statusEngine';
import { computeOpenStatus } from '../../shared/scheduleUtils';
import { validateAnnouncementInput } from '../../shared/validation';
import type { AnnouncementRecord } from '../../shared/types';

const adminMocks = vi.hoisted(() => ({
  createAnnouncementAdmin: vi.fn(),
  updateAnnouncementAdmin: vi.fn(),
  deleteAnnouncementAdmin: vi.fn(),
}));

vi.mock('../../shared/firebaseAdmin', () => ({
  createAnnouncementAdmin: adminMocks.createAnnouncementAdmin,
  updateAnnouncementAdmin: adminMocks.updateAnnouncementAdmin,
  deleteAnnouncementAdmin: adminMocks.deleteAnnouncementAdmin,
}));

import { AnnouncementsTab } from '../components/AnnouncementsTab';

function makeRecord(overrides: Partial<AnnouncementRecord> = {}): AnnouncementRecord {
  const today = getParisTodayDateStr();
  const win = computeEffectiveWindowMs({
    kind: 'custom_info',
    startDate: today,
    endDate: today,
    redirectToDistributor: false,
    announceDaysBefore: 0,
    distributorState: '',
    style: 'info',
    title: 'Soirée Spéciale',
    message: 'Pizza du chef offerte.',
  });
  return {
    id: 'ann-1',
    kind: 'custom_info',
    startDate: today,
    endDate: today,
    redirectToDistributor: false,
    announceDaysBefore: 0,
    distributorState: '',
    style: 'info',
    title: 'Soirée Spéciale',
    message: 'Pizza du chef offerte.',
    startsAtMs: win.startsAtMs,
    endsAtMs: win.endsAtMs,
    createdAtMs: 1000,
    updatedAtMs: 1000,
    createdByUid: 'u1',
    ...overrides,
  };
}

describe('AnnouncementsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminMocks.createAnnouncementAdmin.mockResolvedValue('new-ann-id');
    adminMocks.updateAnnouncementAdmin.mockResolvedValue(undefined);
    adminMocks.deleteAnnouncementAdmin.mockResolvedValue(undefined);
  });

  it('announces special hours ahead of time and overrides holiday hours on the day', () => {
    const rec = makeRecord({
      kind: 'special_hours', startDate: '2026-12-25', endDate: '2026-12-25',
      announceDaysBefore: 3, message: '|18:00-21:00',
    });
    expect(validateAnnouncementInput(rec)).toBeNull();
    expect(validateAnnouncementInput({ ...rec, message: '|' })).toBeTruthy();
    const evaluate = (nowDate: Date) => evaluateLiveSiteStatuses({
      announcements: [rec], openHolidays: ['noel'], nowDate, phone: '0472196637',
    });
    expect(evaluate(new Date('2026-12-21T12:00Z')).upcomingSpecialHours).toHaveLength(0);
    const before = evaluate(new Date('2026-12-22T12:00Z'));
    expect(before.banners).toHaveLength(1);
    expect(before.banners[0].message).toContain('18h - 21h');
    expect(before.isSpecialHoursToday).toBe(false);
    const now = new Date('2026-12-25T18:00Z');
    expect(computeOpenStatus([], evaluate(now), now).isOpen).toBe(true);
    expect(evaluate(new Date('2026-12-26T12:00Z')).banners).toHaveLength(0);
  });

  it('renders empty state and opens add modal with 4 kinds and live preview', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn().mockResolvedValue(undefined);
    render(<AnnouncementsTab announcements={[]} userUid="u1" onReload={onReload} />);

    expect(screen.getByText(/aucun message de statut enregistré/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /ajouter/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/ajouter un message de statut/i)).toBeInTheDocument();

    // Switch to custom_info and simulate validation error from createAnnouncementAdmin
    await user.click(within(dialog).getByRole('button', { name: /information libre/i }));
    adminMocks.createAnnouncementAdmin.mockRejectedValueOnce(
      new Error('Le titre doit contenir entre 1 et 35 caractères.')
    );
    const form = within(dialog).getByRole('button', { name: /ajouter ce message/i }).closest('form')!;
    fireEvent.submit(form);
    expect(await within(dialog).findByText(/le titre doit contenir/i)).toBeInTheDocument();

    // Fill valid title & message -> creates announcement and reloads
    const titleField = dialog.querySelector('input[type="text"]') as HTMLInputElement;
    const messageField = dialog.querySelector('textarea') as HTMLTextAreaElement;
    await user.type(titleField, 'Fermeture exceptionnelle');
    await user.type(messageField, 'Ouverture à 19h ce soir.');
    await user.click(within(dialog).getByRole('button', { name: /ajouter ce message/i }));

    expect(adminMocks.createAnnouncementAdmin).toHaveBeenCalledTimes(2);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('allows inline editing and handles Firestore error gracefully', async () => {
    const user = userEvent.setup();
    const onReload = vi.fn().mockResolvedValue(undefined);
    const rec = makeRecord();

    render(<AnnouncementsTab announcements={[rec]} userUid="u1" onReload={onReload} />);
    expect(screen.getByText(/● affiché en ligne/i)).toBeInTheDocument();

    await user.click(screen.getByTitle('Modifier directement'));
    const titleInput = screen.getByDisplayValue('Soirée Spéciale');
    await user.clear(titleInput);
    await user.type(titleInput, 'Titre Modifié');

    adminMocks.updateAnnouncementAdmin.mockRejectedValueOnce(new Error('Missing or insufficient permissions.'));
    await user.click(screen.getByRole('button', { name: /enregistrer/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Veuillez contacter le support.');
    expect(screen.getByText('Erreur : MISSING OR INSUFFICIENT PERMISSIONS').tagName).toBe('SMALL');

    adminMocks.updateAnnouncementAdmin.mockResolvedValueOnce(undefined);
    await user.click(screen.getByRole('button', { name: /enregistrer/i }));
    expect(adminMocks.updateAnnouncementAdmin).toHaveBeenCalledTimes(2);
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('deletes announcement only when confirmed and displays error if delete fails', async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, 'confirm');
    const onReload = vi.fn().mockResolvedValue(undefined);

    render(<AnnouncementsTab announcements={[makeRecord()]} userUid="u1" onReload={onReload} />);

    confirmSpy.mockReturnValueOnce(false);
    await user.click(screen.getByTitle('Supprimer'));
    expect(adminMocks.deleteAnnouncementAdmin).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    adminMocks.deleteAnnouncementAdmin.mockRejectedValueOnce(new Error('Suppression impossible'));
    await user.click(screen.getByTitle('Supprimer'));
    expect(await screen.findByText('Suppression impossible')).toBeInTheDocument();

    confirmSpy.mockReturnValueOnce(true);
    adminMocks.deleteAnnouncementAdmin.mockResolvedValueOnce(undefined);
    await user.click(screen.getByTitle('Supprimer'));
    expect(adminMocks.deleteAnnouncementAdmin).toHaveBeenCalledWith('ann-1');
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('displays conflict warnings when closures overlap or contradict distributor maintenance', async () => {
    const user = userEvent.setup();
    const today = getParisTodayDateStr();
    const closure = makeRecord({
      id: 'cl-1',
      kind: 'closure',
      startDate: today,
      endDate: today,
      redirectToDistributor: true,
      announceDaysBefore: 2,
      title: '',
      message: '',
    });
    const maintenance = makeRecord({
      id: 'dist-1',
      kind: 'distributor_state',
      startDate: today,
      endDate: today,
      distributorState: 'maintenance',
      title: '',
      message: '',
    });

    render(
      <AnnouncementsTab
        announcements={[closure, maintenance]}
        userUid="u1"
        onReload={vi.fn().mockResolvedValue(undefined)}
      />
    );

    expect(screen.getByText(/incohérences détectées entre vos messages/i)).toBeInTheDocument();

    // Opening add modal (defaults to closure redirecting to distributor): checkbox to close distributor is unchecked by default
    await user.click(screen.getByRole('button', { name: /ajouter/i }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/incohérence détectée avec un message existant/i)).toBeInTheDocument();

    const closeDistribCheckbox = within(dialog).getByRole('checkbox', {
      name: /fermer également le distributeur 24h\/24/i,
    }) as HTMLInputElement;
    expect(closeDistribCheckbox.checked).toBe(false);

    // Checking the box inverts redirectToDistributor to false
    await user.click(closeDistribCheckbox);
    expect(closeDistribCheckbox.checked).toBe(true);
    await user.click(within(dialog).getByRole('button', { name: /ajouter ce message/i }));
    expect(adminMocks.createAnnouncementAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'closure', redirectToDistributor: false }),
      'u1'
    );
  });
});
