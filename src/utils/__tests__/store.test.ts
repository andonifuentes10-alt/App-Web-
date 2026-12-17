import { describe, expect, it } from 'vitest';
import { DEFAULT_FISCAL_CONFIG, DEFAULT_USER_PROFILE } from '../../data/initialData';
import type { Product } from '../../types';
import { buildUserCloudDoc, mapFirebaseAuthError } from '../firebaseService';
import {
  buildNeonCssVars,
  DEFAULT_NEON_ID,
  getLedConfigForDate,
  getNeonThemeById,
  LED_CYCLE,
  NEON_THEMES,
  parseLocalDateInput,
} from '../ledCycle';
import { calculateFiscalTotals, toCents } from '../pricing';
import { buildReceiptPlainText } from '../receiptExport';
import {
  addToCart,
  adjustProductStock,
  advanceOrderStatus,
  calculateLoyaltyStats,
  cancelOrderAndRestoreStock,
  checkoutOrder,
  createOrderFromReceipt,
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

describe('Neon color palette and CSS variable generation', () => {
  it('provides at least 12 distinct neon themes with azul as default fallback', () => {
    expect(NEON_THEMES.length).toBeGreaterThanOrEqual(12);
    const ids = new Set(NEON_THEMES.map((t) => t.id));
    expect(ids.size).toBe(NEON_THEMES.length);
    expect(getNeonThemeById(DEFAULT_NEON_ID).id).toBe('azul');
    expect(getNeonThemeById('inexistente').id).toBe('azul');
  });

  it('generates dynamic CSS variables matching the chosen neon theme and intensity', () => {
    const rosa = getNeonThemeById('rosa');
    const varsUltra = buildNeonCssVars(rosa, true);
    const varsNormal = buildNeonCssVars(rosa, false);

    expect(varsUltra['--led-color']).toBe('#FF2495');
    expect(varsUltra['--led-secondary']).toBe('#FF78BF');
    expect(varsUltra['--led-glow']).toContain('255, 36, 149, 0.85');
    expect(varsNormal['--led-glow']).toContain('255, 36, 149, 0.55');
  });
});

describe('User orders, tracking, cancellation, and loyalty club', () => {
  it('creates an order from receipt, advances statuses, calculates loyalty, and restores stock on cancel', () => {
    const cart = addToCart(sampleProducts, [], 'p1');
    const checkout = checkoutOrder({
      products: sampleProducts,
      cart,
      paymentMethod: 'Tarjeta',
      fiscalConfig: DEFAULT_FISCAL_CONFIG,
      nextSequence: 1,
      now: new Date('2026-12-04T09:00:00.000Z'),
    });
    expect(checkout.ok).toBe(true);
    if (!checkout.ok) return;

    const order = createOrderFromReceipt(checkout.receipt, DEFAULT_USER_PROFILE);
    expect(order.orderNumber).toBe('PED-2026-00001');
    expect(order.status).toBe('Confirmado');
    expect(order.totalCents).toBe(12100);

    let orders = advanceOrderStatus([order], order.id);
    expect(orders[0].status).toBe('Preparando');

    const loyalty = calculateLoyaltyStats(orders);
    expect(loyalty.points).toBe(250 + 1210);
    expect(loyalty.tier).toBe('Silver');

    const cancelled = cancelOrderAndRestoreStock(orders, checkout.products, order.id);
    expect(cancelled.cancelled).toBe(true);
    expect(cancelled.orders[0].status).toBe('Cancelado');
    expect(cancelled.products[0].stock).toBe(2);
  });
});

describe('Firebase service helpers', () => {
  it('builds a valid schema-compliant user cloud document and maps auth error codes', () => {
    const doc = buildUserCloudDoc('uid-123', {
      profile: DEFAULT_USER_PROFILE,
      favorites: ['prod-nike-af1'],
      neonColorId: 'rosa',
      intenseNeon: true,
      receiptSequence: 3,
      fiscalConfig: DEFAULT_FISCAL_CONFIG,
    });

    expect(doc.uid).toBe('uid-123');
    expect(doc.role).toBe('client');
    expect(doc.neonColorId).toBe('rosa');
    expect(doc.receiptSequence).toBe(3);
    expect(doc.favorites).toEqual(['prod-nike-af1']);

    expect(mapFirebaseAuthError({ code: 'auth/invalid-credential' })).toContain(
      'Correo o contraseña incorrectos',
    );
    expect(mapFirebaseAuthError({ code: 'auth/unauthorized-domain' })).toContain(
      'localhost',
    );
  });
});
