export interface FiscalTotals {
  totalCents: number;
  baseCents: number;
  vatCents: number;
}

export function toCents(euros: number): number {
  return Math.round((Number.isFinite(euros) ? euros : 0) * 100);
}

export function formatEurFromCents(cents: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatEur(euros: number): string {
  return formatEurFromCents(toCents(euros));
}

/**
 * Computes Spanish retail fiscal breakdown from PVP prices (IVA included).
 * Guarantees baseCents + vatCents === totalCents without 1-cent rounding drift.
 */
export function calculateFiscalTotals(
  lines: ReadonlyArray<{ unitPriceCents: number; quantity: number }>,
  vatRate: number,
): FiscalTotals {
  const safeRate = vatRate >= 0 ? vatRate : 0.21;
  const totalCents = lines.reduce(
    (sum, line) => sum + line.unitPriceCents * line.quantity,
    0,
  );
  const baseCents = Math.round(totalCents / (1 + safeRate));
  const vatCents = totalCents - baseCents;
  return {
    totalCents,
    baseCents,
    vatCents,
  };
}

export function calculateCashChangeCents(
  totalCents: number,
  tenderedCents: number,
): number {
  return Math.max(0, tenderedCents - totalCents);
}
