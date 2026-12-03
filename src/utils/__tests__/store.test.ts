import { describe, expect, it } from 'vitest';
import { DEFAULT_FISCAL_CONFIG } from '../../data/initialData';
import type { Product } from '../../types';
import { LED_CYCLE, getLedConfigForDate, parseLocalDateInput } from '../ledCycle';
import { calculateFiscalTotals, toCents } from '../pricing';
import { buildReceiptPlainText } from '../receiptExport';
import {
  addToCart,
  adjustProductStock,
  checkoutOrder,
  getAvailableStock,
  removeProductFromStore,
} from '../storeLogic';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'AeroPulse Runner',
    category: 'Zapatillas',
    description: 'Zapatilla urbana',
    price: 121.0,
    stock: 2,
    artwork: 'sneaker-runner',
    accentColor: '#111215',
  },
  {
    id: 'p2',
    name: 'Sudadera Boxy',
    category: 'Ropa',
    description: 'Sudadera algodón',
    price: 60.5,
    stock: 5,
    artwork: 'hoodie',
    accentColor: '#111215',
  },
];

describe('LED 7-day cycle', () => {
  it('follows the exact cyclic sequence across consecutive days and wraps day 8 to Rojo', () => {
    const start = new Date(2026, 2, 25, 10, 0, 0); // Spans March -> April & DST change in Europe
    const firstIndex = LED_CYCLE.findIndex(
      (c) => c.id === getLedConfigForDate(start).id,
    );
    expect(firstIndex).toBeGreaterThanOrEqual(0);

    const expectedNames = ['Rojo', 'Naranja', 'Verde', 'Azul', 'Morado', 'Rosa', 'Amarillo'];
    for (let offset = 0; offset < 14; offset += 1) {
      const d = new Date(2026, 2, 25 + offset, 12, 0, 0);
      const led = getLedConfigForDate(d);
      const expected = expectedNames[(firstIndex + offset) % 7];
      expect(led.name).toBe(expected);
    }

    // Day 8 equals Day 1
    const day1 = getLedConfigForDate(start);
    const day8 = getLedConfigForDate(new Date(2026, 2, 25 + 7, 12, 0, 0));
    expect(day8.name).toBe(day1.name);
    expect(day8.dayNumber).toBe(day1.dayNumber);
  });

  it('parses valid YYYY-MM-DD test dates and rejects invalid ones', () => {
    expect(parseLocalDateInput('2026-11-25')?.getDate()).toBe(25);
    expect(parseLocalDateInput('2026-02-31')).toBeNull();
    expect(parseLocalDateInput('invalid')).toBeNull();
  });
});

describe('Spanish IVA fiscal math', () => {
  it('guarantees baseCents + vatCents === totalCents', () => {
    const totals = calculateFiscalTotals(
      [
        { unitPriceCents: toCents(129.9), quantity: 2 },
        { unitPriceCents: toCents(34.9), quantity: 1 },
      ],
      0.21,
    );
    expect(totals.totalCents).toBe(29470);
    expect(totals.baseCents + totals.vatCents).toBe(totals.totalCents);
  });
});

describe('Stock reservation, cart clamping, and checkout', () => {
  it('reserves stock in cart and blocks exceeding real stock', () => {
    let cart = addToCart(sampleProducts, [], 'p1');
    expect(getAvailableStock(sampleProducts[0], cart)).toBe(1);

    cart = addToCart(sampleProducts, cart, 'p1');
    expect(getAvailableStock(sampleProducts[0], cart)).toBe(0);

    // 3rd add should be ignored
    const blocked = addToCart(sampleProducts, cart, 'p1');
    expect(blocked).toEqual(cart);
  });

  it('clamps cart quantity when physical store stock is reduced', () => {
    let cart = addToCart(sampleProducts, [], 'p1');
    cart = addToCart(sampleProducts, cart, 'p1');

    const adjusted = adjustProductStock(sampleProducts, cart, 'p1', -1);
    expect(adjusted.products[0].stock).toBe(1);
    expect(adjusted.cart[0].quantity).toBe(1);
    expect(adjusted.clampedInCart).toBe(true);
  });

  it('removes deleted product from both catalog and cart', () => {
    const cart = addToCart(sampleProducts, [], 'p1');
    const removed = removeProductFromStore(sampleProducts, cart, 'p1');
    expect(removed.products.some((p) => p.id === 'p1')).toBe(false);
    expect(removed.cart.some((c) => c.productId === 'p1')).toBe(false);
  });

  it('validates cash payment, permanently deducts stock, and generates a Spanish receipt', () => {
    const cart = addToCart(sampleProducts, [], 'p1'); // 121.00 €
    const fail = checkoutOrder({
      products: sampleProducts,
      cart,
      paymentMethod: 'Efectivo',
      fiscalConfig: DEFAULT_FISCAL_CONFIG,
      nextSequence: 1,
      cashTenderedEuros: 100,
    });
    expect(fail.ok).toBe(false);

    const success = checkoutOrder({
      products: sampleProducts,
      cart,
      paymentMethod: 'Efectivo',
      fiscalConfig: DEFAULT_FISCAL_CONFIG,
      nextSequence: 1,
      now: new Date('2026-11-25T13:00:00.000Z'),
      cashTenderedEuros: 150,
    });

    expect(success.ok).toBe(true);
    if (!success.ok) return;

    expect(success.products[0].stock).toBe(1);
    expect(success.cart).toEqual([]);
    expect(success.nextSequence).toBe(2);
    expect(success.receipt.number).toBe('FS-2026-00001');
    expect(success.receipt.subtotalBaseCents).toBe(10000);
    expect(success.receipt.vatAmountCents).toBe(2100);
    expect(success.receipt.totalCents).toBe(12100);
    expect(success.receipt.cashTenderedCents).toBe(15000);
    expect(success.receipt.cashChangeCents).toBe(2900);

    const text = buildReceiptPlainText(success.receipt);
    expect(text).toContain(DEFAULT_FISCAL_CONFIG.nif);
    expect(text).toContain('FACTURA SIMPLIFICADA / TIQUE DE COMPRA');
    expect(text).toContain('N.º Factura simplificada: FS-2026-00001');
    expect(text).toContain('IVA (21%)');
    expect(text).toContain('Garantía legal de conformidad');
  });
});
