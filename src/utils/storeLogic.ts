import type {
  CartItem,
  FiscalConfig,
  PaymentMethod,
  Product,
  Receipt,
  ReceiptLine,
} from '../types';
import { calculateCashChangeCents, calculateFiscalTotals, toCents } from './pricing';

export function getCartQty(cart: readonly CartItem[], productId: string): number {
  return cart.find((item) => item.productId === productId)?.quantity ?? 0;
}

export function getAvailableStock(product: Product, cart: readonly CartItem[]): number {
  return Math.max(0, product.stock - getCartQty(cart, product.id));
}

export function addToCart(
  products: readonly Product[],
  cart: readonly CartItem[],
  productId: string,
): CartItem[] {
  const product = products.find((p) => p.id === productId);
  if (!product) return [...cart];
  const available = getAvailableStock(product, cart);
  if (available <= 0) return [...cart];

  const existing = cart.find((item) => item.productId === productId);
  if (existing) {
    return cart.map((item) =>
      item.productId === productId
        ? { ...item, quantity: item.quantity + 1 }
        : item,
    );
  }
  return [...cart, { productId, quantity: 1 }];
}

export function updateCartQuantity(
  products: readonly Product[],
  cart: readonly CartItem[],
  productId: string,
  nextQuantity: number,
): CartItem[] {
  const product = products.find((p) => p.id === productId);
  if (!product || nextQuantity <= 0) {
    return cart.filter((item) => item.productId !== productId);
  }

  const clamped = Math.min(product.stock, Math.floor(nextQuantity));
  if (clamped <= 0) {
    return cart.filter((item) => item.productId !== productId);
  }

  const exists = cart.some((item) => item.productId === productId);
  if (!exists) {
    return [...cart, { productId, quantity: clamped }];
  }

  return cart.map((item) =>
    item.productId === productId ? { ...item, quantity: clamped } : item,
  );
}

/**
 * Adjusts physical stock in store (+ / -) and keeps any reserved cart quantity
 * strictly within the new physical stock limit.
 */
export function adjustProductStock(
  products: readonly Product[],
  cart: readonly CartItem[],
  productId: string,
  delta: number,
): { products: Product[]; cart: CartItem[]; clampedInCart: boolean } {
  let newStockForProduct = 0;
  const nextProducts = products.map((product) => {
    if (product.id !== productId) return product;
    newStockForProduct = Math.max(0, product.stock + delta);
    return { ...product, stock: newStockForProduct };
  });

  let clampedInCart = false;
  const nextCart = cart
    .map((item) => {
      if (item.productId !== productId) return item;
      if (item.quantity > newStockForProduct) {
        clampedInCart = true;
        return { ...item, quantity: newStockForProduct };
      }
      return item;
    })
    .filter((item) => item.quantity > 0);

  return { products: nextProducts, cart: nextCart, clampedInCart };
}

export function removeProductFromStore(
  products: readonly Product[],
  cart: readonly CartItem[],
  productId: string,
): { products: Product[]; cart: CartItem[] } {
  return {
    products: products.filter((p) => p.id !== productId),
    cart: cart.filter((item) => item.productId !== productId),
  };
}

export function formatReceiptNumber(sequence: number, date: Date): string {
  const year = date.getFullYear();
  return `FS-${year}-${String(sequence).padStart(5, '0')}`;
}

export interface CheckoutResult {
  ok: true;
  products: Product[];
  cart: CartItem[];
  receipt: Receipt;
  nextSequence: number;
}

export interface CheckoutError {
  ok: false;
  error: string;
}

export function checkoutOrder(params: {
  products: readonly Product[];
  cart: readonly CartItem[];
  paymentMethod: PaymentMethod;
  fiscalConfig: FiscalConfig;
  nextSequence: number;
  now?: Date;
  cashTenderedEuros?: number;
}): CheckoutResult | CheckoutError {
  const {
    products,
    cart,
    paymentMethod,
    fiscalConfig,
    nextSequence,
    now = new Date(),
    cashTenderedEuros,
  } = params;

  if (cart.length === 0) {
    return { ok: false, error: 'El carro está vacío.' };
  }

  const lines: ReceiptLine[] = [];
  const qtyByProduct = new Map<string, number>();

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product) {
      return { ok: false, error: 'Uno de los artículos ya no existe en el catálogo.' };
    }
    if (item.quantity <= 0 || item.quantity > product.stock) {
      return {
        ok: false,
        error: `Stock insuficiente para "${product.name}". Disponible: ${product.stock}.`,
      };
    }

    const unitPriceCents = toCents(product.price);
    lines.push({
      productId: product.id,
      name: product.name,
      category: product.category,
      quantity: item.quantity,
      unitPriceCents,
      lineTotalCents: unitPriceCents * item.quantity,
    });
    qtyByProduct.set(product.id, item.quantity);
  }

  const totals = calculateFiscalTotals(lines, fiscalConfig.vatRate);

  let cashTenderedCents: number | undefined;
  let cashChangeCents: number | undefined;

  if (paymentMethod === 'Efectivo') {
    const tendered = toCents(cashTenderedEuros ?? 0);
    if (tendered < totals.totalCents) {
      return {
        ok: false,
        error: 'El importe entregado en efectivo debe cubrir el total de la compra.',
      };
    }
    cashTenderedCents = tendered;
    cashChangeCents = calculateCashChangeCents(totals.totalCents, tendered);
  }

  const nextProducts = products.map((product) => {
    const sold = qtyByProduct.get(product.id) ?? 0;
    if (sold === 0) return product;
    return {
      ...product,
      stock: Math.max(0, product.stock - sold),
    };
  });

  const receipt: Receipt = {
    id: `rcpt-${nextSequence}-${now.getTime()}`,
    number: formatReceiptNumber(nextSequence, now),
    sequence: nextSequence,
    issuedAt: now.toISOString(),
    fiscalConfig: { ...fiscalConfig },
    lines,
    subtotalBaseCents: totals.baseCents,
    vatRate: fiscalConfig.vatRate,
    vatAmountCents: totals.vatCents,
    totalCents: totals.totalCents,
    paymentMethod,
    cashTenderedCents,
    cashChangeCents,
  };

  return {
    ok: true,
    products: nextProducts,
    cart: [],
    receipt,
    nextSequence: nextSequence + 1,
  };
}
