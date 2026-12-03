import type { LedDayConfig } from '../types';

/**
 * Exact 7-day cyclic LED sequence required:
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
