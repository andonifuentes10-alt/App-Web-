import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  FileText,
  Minus,
  Plus,
  Settings2,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type {
  CartItem,
  FiscalConfig,
  PaymentMethod,
  Product,
  Receipt,
} from '../types';
import {
  calculateCashChangeCents,
  calculateFiscalTotals,
  formatEurFromCents,
  toCents,
} from '../utils/pricing';
import { formatReceiptDateTime } from '../utils/receiptExport';
import { ProductArtwork } from './ProductArtwork';

interface CartViewProps {
  products: Product[];
  cart: CartItem[];
  fiscalConfig: FiscalConfig;
  receipts: Receipt[];
  preferredPayment?: PaymentMethod;
  onUpdateCartQuantity: (productId: string, nextQuantity: number) => void;
  onClearCart: () => void;
  onConfirmPurchase: (
    paymentMethod: PaymentMethod,
    cashTenderedEuros?: number,
  ) => string | null;
  onUpdateFiscalConfig: (config: FiscalConfig) => void;
  onOpenReceipt: (receipt: Receipt) => void;
  onGoToStore: () => void;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  subtitle: string;
  Icon: typeof CreditCard;
}> = [
  {
    id: 'Tarjeta',
    label: 'Tarjeta',
    subtitle: 'Débito, crédito o contactless',
    Icon: CreditCard,
  },
  {
    id: 'Bizum',
    label: 'Bizum',
    subtitle: 'Pago móvil instantáneo',
    Icon: Smartphone,
  },
  {
    id: 'Efectivo',
    label: 'Efectivo',
    subtitle: 'Cálculo automático de cambio',
    Icon: Banknote,
  },
];

