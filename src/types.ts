export type ProductCategory = 'Zapatillas' | 'Ropa' | 'Complementos';

export type ProductArtworkId =
  | 'sneaker-runner'
  | 'sneaker-court'
  | 'sneaker-trail'
  | 'hoodie'
  | 'tshirt'
  | 'cargo'
  | 'cap'
  | 'bag'
  | 'socks';

export interface ProductImage {
  url: string;
  label: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  price: number; // PVP in euros (IVA included)
  stock: number; // Real physical stock in store
  artwork: ProductArtworkId;
  accentColor: string;
  imageUrl?: string;
  images?: ProductImage[];
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export type PaymentMethod = 'Tarjeta' | 'Bizum' | 'Efectivo';

export interface FiscalConfig {
  tradeName: string;
  legalName: string;
  nif: string;
  address: string;
  phone: string;
  email: string;
  vatRate: number; // e.g. 0.21 for 21%
}

export interface ReceiptLine {
  productId: string;
  name: string;
  category: ProductCategory;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface Receipt {
  id: string;
  number: string; // Correlative number e.g. FS-2026-00001
  sequence: number;
  issuedAt: string; // ISO string
  fiscalConfig: FiscalConfig;
  lines: ReceiptLine[];
  subtotalBaseCents: number;
  vatRate: number;
  vatAmountCents: number;
  totalCents: number;
  paymentMethod: PaymentMethod;
  cashTenderedCents?: number;
  cashChangeCents?: number;
}

export interface LedDayConfig {
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  id: string;
  name: string;
  hex: string;
  secondaryHex: string;
  glowRgba: string;
  softBg: string;
  inkOnAccent: string;
}

export interface NeonTheme {
  id: string;
  name: string;
  hex: string;
  secondaryHex: string;
  coreHex: string;
  textHex: string;
  inkOnAccent: string;
}

export type OrderStatus =
  | 'Confirmado'
  | 'Preparando'
  | 'En reparto'
  | 'Entregado'
  | 'Cancelado';

export interface Order {
  id: string;
  orderNumber: string;
  receiptId: string;
  receiptNumber: string;
  createdAt: string;
  status: OrderStatus;
  lines: ReceiptLine[];
  totalCents: number;
  paymentMethod: PaymentMethod;
  customerName: string;
  shippingAddress: string;
  estimatedDelivery: string;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  shoeSize: string;
  clothingSize: string;
  address: string;
  city: string;
  postalCode: string;
  preferredPayment: PaymentMethod;
  notifyDrops: boolean;
  notifyRestocks: boolean;
}

export type UserSection =
  | 'resumen'
  | 'carro'
  | 'stock'
  | 'pedidos'
  | 'favoritos'
  | 'cuenta';
