import { DEFAULT_FISCAL_CONFIG, INITIAL_PRODUCTS } from '../data/initialData';
import type { CartItem, FiscalConfig, Product, Receipt } from '../types';

const STORAGE_KEYS = {
  products: 'kt_urban_products_v5',
  cart: 'kt_urban_cart_v1',
  receipts: 'kt_urban_receipts_v1',
  sequence: 'kt_urban_receipt_seq_v1',
  fiscal: 'kt_urban_fiscal_v1',
} as const;

function safeReadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadProducts(): Product[] {
  const data = safeReadJson<Product[] | null>(STORAGE_KEYS.products, null);
  if (Array.isArray(data) && data.length > 0) {
    return data;
  }
  return INITIAL_PRODUCTS;
}

export function saveProducts(products: Product[]): void {
  safeWriteJson(STORAGE_KEYS.products, products);
}

export function loadCart(products: Product[]): CartItem[] {
  const raw = safeReadJson<CartItem[]>(STORAGE_KEYS.cart, []);
  if (!Array.isArray(raw)) return [];
  const productMap = new Map(products.map((p) => [p.id, p]));
  return raw
    .filter(
      (item) =>
        item &&
        typeof item.productId === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0 &&
        productMap.has(item.productId),
    )
    .map((item) => {
      const product = productMap.get(item.productId)!;
      return {
        productId: item.productId,
        quantity: Math.min(product.stock, Math.floor(item.quantity)),
      };
    })
    .filter((item) => item.quantity > 0);
}

export function saveCart(cart: CartItem[]): void {
  safeWriteJson(STORAGE_KEYS.cart, cart);
}

export function loadReceipts(): Receipt[] {
  const raw = safeReadJson<Receipt[]>(STORAGE_KEYS.receipts, []);
  return Array.isArray(raw) ? raw : [];
}

export function saveReceipts(receipts: Receipt[]): void {
  safeWriteJson(STORAGE_KEYS.receipts, receipts);
}

export function loadReceiptSequence(): number {
  const seq = safeReadJson<number>(STORAGE_KEYS.sequence, 1);
  return typeof seq === 'number' && Number.isInteger(seq) && seq >= 1 ? seq : 1;
}

export function saveReceiptSequence(seq: number): void {
  safeWriteJson(STORAGE_KEYS.sequence, seq);
}

export function loadFiscalConfig(): FiscalConfig {
  const raw = safeReadJson<Partial<FiscalConfig> | null>(STORAGE_KEYS.fiscal, null);
  if (!raw || typeof raw !== 'object') return DEFAULT_FISCAL_CONFIG;
  return {
    ...DEFAULT_FISCAL_CONFIG,
    ...raw,
    vatRate:
      typeof raw.vatRate === 'number' && raw.vatRate >= 0 && raw.vatRate <= 0.5
        ? raw.vatRate
        : DEFAULT_FISCAL_CONFIG.vatRate,
  };
}

export function saveFiscalConfig(config: FiscalConfig): void {
  safeWriteJson(STORAGE_KEYS.fiscal, config);
}
