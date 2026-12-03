import type { Receipt } from '../types';
import { formatEurFromCents } from './pricing';

export function formatReceiptDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function buildReceiptPlainText(receipt: Receipt): string {
  const { fiscalConfig } = receipt;
  const vatPercent = Math.round(receipt.vatRate * 100);
  const sep = '================================================';
  const dash = '------------------------------------------------';

  const linesText = receipt.lines
    .map((line) => {
      const unit = formatEurFromCents(line.unitPriceCents);
      const total = formatEurFromCents(line.lineTotalCents);
      return `${line.name} (${line.category})\n  ${line.quantity} x ${unit} = ${total}`;
    })
    .join('\n');

  const paymentDetails: string[] = [
    `Método de pago: ${receipt.paymentMethod}`,
  ];
  if (
    receipt.paymentMethod === 'Efectivo' &&
    receipt.cashTenderedCents !== undefined &&
    receipt.cashChangeCents !== undefined
  ) {
    paymentDetails.push(
      `Entregado:      ${formatEurFromCents(receipt.cashTenderedCents)}`,
    );
    paymentDetails.push(
      `Cambio:         ${formatEurFromCents(receipt.cashChangeCents)}`,
    );
  }

  return [
    sep,
    fiscalConfig.tradeName.toUpperCase(),
    fiscalConfig.legalName,
    `NIF/CIF: ${fiscalConfig.nif}`,
    fiscalConfig.address,
    `Tel: ${fiscalConfig.phone} · ${fiscalConfig.email}`,
    sep,
    'FACTURA SIMPLIFICADA / TIQUE DE COMPRA',
    `N.º Factura simplificada: ${receipt.number}`,
    `Fecha y hora:             ${formatReceiptDateTime(receipt.issuedAt)}`,
    dash,
    'ARTÍCULOS',
    linesText,
    dash,
    `Base imponible: ${formatEurFromCents(receipt.subtotalBaseCents)}`,
    `IVA (${vatPercent}%):      ${formatEurFromCents(receipt.vatAmountCents)}`,
    `TOTAL (IVA inc.): ${formatEurFromCents(receipt.totalCents)}`,
    dash,
    ...paymentDetails,
    dash,
    'INFORMACIÓN LEGAL Y DE CONSUMO (ESPAÑA)',
    'Conserve este tique como justificante de compra.',
    'Garantía legal de conformidad: 3 años conforme al',
    'RDL 1/2007 (texto refundido LGDCU). Cambios y',
    'devoluciones: 30 días naturales con el artículo',
    'sin usar, etiquetas intactas y tique original.',
    '',
    'AVISO ENTORNO DE PRUEBA / DESARROLLO:',
    'Los datos fiscales del comercio y el tipo de IVA',
    'son orientativos y configurables para pruebas.',
    sep,
  ].join('\n');
}

export function downloadReceiptText(receipt: Receipt): void {
  const content = buildReceiptPlainText(receipt);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `tique-${receipt.number}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
