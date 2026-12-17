import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_FISCAL_CONFIG,
  DEFAULT_USER_PROFILE,
  INITIAL_PRODUCTS,
} from '../data/initialData';
import { auth, db, googleProvider } from '../firebase';
import type {
  CartItem,
  FiscalConfig,
  Order,
  OrderStatus,
  Product,
  Receipt,
  UserProfile,
} from '../types';
import { DEFAULT_NEON_ID, getNeonThemeById } from './ledCycle';

export interface UserCloudDoc extends UserProfile {
  uid: string;
  role: 'client';
  favorites: string[];
  neonColorId: string;
  intenseNeon: boolean;
  receiptSequence: number;
  fiscalConfig: FiscalConfig;
  updatedAt: string;
}

export function subscribeToAuthChanges(
  callback: (user: FirebaseUser | null) => void,
): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<FirebaseUser> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = name.trim();
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  return credential.user;
}

export async function signInWithGoogle(): Promise<FirebaseUser> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con ese correo.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/popup-closed-by-user':
      return 'Se cerró la ventana de inicio de sesión con Google.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana emergente de Google. Permítela e inténtalo de nuevo.';
    case 'auth/unauthorized-domain':
      return 'Dominio no autorizado en Firebase Authentication (añade localhost en Authorized domains).';
    case 'auth/operation-not-allowed':
      return 'Este método de acceso no está habilitado todavía en Firebase Console.';
    case 'auth/network-request-failed':
      return 'Error de red al conectar con Firebase. Comprueba tu conexión.';
    default:
      return error instanceof Error
        ? error.message
        : 'No se pudo completar la autenticación.';
  }
}

function sanitizeProductForFirestore(product: Product): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: product.id,
    name: product.name.trim().slice(0, 120) || 'Producto',
    category: product.category,
    description: product.description.trim().slice(0, 500),
    price: Number(product.price),
    stock: Math.max(0, Math.floor(product.stock)),
    artwork: product.artwork,
    accentColor: product.accentColor || '#1E293B',
    updatedAt: new Date().toISOString(),
  };
  if (product.imageUrl && product.imageUrl.trim()) {
    payload.imageUrl = product.imageUrl.trim().slice(0, 500);
  }
  return payload;
}

function sanitizeFiscalForFirestore(cfg: FiscalConfig): FiscalConfig {
  return {
    tradeName: (cfg.tradeName || DEFAULT_FISCAL_CONFIG.tradeName).slice(0, 120),
    legalName: (cfg.legalName || DEFAULT_FISCAL_CONFIG.legalName).slice(0, 120),
    nif: (cfg.nif || DEFAULT_FISCAL_CONFIG.nif).slice(0, 30),
    address: (cfg.address || DEFAULT_FISCAL_CONFIG.address).slice(0, 200),
    phone: (cfg.phone || '').slice(0, 40),
    email: (cfg.email || '').slice(0, 120),
    vatRate:
      typeof cfg.vatRate === 'number' && cfg.vatRate >= 0 && cfg.vatRate <= 0.5
        ? cfg.vatRate
        : DEFAULT_FISCAL_CONFIG.vatRate,
  };
}

