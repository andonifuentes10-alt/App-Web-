import type { LedDayConfig, NeonTheme } from '../types';

export const DEFAULT_NEON_ID = 'azul';

/**
 * Curated palette of neon themes selectable by the user and persisted across sessions.
 */
export const NEON_THEMES: readonly NeonTheme[] = [
  {
    id: 'azul',
    name: 'Azul Eléctrico',
    hex: '#00A8FF',
    secondaryHex: '#5CE1FF',
    coreHex: '#E8FBFF',
    textHex: '#9AEFFF',
    inkOnAccent: '#030D19',
  },
  {
    id: 'cian',
    name: 'Cian Turquesa',
    hex: '#00E5FF',
    secondaryHex: '#70F8FF',
    coreHex: '#EBFFFF',
    textHex: '#9DFBFF',
    inkOnAccent: '#031317',
  },
  {
    id: 'menta',
    name: 'Verde Menta',
    hex: '#00F5B8',
    secondaryHex: '#6EFFD8',
    coreHex: '#ECFFF9',
    textHex: '#9DFFE4',
    inkOnAccent: '#02140F',
  },
  {
    id: 'verde',
    name: 'Verde Matrix',
    hex: '#00EB6A',
    secondaryHex: '#69FFAD',
    coreHex: '#ECFFF4',
    textHex: '#9AFFC7',
    inkOnAccent: '#03140A',
  },
  {
    id: 'lima',
    name: 'Lima Ácido',
    hex: '#A3FF12',
    secondaryHex: '#C8FF66',
    coreHex: '#F7FFE8',
    textHex: '#D8FF8F',
    inkOnAccent: '#0B1402',
  },
  {
    id: 'amarillo',
    name: 'Amarillo Láser',
    hex: '#FFE600',
    secondaryHex: '#FFF176',
    coreHex: '#FFFDE8',
    textHex: '#FFF59D',
    inkOnAccent: '#141102',
  },
  {
    id: 'naranja',
    name: 'Naranja Neón',
    hex: '#FF7A00',
    secondaryHex: '#FFAD5C',
    coreHex: '#FFF3E8',
    textHex: '#FFC68A',
    inkOnAccent: '#190C02',
  },
  {
    id: 'rojo',
    name: 'Rojo Carmesí',
    hex: '#FF1E38',
    secondaryHex: '#FF6B7D',
    coreHex: '#FFEBEE',
    textHex: '#FF9EAA',
    inkOnAccent: '#FFFFFF',
  },
  {
    id: 'rosa',
    name: 'Rosa Fucsia',
    hex: '#FF2495',
    secondaryHex: '#FF78BF',
    coreHex: '#FFEBF5',
    textHex: '#FFA8D6',
    inkOnAccent: '#FFFFFF',
  },
  {
    id: 'magenta',
    name: 'Magenta Cyber',
    hex: '#D900FF',
    secondaryHex: '#EE75FF',
    coreHex: '#FBEBFF',
    textHex: '#F4A3FF',
    inkOnAccent: '#FFFFFF',
  },
  {
    id: 'morado',
    name: 'Morado UV',
    hex: '#8B5CF6',
    secondaryHex: '#B794FF',
    coreHex: '#F3EEFF',
    textHex: '#CEB8FF',
    inkOnAccent: '#FFFFFF',
  },
  {
    id: 'blanco',
    name: 'Blanco Hielo',
    hex: '#C4E2FF',
    secondaryHex: '#F0F7FF',
    coreHex: '#FFFFFF',
    textHex: '#F0F7FF',
    inkOnAccent: '#050912',
  },
] as const;

export function getNeonThemeById(id: string): NeonTheme {
  return NEON_THEMES.find((theme) => theme.id === id) ?? NEON_THEMES[0];
}

function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return '0, 168, 255';
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}

/**
 * Generates all CSS custom properties needed so the full neon frame, glows,
 * ambient gradients, buttons, active tabs, and borders adapt to the selected color.
 */
