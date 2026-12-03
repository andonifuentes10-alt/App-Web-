import { Download, Printer, ShieldCheck, X } from 'lucide-react';
import type { Receipt } from '../types';
import { formatEurFromCents } from '../utils/pricing';
import { downloadReceiptText, formatReceiptDateTime } from '../utils/receiptExport';

interface ReceiptViewProps {
  receipt: Receipt;
  onClose: () => void;
}

export function ReceiptView({ receipt, onClose }: ReceiptViewProps) {
  const { fiscalConfig } = receipt;
  const vatPercent = Math.round(receipt.vatRate * 100);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Tique de compra">
      <div className="receipt-modal">
        <div className="receipt-modal-actions no-print">
          <span className="receipt-modal-badge">Tique emitido · {receipt.number}</span>
          <div className="receipt-modal-btns">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => downloadReceiptText(receipt)}
            >
              <Download size={15} />
              Descargar .txt
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Imprimir
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Cerrar tique"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <article className="receipt-paper" id="printable-receipt">
          <header className="receipt-header">
            <h2 className="receipt-trade-name">{fiscalConfig.tradeName}</h2>
            <p className="receipt-legal">{fiscalConfig.legalName}</p>
            <p className="receipt-legal">NIF / CIF: {fiscalConfig.nif}</p>
            <p className="receipt-legal">{fiscalConfig.address}</p>
            <p className="receipt-legal">
              Tel: {fiscalConfig.phone} · {fiscalConfig.email}
            </p>
          </header>

          <div className="receipt-divider" />

          <section className="receipt-meta">
            <div className="receipt-doc-title">FACTURA SIMPLIFICADA / TIQUE DE COMPRA</div>
            <div className="receipt-kv">
              <span>N.º Factura simplificada</span>
              <strong>{receipt.number}</strong>
            </div>
            <div className="receipt-kv">
              <span>Fecha y hora</span>
              <span>{formatReceiptDateTime(receipt.issuedAt)}</span>
            </div>
          </section>

          <div className="receipt-divider" />

          <section className="receipt-lines" aria-label="Detalle de artículos">
            <div className="receipt-table-head">
              <span>Artículo</span>
              <span>Ud.</span>
              <span>P. Unit.</span>
              <span>Importe</span>
            </div>
            {receipt.lines.map((line) => (
              <div key={line.productId} className="receipt-table-row">
                <span className="receipt-item-name">
                  {line.name}
                  <small>{line.category}</small>
                </span>
                <span className="num">{line.quantity}</span>
                <span className="num">{formatEurFromCents(line.unitPriceCents)}</span>
                <span className="num strong">
                  {formatEurFromCents(line.lineTotalCents)}
                </span>
              </div>
            ))}
          </section>

          <div className="receipt-divider" />

          <section className="receipt-totals" aria-label="Desglose de IVA y total">
            <div className="receipt-kv">
              <span>Base imponible</span>
              <span className="num">{formatEurFromCents(receipt.subtotalBaseCents)}</span>
            </div>
            <div className="receipt-kv">
              <span>IVA ({vatPercent}% general)</span>
              <span className="num">{formatEurFromCents(receipt.vatAmountCents)}</span>
            </div>
            <div className="receipt-kv receipt-grand-total">
              <span>TOTAL (IVA incluido)</span>
              <span className="num">{formatEurFromCents(receipt.totalCents)}</span>
            </div>
          </section>

          <div className="receipt-divider" />

          <section className="receipt-payment" aria-label="Método de pago">
            <div className="receipt-kv">
              <span>Forma de pago</span>
              <strong>{receipt.paymentMethod}</strong>
            </div>
            {receipt.paymentMethod === 'Efectivo' &&
              receipt.cashTenderedCents !== undefined &&
              receipt.cashChangeCents !== undefined && (
                <>
                  <div className="receipt-kv">
                    <span>Importe entregado</span>
                    <span className="num">
                      {formatEurFromCents(receipt.cashTenderedCents)}
                    </span>
                  </div>
                  <div className="receipt-kv">
                    <span>Cambio devuelto</span>
                    <span className="num">
                      {formatEurFromCents(receipt.cashChangeCents)}
                    </span>
                  </div>
                </>
              )}
          </section>

          <div className="receipt-divider" />

          <footer className="receipt-legal-footer">
            <p className="receipt-legal-heading">
              <ShieldCheck size={14} /> Información legal y de consumo (España)
            </p>
            <p>
              Conserve este tique como justificante de compra. Garantía legal de
              conformidad de 3 años conforme al RDL 1/2007 (TRLGDCU). Cambios y
              devoluciones comerciales admitidos durante 30 días naturales presentando el
              artículo sin usar, con etiquetas originales y este tique.
            </p>
            <p className="receipt-dev-note">
              <strong>Nota de entorno de prueba/desarrollo:</strong> Los datos fiscales
              del comercio (razón social, NIF/CIF, domicilio) y los tipos impositivos
              mostrados son orientativos y configurables para pruebas.
            </p>
          </footer>
        </article>
      </div>
    </div>
  );
}