export function buildUserCloudDoc(
  uid: string,
  input: {
    profile: UserProfile;
    favorites: string[];
    neonColorId: string;
    intenseNeon: boolean;
    receiptSequence: number;
    fiscalConfig: FiscalConfig;
    role?: 'client';
  },
): UserCloudDoc {
  const p = input.profile;
  return {
    uid,
    role: input.role ?? 'client',
    name: (p.name.trim() || DEFAULT_USER_PROFILE.name).slice(0, 80),
    email: p.email.trim().slice(0, 120),
    phone: p.phone.trim().slice(0, 40),
    shoeSize: (p.shoeSize.trim() || DEFAULT_USER_PROFILE.shoeSize).slice(0, 16),
    clothingSize: (p.clothingSize.trim() || DEFAULT_USER_PROFILE.clothingSize).slice(0, 16),
    address: p.address.trim().slice(0, 200),
    city: p.city.trim().slice(0, 80),
    postalCode: p.postalCode.trim().slice(0, 20),
    preferredPayment: p.preferredPayment,
    notifyDrops: Boolean(p.notifyDrops),
    notifyRestocks: Boolean(p.notifyRestocks),
    favorites: input.favorites.slice(0, 200),
    neonColorId: getNeonThemeById(input.neonColorId || DEFAULT_NEON_ID).id,
    intenseNeon: Boolean(input.intenseNeon),
    receiptSequence: Math.max(1, Math.floor(input.receiptSequence)),
    fiscalConfig: sanitizeFiscalForFirestore(input.fiscalConfig),
    updatedAt: new Date().toISOString(),
  };
}

export async function ensureUserDoc(
  user: FirebaseUser,
  seed: {
    profile: UserProfile;
    favorites: string[];
    neonColorId: string;
    intenseNeon: boolean;
    receiptSequence: number;
    fiscalConfig: FiscalConfig;
  },
): Promise<UserCloudDoc> {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    return snap.data() as UserCloudDoc;
  }

  const mergedProfile: UserProfile = {
    ...seed.profile,
    name: user.displayName?.trim() || seed.profile.name,
    email: user.email?.trim() || seed.profile.email,
  };

  const newDoc = buildUserCloudDoc(user.uid, {
    ...seed,
    profile: mergedProfile,
    role: 'client',
  });
  await setDoc(ref, newDoc);
  return newDoc;
}

export async function saveUserCloudDoc(docData: UserCloudDoc): Promise<void> {
  await setDoc(doc(db, 'users', docData.uid), docData);
}

export function subscribeUserCloudDoc(
  uid: string,
  onData: (data: UserCloudDoc) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'users', uid),
    (snapshot) => {
      if (snapshot.exists()) {
        onData(snapshot.data() as UserCloudDoc);
      }
    },
    (err) => onError?.(err),
  );
}

export async function seedProductsIfEmpty(): Promise<void> {
  const colRef = collection(db, 'products');
  const existing = await getDocs(colRef);
  if (!existing.empty) return;

  const batch = writeBatch(db);
  for (const product of INITIAL_PRODUCTS) {
    batch.set(doc(db, 'products', product.id), sanitizeProductForFirestore(product));
  }
  await batch.commit();
}

export function subscribeProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'products'),
    (snapshot) => {
      const list = snapshot.docs.map((d) => {
        const data = d.data() as Product;
        return {
          ...data,
          id: d.id,
        };
      });
      if (list.length > 0) {
        onData(list);
      }
    },
    (err) => onError?.(err),
  );
}

export async function upsertProductInFirestore(product: Product): Promise<void> {
  await setDoc(
    doc(db, 'products', product.id),
    sanitizeProductForFirestore(product),
  );
}

export async function deleteProductInFirestore(productId: string): Promise<void> {
  await deleteDoc(doc(db, 'products', productId));
}

export function subscribeCart(
  uid: string,
  onData: (cart: CartItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users', uid, 'cart'),
    (snapshot) => {
      const items: CartItem[] = snapshot.docs
        .map((d) => {
          const data = d.data() as { productId?: string; quantity?: number };
          return {
            productId: data.productId ?? d.id,
            quantity: Number(data.quantity ?? 0),
          };
        })
        .filter((item) => item.quantity > 0);
      onData(items);
    },
    (err) => onError?.(err),
  );
}

export async function syncCartToFirestore(
  uid: string,
  nextCart: readonly CartItem[],
  prevCart: readonly CartItem[],
): Promise<void> {
  const batch = writeBatch(db);
  const nextIds = new Set(nextCart.map((i) => i.productId));
  const now = new Date().toISOString();

  for (const item of nextCart) {
    batch.set(doc(db, 'users', uid, 'cart', item.productId), {
      productId: item.productId,
      quantity: Math.max(1, Math.floor(item.quantity)),
      updatedAt: now,
    });
  }

  for (const oldItem of prevCart) {
    if (!nextIds.has(oldItem.productId)) {
      batch.delete(doc(db, 'users', uid, 'cart', oldItem.productId));
    }
  }

  await batch.commit();
}