export function CartView({
  products,
  cart,
  fiscalConfig,
  receipts,
  preferredPayment = 'Tarjeta',
  onUpdateCartQuantity,
  onClearCart,
  onConfirmPurchase,
  onUpdateFiscalConfig,
  onOpenReceipt,
  onGoToStore,
}: CartViewProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(preferredPayment);
  const [cashTenderedStr, setCashTenderedStr] = useState('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [showFiscalEditor, setShowFiscalEditor] = useState(false);

  const enrichedItems = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return null;
        const unitPriceCents = toCents(product.price);
        return {
          product,
          quantity: item.quantity,
          unitPriceCents,
          lineTotalCents: unitPriceCents * item.quantity,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart, products]);

  const totals = useMemo(
    () => calculateFiscalTotals(enrichedItems, fiscalConfig.vatRate),
    [enrichedItems, fiscalConfig.vatRate],
  );

  const hasCustomCashInput = cashTenderedStr.trim() !== '';
  const parsedCashCents = hasCustomCashInput
    ? toCents(Number(cashTenderedStr.replace(',', '.')))
    : totals.totalCents;
  const isCashSufficient =
    paymentMethod !== 'Efectivo' || parsedCashCents >= totals.totalCents;
  const cashChangeCents =
    paymentMethod === 'Efectivo'
      ? calculateCashChangeCents(totals.totalCents, parsedCashCents)
      : 0;

  const vatPercent = Math.round(fiscalConfig.vatRate * 100);

  function handleCheckoutSubmit(event: FormEvent) {
    event.preventDefault();
    setCheckoutError(null);
    const tendered =
      paymentMethod === 'Efectivo'
        ? hasCustomCashInput
          ? Number(cashTenderedStr.replace(',', '.'))
          : totals.totalCents / 100
        : undefined;
    const error = onConfirmPurchase(paymentMethod, tendered);
    if (error) {
      setCheckoutError(error);
    } else {
      setCashTenderedStr('');
    }
  }

  function setQuickCash(amountEuros: number) {
    setCashTenderedStr(amountEuros.toFixed(2));
    setCheckoutError(null);
  }

  return (
    <section className="cart-section" aria-label="Carro de compra y pago">
      <div className="section-hero">
        <div>
          <span className="eyebrow">Resumen del Pedido · Factura Simplificada</span>
          <h1>Carro de Compra</h1>
          <p className="hero-subtitle">
            Revisa tus artículos, selecciona el método de pago y genera el tique fiscal
            listo para imprimir o descargar.
          </p>
        </div>

        <button type="button" className="btn btn-secondary" onClick={onGoToStore}>
          <ArrowLeft size={16} />
          Seguir comprando
        </button>
      </div>

      {enrichedItems.length === 0 ? (
        <div className="empty-cart-card">
          <h2>Tu carro está vacío</h2>
          <p>
            Añade zapatillas, prendas o complementos desde el apartado{' '}
            <strong>Tienda</strong> para iniciar una venta.
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoToStore}>
            Explorar catálogo
          </button>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items-panel">
            <div className="panel-top-row">
              <h2>Artículos seleccionados ({enrichedItems.length})</h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onClearCart}
              >
                <Trash2 size={14} />
                Vaciar carro
              </button>
            </div>

            <div className="cart-list">
              {enrichedItems.map(({ product, quantity, unitPriceCents, lineTotalCents }) => {
                const maxStock = product.stock;
                return (
                  <article key={product.id} className="cart-item-card">
                    <div className="cart-item-thumb">
                      <ProductArtwork
                        artwork={product.artwork}
                        accentColor={product.accentColor}
                        imageUrl={product.imageUrl}
                        name={product.name}
                      />
                    </div>

                    <div className="cart-item-info">
                      <span className="cart-item-cat">{product.category}</span>
                      <h3>{product.name}</h3>
                      <p className="cart-item-unit">
                        {formatEurFromCents(unitPriceCents)} / ud. · Stock tienda:{' '}
                        {maxStock}
                      </p>
                    </div>

                    <div className="cart-item-controls">
                      <div className="qty-stepper">
                        <button
                          type="button"
                          className="stepper-btn"
                          onClick={() =>
                            onUpdateCartQuantity(product.id, quantity - 1)
                          }
                          aria-label={`Reducir cantidad de ${product.name}`}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="qty-value">{quantity}</span>
                        <button
                          type="button"
                          className="stepper-btn"
                          disabled={quantity >= maxStock}
                          onClick={() =>
                            onUpdateCartQuantity(product.id, quantity + 1)
                          }
                          aria-label={`Aumentar cantidad de ${product.name}`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>

                      <div className="cart-item-total num">
                        {formatEurFromCents(lineTotalCents)}
                      </div>

                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onUpdateCartQuantity(product.id, 0)}
                        aria-label={`Quitar ${product.name} del carro`}
                        title="Eliminar artículo del carro"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <form className="checkout-panel" onSubmit={handleCheckoutSubmit}>
            <h2>Resumen y pago</h2>

            <div className="fiscal-summary">
              <div className="summary-row">
                <span>Subtotal (Base imponible)</span>
                <span className="num">{formatEurFromCents(totals.baseCents)}</span>
              </div>
              <div className="summary-row">
                <span>IVA ({vatPercent}% general)</span>
                <span className="num">{formatEurFromCents(totals.vatCents)}</span>
              </div>
              <div className="summary-row summary-total">
                <span>Total (IVA incluido)</span>
                <strong className="num">{formatEurFromCents(totals.totalCents)}</strong>
              </div>
            </div>

            <div className="payment-methods">
              <span className="field-heading">Método de pago</span>
              <div className="payment-grid">
                {PAYMENT_OPTIONS.map(({ id, label, subtitle, Icon }) => {
                  const selected = paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`payment-option ${selected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setPaymentMethod(id);
                        setCheckoutError(null);
                      }}
                    >
                      <Icon size={18} />
                      <div>
                        <strong>{label}</strong>
                        <small>{subtitle}</small>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {paymentMethod === 'Efectivo' && (
              <div className="cash-box">
                <label className="field">
                  <span>Importe entregado (€) · vacío = importe exacto</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={(totals.totalCents / 100).toFixed(2)}
                    value={cashTenderedStr}
                    onChange={(e) => {
                      setCashTenderedStr(e.target.value);
                      setCheckoutError(null);
                    }}
                  />
                </label>

                <div className="quick-cash-row">
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => setQuickCash(totals.totalCents / 100)}
                  >
                    Exacto
                  </button>
                  {[20, 50, 100, 200].map((bill) => (
                    <button
                      key={bill}
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => setQuickCash(bill)}
                    >
                      {bill} €
                    </button>
                  ))}
                </div>

                <div className="cash-change-row">
                  <span>Cambio a devolver:</span>
                  <strong className="num">
                    {isCashSufficient
                      ? formatEurFromCents(cashChangeCents)
                      : 'Importe insuficiente'}
                  </strong>
                </div>
              </div>
            )}

            {checkoutError && <p className="form-error">{checkoutError}</p>}

            <button
              type="submit"
              className="btn btn-primary btn-full btn-lg"
              disabled={!isCashSufficient}
            >
              <CheckCircle2 size={18} />
              Finalizar pago y emitir tique
            </button>

            <div className="fiscal-config-toggle">
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setShowFiscalEditor((prev) => !prev)}
              >
                <Settings2 size={13} />
                {showFiscalEditor
                  ? 'Ocultar datos fiscales de prueba'
                  : 'Configurar datos fiscales / IVA (prueba)'}
              </button>
            </div>

            {showFiscalEditor && (
              <div className="fiscal-editor">
                <p className="fiscal-editor-note">
                  Datos configurables y orientativos para el entorno de prueba/desarrollo:
                </p>
                <label className="field">
                  <span>Nombre comercial</span>
                  <input
                    type="text"
                    value={fiscalConfig.tradeName}
                    onChange={(e) =>
                      onUpdateFiscalConfig({
                        ...fiscalConfig,
                        tradeName: e.target.value,
                      })
                    }
                  />
                </label>
                <label className="field">
                  <span>Razón social</span>
                  <input
                    type="text"
                    value={fiscalConfig.legalName}
                    onChange={(e) =>
                      onUpdateFiscalConfig({
                        ...fiscalConfig,
                        legalName: e.target.value,
                      })
                    }
                  />
                </label>
                <div className="fiscal-two-col">
                  <label className="field">
                    <span>NIF / CIF</span>
                    <input
                      type="text"
                      value={fiscalConfig.nif}
                      onChange={(e) =>
                        onUpdateFiscalConfig({
                          ...fiscalConfig,
                          nif: e.target.value,
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Tipo IVA (%)</span>
                    <input
                      type="number"
                      min="0"
                      max="50"
                      step="1"
                      value={Math.round(fiscalConfig.vatRate * 100)}
                      onChange={(e) => {
                        const pct = Number(e.target.value);
                        if (Number.isFinite(pct) && pct >= 0 && pct <= 50) {
                          onUpdateFiscalConfig({
                            ...fiscalConfig,
                            vatRate: pct / 100,
                          });
                        }
                      }}
                    />
                  </label>
                </div>
                <label className="field">
                  <span>Dirección del establecimiento</span>
                  <input
                    type="text"
                    value={fiscalConfig.address}
                    onChange={(e) =>
                      onUpdateFiscalConfig({
                        ...fiscalConfig,
                        address: e.target.value,
                      })
                    }
                  />
                </label>
              </div>
            )}
          </form>
        </div>
      )}

      {receipts.length > 0 && (
        <div className="receipt-history">
          <div className="receipt-history-head">
            <h2>Historial de tiques emitidos ({receipts.length})</h2>
            <span>Guardados localmente en este navegador</span>
          </div>
          <div className="receipt-history-grid">
            {receipts.map((rcpt) => (
              <button
                key={rcpt.id}
                type="button"
                className="receipt-history-card"
                onClick={() => onOpenReceipt(rcpt)}
              >
                <div className="receipt-history-top">
                  <span className="receipt-num">
                    <FileText size={14} /> {rcpt.number}
                  </span>
                  <span className="receipt-method">{rcpt.paymentMethod}</span>
                </div>
                <div className="receipt-history-bottom">
                  <small>{formatReceiptDateTime(rcpt.issuedAt)}</small>
                  <strong className="num">{formatEurFromCents(rcpt.totalCents)}</strong>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