export function buildNeonCssVars(
  theme: NeonTheme,
  intenseMode: boolean,
): Record<string, string> {
  const primaryRgb = hexToRgbTuple(theme.hex);
  const secondaryRgb = hexToRgbTuple(theme.secondaryHex);

  return {
    '--led-color': theme.hex,
    '--led-secondary': theme.secondaryHex,
    '--led-core': theme.coreHex,
    '--led-text': theme.textHex,
    '--led-ink': theme.inkOnAccent,
    '--led-glow': intenseMode ? `rgba(${primaryRgb}, 0.85)` : `rgba(${primaryRgb}, 0.55)`,
    '--led-deep': intenseMode ? `rgba(${primaryRgb}, 0.56)` : `rgba(${primaryRgb}, 0.32)`,
    '--led-soft': intenseMode ? `rgba(${primaryRgb}, 0.17)` : `rgba(${primaryRgb}, 0.10)`,
    '--led-soft-strong': intenseMode
      ? `rgba(${primaryRgb}, 0.24)`
      : `rgba(${primaryRgb}, 0.15)`,
    '--led-ambient-top': intenseMode
      ? `rgba(${primaryRgb}, 0.15)`
      : `rgba(${primaryRgb}, 0.09)`,
    '--led-ambient-side': intenseMode
      ? `rgba(${secondaryRgb}, 0.08)`
      : `rgba(${secondaryRgb}, 0.05)`,
    '--led-border': `rgba(${secondaryRgb}, 0.28)`,
    '--led-border-strong': `rgba(${secondaryRgb}, 0.58)`,
    '--led-sheen-mid': `rgba(${secondaryRgb}, 0.20)`,
    '--led-sheen-end': `rgba(${primaryRgb}, 0.30)`,
    '--border-hairline': `rgba(${secondaryRgb}, 0.16)`,
  };
}

/**
 * Exact 7-day cyclic LED sequence kept for compatibility & tests:
 * 1. Rojo -> 2. Naranja -> 3. Verde -> 4. Azul -> 5. Morado -> 6. Rosa -> 7. Amarillo -> (repeats)
 */
export const LED_CYCLE: readonly LedDayConfig[] = [
  {
    dayNumber: 1,
    id: 'rojo',
    name: 'Rojo',
    hex: '#FF1E38',
    secondaryHex: '#FF5C70',
    glowRgba: 'rgba(255, 30, 56, 0.72)',
    softBg: 'rgba(255, 30, 56, 0.16)',
    inkOnAccent: '#FFFFFF',
  },
  {
    dayNumber: 2,
    id: 'naranja',
    name: 'Naranja',
    hex: '#FF7A00',
    secondaryHex: '#FFA838',
    glowRgba: 'rgba(255, 122, 0, 0.72)',
    softBg: 'rgba(255, 122, 0, 0.16)',
    inkOnAccent: '#090A0F',
  },
  {
    dayNumber: 3,
    id: 'verde',
    name: 'Verde',
    hex: '#00EB6A',
    secondaryHex: '#5CFF9D',
    glowRgba: 'rgba(0, 235, 106, 0.68)',
    softBg: 'rgba(0, 235, 106, 0.15)',
    inkOnAccent: '#05120A',
  },
  {
    dayNumber: 4,
    id: 'azul',
    name: 'Azul',
    hex: '#1F85FF',
    secondaryHex: '#63ADFF',
    glowRgba: 'rgba(31, 133, 255, 0.72)',
    softBg: 'rgba(31, 133, 255, 0.16)',
    inkOnAccent: '#FFFFFF',
  },
  {
    dayNumber: 5,
    id: 'morado',
    name: 'Morado',
    hex: '#A842FF',
    secondaryHex: '#C985FF',
    glowRgba: 'rgba(168, 66, 255, 0.72)',
    softBg: 'rgba(168, 66, 255, 0.16)',
    inkOnAccent: '#FFFFFF',
  },
  {
    dayNumber: 6,
    id: 'rosa',
    name: 'Rosa',
    hex: '#FF2495',
    secondaryHex: '#FF70BA',
    glowRgba: 'rgba(255, 36, 149, 0.72)',
    softBg: 'rgba(255, 36, 149, 0.16)',
    inkOnAccent: '#FFFFFF',
  },
  {
    dayNumber: 7,
    id: 'amarillo',
    name: 'Amarillo',
    hex: '#FFE600',
    secondaryHex: '#FFF066',
    glowRgba: 'rgba(255, 230, 0, 0.72)',
    softBg: 'rgba(255, 230, 0, 0.16)',
    inkOnAccent: '#0A0B0F',
  },
] as const;

const MS_PER_DAY = 86_400_000;

/**
 * Converts a local calendar date (year, month, day) into an integer UTC day count
 * so consecutive calendar days always increment by exactly +1 without DST drift.
 */
export function getLocalCalendarDayCount(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY);
}

/**
 * Parses an ISO date input string ("YYYY-MM-DD") into a local Date at midday.
 */
export function parseLocalDateInput(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day, 12, 0, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

/**
 * Returns the LED configuration for a given date following the 7-day cycle.
 * Each calendar day advances exactly 1 position (1..7 -> 1).
 */
export function getLedConfigForDate(date: Date): LedDayConfig {
  const dayCount = getLocalCalendarDayCount(date);
  const index = ((dayCount % 7) + 7) % 7;
  return LED_CYCLE[index];
}

export function getLedConfigByDayNumber(dayNumber: number): LedDayConfig {
  const index = (((dayNumber - 1) % 7) + 7) % 7;
  return LED_CYCLE[index];
}

export function formatDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