export function subscribeOrders(
  uid: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'orders'),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as Order));
    },
    (err) => onError?.(err),
  );
}

export function subscribeReceipts(
  uid: string,
  onData: (receipts: Receipt[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'users', uid, 'receipts'),
    orderBy('issuedAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => d.data() as Receipt));
    },
    (err) => onError?.(err),
  );
}

export async function commitCheckoutToFirestore(params: {
  uid: string;
  updatedProducts: Product[];
  purchasedProductIds: string[];
  clearedCartProductIds: string[];
  receipt: Receipt;
  order: Order;
  nextUserDoc: UserCloudDoc;
}): Promise<void> {
  const {
    uid,
    updatedProducts,
    purchasedProductIds,
    clearedCartProductIds,
    receipt,
    order,
    nextUserDoc,
  } = params;

  const batch = writeBatch(db);
  const purchasedSet = new Set(purchasedProductIds);

  for (const product of updatedProducts) {
    if (purchasedSet.has(product.id)) {
      batch.set(
        doc(db, 'products', product.id),
        sanitizeProductForFirestore(product),
      );
    }
  }

  for (const productId of clearedCartProductIds) {
    batch.delete(doc(db, 'users', uid, 'cart', productId));
  }

  const receiptPayload: Record<string, unknown> = {
    uid,
    id: receipt.id,
    number: receipt.number,
    sequence: receipt.sequence,
    issuedAt: receipt.issuedAt,
    fiscalConfig: sanitizeFiscalForFirestore(receipt.fiscalConfig),
    lines: receipt.lines,
    subtotalBaseCents: receipt.subtotalBaseCents,
    vatRate: receipt.vatRate,
    vatAmountCents: receipt.vatAmountCents,
    totalCents: receipt.totalCents,
    paymentMethod: receipt.paymentMethod,
  };
  if (typeof receipt.cashTenderedCents === 'number') {
    receiptPayload.cashTenderedCents = receipt.cashTenderedCents;
  }
  if (typeof receipt.cashChangeCents === 'number') {
    receiptPayload.cashChangeCents = receipt.cashChangeCents;
  }

  batch.set(doc(db, 'users', uid, 'receipts', receipt.id), receiptPayload);
  batch.set(doc(db, 'users', uid, 'orders', order.id), {
    uid,
    id: order.id,
    orderNumber: order.orderNumber,
    receiptId: order.receiptId,
    receiptNumber: order.receiptNumber,
    createdAt: order.createdAt,
    status: order.status,
    lines: order.lines,
    totalCents: order.totalCents,
    paymentMethod: order.paymentMethod,
    customerName: order.customerName,
    shippingAddress: order.shippingAddress,
    estimatedDelivery: order.estimatedDelivery,
  });
  batch.set(doc(db, 'users', uid), nextUserDoc);

  await batch.commit();
}

export async function updateOrderStatusInFirestore(
  uid: string,
  orderId: string,
  nextStatus: OrderStatus,
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'orders', orderId), {
    status: nextStatus,
  });
}

export async function cancelOrderInFirestore(
  uid: string,
  orderId: string,
  restoredProducts: Product[],
  affectedProductIds: string[],
): Promise<void> {
  const batch = writeBatch(db);
  const affectedSet = new Set(affectedProductIds);

  batch.update(doc(db, 'users', uid, 'orders', orderId), {
    status: 'Cancelado',
  });

  for (const product of restoredProducts) {
    if (affectedSet.has(product.id)) {
      batch.set(
        doc(db, 'products', product.id),
        sanitizeProductForFirestore(product),
      );
    }
  }

  await batch.commit();
}
