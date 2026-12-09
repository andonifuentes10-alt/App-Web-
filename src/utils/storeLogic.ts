import type {
  CartItem,
  FiscalConfig,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Receipt,
  ReceiptLine,
  UserProfile,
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

export const ORDER_FLOW: readonly OrderStatus[] = [
  'Confirmado',
  'Preparando',
  'En reparto',
  'Entregado',
];

export function formatOrderNumber(sequence: number, date: Date): string {
  const year = date.getFullYear();
  return `PED-${year}-${String(sequence).padStart(5, '0')}`;
}

export function createOrderFromReceipt(
  receipt: Receipt,
  profile: UserProfile,
): Order {
  const createdDate = new Date(receipt.issuedAt);
  const etaDate = new Date(createdDate.getTime() + 2 * 86_400_000);
  const shippingParts = [profile.address, profile.postalCode, profile.city]
    .map((part) => part.trim())
    .filter(Boolean);

  return {
    id: `ord-${receipt.sequence}-${createdDate.getTime()}`,
    orderNumber: formatOrderNumber(receipt.sequence, createdDate),
    receiptId: receipt.id,
    receiptNumber: receipt.number,
    createdAt: receipt.issuedAt,
    status: 'Confirmado',
    lines: receipt.lines.map((line) => ({ ...line })),
    totalCents: receipt.totalCents,
    paymentMethod: receipt.paymentMethod,
    customerName: profile.name.trim() || 'Cliente K&T',
    shippingAddress: shippingParts.join(' · ') || 'Recogida en tienda Madrid',
    estimatedDelivery: etaDate.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
  };
}

export function getNextOrderStatus(status: OrderStatus): OrderStatus | null {
  const idx = ORDER_FLOW.indexOf(status);
  if (idx < 0 || idx >= ORDER_FLOW.length - 1) return null;
  return ORDER_FLOW[idx + 1];
}

export function advanceOrderStatus(
  orders: readonly Order[],
  orderId: string,
): Order[] {
  return orders.map((order) => {
    if (order.id !== orderId) return order;
    const next = getNextOrderStatus(order.status);
    return next ? { ...order, status: next } : order;
  });
}

export function cancelOrderAndRestoreStock(
  orders: readonly Order[],
  products: readonly Product[],
  orderId: string,
): { orders: Order[]; products: Product[]; cancelled: boolean } {
  const target = orders.find((o) => o.id === orderId);
  if (
    !target ||
    target.status === 'Entregado' ||
    target.status === 'Cancelado'
  ) {
    return {
      orders: [...orders],
      products: [...products],
      cancelled: false,
    };
  }

  const restoreQty = new Map<string, number>();
  for (const line of target.lines) {
    restoreQty.set(
      line.productId,
      (restoreQty.get(line.productId) ?? 0) + line.quantity,
    );
  }

  return {
    orders: orders.map((o) =>
      o.id === orderId ? { ...o, status: 'Cancelado' } : o,
    ),
    products: products.map((product) => {
      const addBack = restoreQty.get(product.id) ?? 0;
      return addBack > 0
        ? { ...product, stock: product.stock + addBack }
        : product;
    }),
    cancelled: true,
  };
}

export interface LoyaltySummary {
  points: number;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'VIP Black';
  nextTier: string | null;
  pointsToNext: number;
  progressPercent: number;
  totalSpentCents: number;
}

export function calculateLoyaltyStats(orders: readonly Order[]): LoyaltySummary {
  const activeOrders = orders.filter((o) => o.status !== 'Cancelado');
  const totalSpentCents = activeOrders.reduce((sum, o) => sum + o.totalCents, 0);
  // 250 welcome bonus + 10 points per euro spent
  const points = 250 + Math.floor((totalSpentCents / 100) * 10);

  if (points >= 5000) {
    return {
      points,
      tier: 'VIP Black',
      nextTier: null,
      pointsToNext: 0,
      progressPercent: 100,
      totalSpentCents,
    };
  }
  if (points >= 2500) {
    return {
      points,
      tier: 'Gold',
      nextTier: 'VIP Black',
      pointsToNext: 5000 - points,
      progressPercent: Math.round(((points - 2500) / 2500) * 100),
      totalSpentCents,
    };
  }
  if (points >= 1000) {
    return {
      points,
      tier: 'Silver',
      nextTier: 'Gold',
      pointsToNext: 2500 - points,
      progressPercent: Math.round(((points - 1000) / 1500) * 100),
      totalSpentCents,
    };
  }
  return {
    points,
    tier: 'Bronze',
    nextTier: 'Silver',
    pointsToNext: 1000 - points,
    progressPercent: Math.round((points / 1000) * 100),
    totalSpentCents,
  };
}
