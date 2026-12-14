const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_5 = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

/**
 * Sélecteur d'heure 24h (HH h MM) insensible à la langue anglaise du navigateur.
 * Valeur attendue et émise au format "HH:MM" (ex : "18:00").
 */
export function FrenchTimeSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (hhmm: string) => void;
}) {
  const [rawH = '18', rawM = '00'] = value.split(':');
  const h = HOURS_24.includes(rawH) ? rawH : '18';
  // Si une minute non multiple de 5 existe, on l'inclut quand même dans les options
  const minuteOptions = MINUTES_5.includes(rawM)
    ? MINUTES_5
    : [...MINUTES_5, rawM].sort();

  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs font-bold text-stone-900">
      <select
        aria-label="Heures (format 24h)"
        value={h}
        onChange={(e) => onChange(`${e.target.value}:${rawM}`)}
        className="bg-transparent focus:outline-none cursor-pointer"
      >
        {HOURS_24.map((hr) => (
          <option key={hr} value={hr}>
            {hr}
          </option>
        ))}
      </select>
      <span className="text-stone-400">h</span>
      <select
        aria-label="Minutes"
        value={rawM}
        onChange={(e) => onChange(`${h}:${e.target.value}`)}
        className="bg-transparent focus:outline-none cursor-pointer"
      >
        {minuteOptions.map((mn) => (
          <option key={mn} value={mn}>
            {mn}
          </option>
        ))}
      </select>
    </span>
  );
}

/**
 * Sélecteur complet Date (Jour / Mois français / Année) + Heure 24h (HH h MM),
 * 100 % indépendant de la locale anglaise du navigateur.
 */
export function FrenchDateTimePicker({
  valueMs,
  onChangeMs,
}: {
  valueMs: number;
  onChangeMs: (nextMs: number) => void;
}) {
  const d = new Date(Number.isFinite(valueMs) ? valueMs : Date.now());
  const year = d.getFullYear();
  const monthIdx = d.getMonth(); // 0..11
  const day = d.getDate(); // 1..31
  const hour = String(d.getHours()).padStart(2, '0');
  const roundedMin = String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0');

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear + i);
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const emit = (next: {
    y?: number;
    m?: number;
    dayNum?: number;
    hStr?: string;
    minStr?: string;
  }) => {
    const ny = next.y ?? year;
    const nm = next.m ?? monthIdx;
    const maxDay = new Date(ny, nm + 1, 0).getDate();
    const nd = Math.min(next.dayNum ?? day, maxDay);
    const nh = Number.parseInt(next.hStr ?? hour, 10);
    const nmin = Number.parseInt(next.minStr ?? roundedMin, 10);
    onChangeMs(new Date(ny, nm, nd, nh, nmin, 0, 0).getTime());
  };

  const formattedPreview = d.toLocaleString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Jour */}
        <select
          aria-label="Jour"
          value={day}
          onChange={(e) => emit({ dayNum: Number(e.target.value) })}
          className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-semibold text-stone-900"
        >
          {days.map((num) => (
            <option key={num} value={num}>
              {String(num).padStart(2, '0')}
            </option>
          ))}
        </select>

        {/* Mois en français */}
        <select
          aria-label="Mois"
          value={monthIdx}
          onChange={(e) => emit({ m: Number(e.target.value) })}
          className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-semibold text-stone-900"
        >
          {FRENCH_MONTHS.map((mName, idx) => (
            <option key={mName} value={idx}>
              {mName}
            </option>
          ))}
        </select>

        {/* Année */}
        <select
          aria-label="Année"
          value={year}
          onChange={(e) => emit({ y: Number(e.target.value) })}
          className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-semibold text-stone-900"
        >
          {years.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>

        <span className="text-xs font-bold text-stone-500 px-1">à</span>

        {/* Heure 24h */}
        <div className="inline-flex items-center gap-1 rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-bold text-stone-900">
          <select
            aria-label="Heure (24h)"
            value={hour}
            onChange={(e) => emit({ hStr: e.target.value })}
            className="bg-transparent focus:outline-none"
          >
            {HOURS_24.map((hr) => (
              <option key={hr} value={hr}>
                {hr}
              </option>
            ))}
          </select>
          <span className="text-stone-400">h</span>
          <select
            aria-label="Minutes"
            value={roundedMin}
            onChange={(e) => emit({ minStr: e.target.value })}
            className="bg-transparent focus:outline-none"
          >
            {MINUTES_5.map((mn) => (
              <option key={mn} value={mn}>
                {mn}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-[11px] font-medium text-stone-500 capitalize">
        📅 {formattedPreview}
      </p>
    </div>
  );
}

/**
 * Sélecteur de DATE uniquement (Jour / Mois en français / Année — sans heures ni minutes),
 * valeur attendue et émise au format "YYYY-MM-DD".
 */
export function FrenchDateOnlyPicker({
  valueDateStr,
  onChangeDateStr,
}: {
  valueDateStr: string;
  onChangeDateStr: (nextDateStr: string) => void;
}) {
  const [rawY, rawM, rawD] = valueDateStr.split('-').map((v) => Number.parseInt(v, 10));
  const now = new Date();
  const year = Number.isFinite(rawY) ? rawY : now.getFullYear();
  const monthIdx = Number.isFinite(rawM) ? Math.max(0, Math.min(11, rawM - 1)) : now.getMonth();
  const maxDaysInitial = new Date(year, monthIdx + 1, 0).getDate();
  const day = Number.isFinite(rawD) ? Math.max(1, Math.min(maxDaysInitial, rawD)) : now.getDate();

  const currentYear = now.getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear + i);
  const days = Array.from({ length: maxDaysInitial }, (_, i) => i + 1);

  const emit = (patch: { y?: number; mIdx?: number; d?: number }) => {
    const ny = patch.y ?? year;
    const nm = patch.mIdx ?? monthIdx;
    const maxD = new Date(ny, nm + 1, 0).getDate();
    const nd = Math.min(patch.d ?? day, maxD);
    const pad = (n: number) => String(n).padStart(2, '0');
    onChangeDateStr(`${ny}-${pad(nm + 1)}-${pad(nd)}`);
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Jour"
        value={day}
        onChange={(e) => emit({ d: Number(e.target.value) })}
        className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-semibold text-stone-900"
      >
        {days.map((num) => (
          <option key={num} value={num}>
            {String(num).padStart(2, '0')}
          </option>
        ))}
      </select>

      <select
        aria-label="Mois"
        value={monthIdx}
        onChange={(e) => emit({ mIdx: Number(e.target.value) })}
        className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-semibold text-stone-900"
      >
        {FRENCH_MONTHS.map((mName, idx) => (
          <option key={mName} value={idx}>
            {mName}
          </option>
        ))}
      </select>

      <select
        aria-label="Année"
        value={year}
        onChange={(e) => emit({ y: Number(e.target.value) })}
        className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm font-semibold text-stone-900"
      >
        {years.map((yr) => (
          <option key={yr} value={yr}>
            {yr}
          </option>
        ))}
      </select>
    </div>
  );
}
