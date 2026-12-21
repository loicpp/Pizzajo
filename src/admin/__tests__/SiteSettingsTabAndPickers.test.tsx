import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG } from '../../shared/defaultCatalog';
import { cloneCatalog, parseOpenHolidayEntry } from '../../shared/scheduleUtils';
import type { CatalogData } from '../../shared/types';
import {
  FrenchDateOnlyPicker,
  FrenchDateTimePicker,
  FrenchTimeSelect,
} from '../components/FrenchDateTimeInputs';
import { SiteSettingsTab } from '../components/SiteSettingsTab';

function SiteSettingsHarness({ onSpy }: { onSpy?: (c: CatalogData) => void }) {
  const [catalog, setCatalog] = useState(() => cloneCatalog(DEFAULT_CATALOG));
  return (
    <SiteSettingsTab
      catalog={catalog}
      baseCatalog={cloneCatalog(DEFAULT_CATALOG)}
      onChange={(next) => {
        setCatalog(next);
        onSpy?.(next);
      }}
    />
  );
}

describe('SiteSettingsTab', () => {
  it('updates day closed status, toggles lunch/dinner slots, toggles holidays, and edits contact', async () => {
    const user = userEvent.setup();
    const onSpy = vi.fn();
    render(<SiteSettingsHarness onSpy={onSpy} />);

    // Toggle Monday (closed by default) to open
    const closedCheckboxes = screen.getAllByRole('checkbox', { name: /fermé/i });
    await user.click(closedCheckboxes[0]);
    expect((onSpy.mock.calls[0][0] as CatalogData).generalInfo.schedule[0].closed).toBe(false);

    // Toggle an open holiday (e.g. Noël) -> enables holiday and exposes Midi/Soir checkboxes
    const noelCheckbox = screen.getByRole('checkbox', { name: /noël/i });
    await user.click(noelCheckbox);
    const afterHoliday = onSpy.mock.calls[onSpy.mock.calls.length - 1][0] as CatalogData;
    expect(
      afterHoliday.generalInfo.openHolidays.some((e) => parseOpenHolidayEntry(e).id === 'noel')
    ).toBe(true);
    // Midi checkbox appears for the checked holiday
    expect(screen.getAllByRole('checkbox', { name: /midi/i }).length).toBeGreaterThan(0);

    // Edit phone number -> clearing it displays required warning
    const phoneInput = screen.getByDisplayValue(DEFAULT_CATALOG.generalInfo.contact.phone);
    expect(phoneInput).toHaveAttribute('type', 'tel');
    expect(phoneInput).toHaveAttribute('maxLength', '14');
    await user.clear(phoneInput);
    expect(screen.getByText(/tous les champs de contact sont requis/i)).toBeInTheDocument();
    await user.type(phoneInput, '04112233445');
    expect(phoneInput).toHaveValue('04 11 22 33 44');
    const afterPhone = onSpy.mock.calls[onSpy.mock.calls.length - 1][0] as CatalogData;
    expect(afterPhone.generalInfo.contact.phone).toBe('04 11 22 33 44');
  });

  it('displays warning when opening hour is >= closing hour', () => {
    const badCatalog = cloneCatalog(DEFAULT_CATALOG);
    const thursday = badCatalog.generalInfo.schedule.find((d) => d.dayIndex === 4)!;
    thursday.lunch = { open: '14:00', close: '11:00' };
    render(
      <SiteSettingsTab
        catalog={badCatalog}
        baseCatalog={cloneCatalog(DEFAULT_CATALOG)}
        onChange={() => {}}
      />
    );
    expect(screen.getByText(/l’heure de fermeture doit être postérieure/i)).toBeInTheDocument();
  });
});

describe('FrenchDateTimeInputs', () => {
  it('FrenchTimeSelect supports 24h hours and preserves non-multiple-of-5 minutes', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FrenchTimeSelect value="18:17" onChange={onChange} />);

    const hourSelect = screen.getByLabelText(/heures/i);
    const minSelect = screen.getByLabelText(/minutes/i);
    expect((hourSelect as HTMLSelectElement).value).toBe('18');
    expect((minSelect as HTMLSelectElement).value).toBe('17');

    await user.selectOptions(hourSelect, '19');
    expect(onChange).toHaveBeenCalledWith('19:17');
  });

  it('FrenchDateOnlyPicker clamps day when switching from 31-day month to February', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FrenchDateOnlyPicker valueDateStr="2026-01-31" onChangeDateStr={onChange} />);

    await user.selectOptions(screen.getByLabelText('Mois'), '1'); // février (0-indexed)
    expect(onChange).toHaveBeenCalledWith('2026-02-28');
  });

  it('FrenchDateTimePicker renders preview and emits updated timestamp', async () => {
    const user = userEvent.setup();
    const onChangeMs = vi.fn();
    const initialMs = new Date(2026, 11, 20, 18, 30, 0, 0).getTime();
    render(<FrenchDateTimePicker valueMs={initialMs} onChangeMs={onChangeMs} />);

    await user.selectOptions(screen.getByLabelText(/heure \(24h\)/i), '20');
    expect(onChangeMs).toHaveBeenCalledTimes(1);
    const emitted = new Date(onChangeMs.mock.calls[0][0]);
    expect(emitted.getHours()).toBe(20);
    expect(emitted.getMinutes()).toBe(30);
  });
});
