import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { Store, User } from 'lucide-react';
import { LedFrameBadge } from './components/LedFrameBadge';
import { ReceiptView } from './components/ReceiptView';
import { StoreView } from './components/StoreView';
import { UserView } from './components/UserView';
import { DEFAULT_FISCAL_CONFIG, DEFAULT_USER_PROFILE, INITIAL_PRODUCTS } from './data/initialData';
import type {
  CartItem,
  FiscalConfig,
  Order,
  PaymentMethod,
  Product,
  Receipt,
  UserProfile,
  UserSection,
} from './types';
import {
  buildUserCloudDoc,
  cancelOrderInFirestore,
  commitCheckoutToFirestore,
  deleteProductInFirestore,
  ensureUserDoc,
  saveUserCloudDoc,
  seedProductsIfEmpty,
  signOutUser,
  subscribeCart,
  subscribeOrders,
  subscribeProducts,
  subscribeReceipts,
  subscribeToAuthChanges,
  subscribeUserCloudDoc,
  syncCartToFirestore,
  updateOrderStatusInFirestore,
  upsertProductInFirestore,
} from './utils/firebaseService';
import {
  buildNeonCssVars,
  getNeonThemeById,
} from './utils/ledCycle';
import {
  loadCart,
  loadFavorites,
  loadFiscalConfig,
  loadNeonColorId,
  loadNeonIntense,
  loadOrders,
  loadProducts,
  loadReceiptSequence,
  loadReceipts,
  loadUserProfile,
  saveCart,
  saveFavorites,
  saveFiscalConfig,
  saveNeonColorId,
  saveNeonIntense,
  saveOrders,
  saveProducts,
  saveReceiptSequence,
  saveReceipts,
  saveUserProfile,
} from './utils/storage';
import {
  addToCart,
  adjustProductStock,
  advanceOrderStatus,
  cancelOrderAndRestoreStock,
  checkoutOrder,
  createOrderFromReceipt,
  getNextOrderStatus,
  removeProductFromStore,
  updateCartQuantity,
} from './utils/storeLogic';

type ActiveTab = 'tienda' | 'usuario';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tienda');
  const [userSection, setUserSection] = useState<UserSection>('resumen');
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [cloudSyncReady, setCloudSyncReady] = useState<boolean>(false);

  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [cart, setCart] = useState<CartItem[]>(() => loadCart(loadProducts()));
  const [receipts, setReceipts] = useState<Receipt[]>(() => loadReceipts());
  const [orders, setOrders] = useState<Order[]>(() => loadOrders());
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadUserProfile(),
  );
  const [receiptSequence, setReceiptSequence] = useState<number>(() =>
    loadReceiptSequence(),
  );
  const [fiscalConfig, setFiscalConfig] = useState<FiscalConfig>(() =>
    loadFiscalConfig(),
  );
  const [activeReceipt, setActiveReceipt] = useState<Receipt | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [neonColorId, setNeonColorId] = useState<string>(() => loadNeonColorId());
  const [intenseNeon, setIntenseNeon] = useState<boolean>(() => loadNeonIntense());

  // Latest local snapshots used during initial sign-in hydration
  const localSeedRef = useRef({
    profile: userProfile,
    favorites,
    neonColorId,
    intenseNeon,
    receiptSequence,
    fiscalConfig,
  });
  localSeedRef.current = {
    profile: userProfile,
    favorites,
    neonColorId,
    intenseNeon,
    receiptSequence,
    fiscalConfig,
  };

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((user) => {
      setAuthUser(user);
      setAuthLoading(false);
      if (!user) {
        setCloudSyncReady(false);
      }
    });
    return unsubscribe;
  }, []);

  // Connect Firestore real-time listeners once authenticated
  useEffect(() => {
    if (!authUser) return;

    let cancelled = false;
    const unsubs: Array<() => void> = [];
    const uid = authUser.uid;

    async function initCloudSync() {
      try {
        const userDoc = await ensureUserDoc(authUser!, localSeedRef.current);
        if (cancelled) return;

        await seedProductsIfEmpty();
        if (cancelled) return;

        // Apply loaded cloud user document immediately
        setUserProfile({
          name: userDoc.name,
          email: userDoc.email,
          phone: userDoc.phone,
          shoeSize: userDoc.shoeSize,
          clothingSize: userDoc.clothingSize,
          address: userDoc.address,
          city: userDoc.city,
          postalCode: userDoc.postalCode,
          preferredPayment: userDoc.preferredPayment,
          notifyDrops: userDoc.notifyDrops,
          notifyRestocks: userDoc.notifyRestocks,
        });
        setFavorites(userDoc.favorites);
        setNeonColorId(userDoc.neonColorId);
        setIntenseNeon(userDoc.intenseNeon);
        setReceiptSequence(userDoc.receiptSequence);
        setFiscalConfig(userDoc.fiscalConfig);

        const handleSyncError = (err: Error) => {
          console.error('Firestore sync error:', err);
        };

        unsubs.push(
          subscribeProducts((cloudProducts) => {
            setProducts(cloudProducts);
          }, handleSyncError),
        );

        unsubs.push(
          subscribeUserCloudDoc(
            uid,
            (cloudDoc) => {
              setUserProfile({
                name: cloudDoc.name,
                email: cloudDoc.email,
                phone: cloudDoc.phone,
                shoeSize: cloudDoc.shoeSize,
                clothingSize: cloudDoc.clothingSize,
                address: cloudDoc.address,
                city: cloudDoc.city,
                postalCode: cloudDoc.postalCode,
                preferredPayment: cloudDoc.preferredPayment,
                notifyDrops: cloudDoc.notifyDrops,
                notifyRestocks: cloudDoc.notifyRestocks,
              });
              setFavorites(cloudDoc.favorites);
              setNeonColorId(cloudDoc.neonColorId);
              setIntenseNeon(cloudDoc.intenseNeon);
              setReceiptSequence(cloudDoc.receiptSequence);
              setFiscalConfig(cloudDoc.fiscalConfig);
            },
            handleSyncError,
          ),
        );

        unsubs.push(
          subscribeCart(uid, (cloudCart) => {
            setCart(cloudCart);
          }, handleSyncError),
        );

        unsubs.push(
          subscribeOrders(uid, (cloudOrders) => {
            setOrders(cloudOrders);
          }, handleSyncError),
        );

        unsubs.push(
          subscribeReceipts(uid, (cloudReceipts) => {
            setReceipts(cloudReceipts);
          }, handleSyncError),
        );

        setCloudSyncReady(true);
      } catch (err) {
        console.error('Error initializing Firestore sync:', err);
        setToast('Error conectando con Firestore. Revisa tu conexión.');
      }
    }

    initCloudSync();

    return () => {
      cancelled = true;
      for (const unsub of unsubs) unsub();
    };
  }, [authUser]);

  // Persist local mirror to localStorage
  useEffect(() => {
    saveProducts(products);
  }, [products]);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  useEffect(() => {
    saveReceipts(receipts);
  }, [receipts]);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  useEffect(() => {
    saveFavorites(favorites);
  }, [favorites]);

  useEffect(() => {
    saveUserProfile(userProfile);
  }, [userProfile]);

  useEffect(() => {
    saveReceiptSequence(receiptSequence);
  }, [receiptSequence]);

  useEffect(() => {
    saveFiscalConfig(fiscalConfig);
  }, [fiscalConfig]);

  useEffect(() => {
    saveNeonColorId(neonColorId);
  }, [neonColorId]);

  useEffect(() => {
    saveNeonIntense(intenseNeon);
  }, [intenseNeon]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  function persistCloudUserState(overrides?: {
    profile?: UserProfile;
    favorites?: string[];
    neonColorId?: string;
    intenseNeon?: boolean;
    receiptSequence?: number;
    fiscalConfig?: FiscalConfig;
  }) {
    if (!authUser) return;
    const cloudDoc = buildUserCloudDoc(authUser.uid, {
      profile: overrides?.profile ?? userProfile,
      favorites: overrides?.favorites ?? favorites,
      neonColorId: overrides?.neonColorId ?? neonColorId,
      intenseNeon: overrides?.intenseNeon ?? intenseNeon,
      receiptSequence: overrides?.receiptSequence ?? receiptSequence,
      fiscalConfig: overrides?.fiscalConfig ?? fiscalConfig,
    });
    void saveUserCloudDoc(cloudDoc).catch((err) => {
      console.error('Failed saving user doc to Firestore:', err);
    });
  }

  function openUserSection(section: UserSection) {
    setUserSection(section);
    setActiveTab('usuario');
  }

  function handleAddToCart(productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const nextCart = addToCart(products, cart, productId);
    if (
      nextCart === cart ||
      (nextCart.length === cart.length &&
        nextCart.every((item, i) => item.quantity === cart[i]?.quantity))
    ) {
      setToast(`Sin más unidades disponibles de ${product.name}`);
      return;
    }
    const prevCart = cart;
    setCart(nextCart);
    if (authUser) {
      void syncCartToFirestore(authUser.uid, nextCart, prevCart).catch(console.error);
    }
    setToast(`Añadido al carro: ${product.name}`);
  }

  function handleToggleFavorite(productId: string) {
    const product = products.find((p) => p.id === productId);
    const exists = favorites.includes(productId);
    const nextFavorites = exists
      ? favorites.filter((id) => id !== productId)
      : [productId, ...favorites];

    setFavorites(nextFavorites);
    persistCloudUserState({ favorites: nextFavorites });

    if (product) {
      setToast(
        exists
          ? `Quitado de favoritos: ${product.name}`
          : `Guardado en favoritos: ${product.name}`,
      );
    }
  }

  function handleAddProduct(newProduct: Omit<Product, 'id'>) {
    const id = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const created: Product = { ...newProduct, id };
    setProducts((prev) => [created, ...prev]);
    if (authUser) {
      void upsertProductInFirestore(created).catch(console.error);
    }
    setToast(`Producto añadido: ${newProduct.name}`);
  }

  function handleAdjustStock(productId: string, delta: number) {
    const prevCart = cart;
    const result = adjustProductStock(products, cart, productId, delta);
    setProducts(result.products);
    setCart(result.cart);

    if (authUser) {
      const updated = result.products.find((p) => p.id === productId);
      if (updated) {
        void upsertProductInFirestore(updated).catch(console.error);
      }
      if (result.clampedInCart) {
        void syncCartToFirestore(authUser.uid, result.cart, prevCart).catch(console.error);
      }
    }

    if (result.clampedInCart) {
      setToast('Stock actualizado y carro ajustado al nuevo inventario.');
    }
  }

  function handleDeleteProduct(productId: string) {
    const target = products.find((p) => p.id === productId);
    const prevCart = cart;
    const result = removeProductFromStore(products, cart, productId);
    const nextFavorites = favorites.filter((id) => id !== productId);

    setProducts(result.products);
    setCart(result.cart);
    setFavorites(nextFavorites);

    if (authUser) {
      void deleteProductInFirestore(productId).catch(console.error);
      void syncCartToFirestore(authUser.uid, result.cart, prevCart).catch(console.error);
      persistCloudUserState({ favorites: nextFavorites });
    }

    if (target) {
      setToast(`Eliminado del catálogo: ${target.name}`);
    }
  }

  function handleUpdateCartQuantity(productId: string, nextQuantity: number) {
    const prevCart = cart;
    const nextCart = updateCartQuantity(products, prevCart, productId, nextQuantity);
    setCart(nextCart);
    if (authUser) {
      void syncCartToFirestore(authUser.uid, nextCart, prevCart).catch(console.error);
    }
  }

  function handleClearCart() {
    const prevCart = cart;
    setCart([]);
    if (authUser) {
      void syncCartToFirestore(authUser.uid, [], prevCart).catch(console.error);
    }
    setToast('Carro vaciado. Stock liberado en tienda.');
  }

  function handleConfirmPurchase(
    paymentMethod: PaymentMethod,
    cashTenderedEuros?: number,
  ): string | null {
    const result = checkoutOrder({
      products,
      cart,
      paymentMethod,
      fiscalConfig,
      nextSequence: receiptSequence,
      now: new Date(),
      cashTenderedEuros,
    });

    if (!result.ok) {
      return result.error;
    }

    const newOrder = createOrderFromReceipt(result.receipt, userProfile);
    const purchasedIds = cart.map((c) => c.productId);

    setProducts(result.products);
    setCart(result.cart);
    setReceipts((prev) => [result.receipt, ...prev]);
    setOrders((prev) => [newOrder, ...prev]);
    setReceiptSequence(result.nextSequence);
    setActiveReceipt(result.receipt);

    if (authUser) {
      const nextUserDoc = buildUserCloudDoc(authUser.uid, {
        profile: userProfile,
        favorites,
        neonColorId,
        intenseNeon,
        receiptSequence: result.nextSequence,
        fiscalConfig,
      });
      void commitCheckoutToFirestore({
        uid: authUser.uid,
        updatedProducts: result.products,
        purchasedProductIds: purchasedIds,
        clearedCartProductIds: purchasedIds,
        receipt: result.receipt,
        order: newOrder,
        nextUserDoc,
      }).catch((err) => {
        console.error('Checkout Firestore sync failed:', err);
        setToast('Error al guardar el pedido en Firestore.');
      });
    }

    setToast(`Pedido ${newOrder.orderNumber} confirmado · Tique ${result.receipt.number}`);
    return null;
  }

  function handleAdvanceOrderStatus(orderId: string) {
    const target = orders.find((o) => o.id === orderId);
    const nextStatus = target ? getNextOrderStatus(target.status) : null;
    setOrders((prev) => advanceOrderStatus(prev, orderId));
    if (authUser && nextStatus) {
      void updateOrderStatusInFirestore(authUser.uid, orderId, nextStatus).catch(
        console.error,
      );
    }
    setToast('Estado del pedido actualizado');
  }

  function handleCancelOrder(orderId: string) {
    const target = orders.find((o) => o.id === orderId);
    const result = cancelOrderAndRestoreStock(orders, products, orderId);
    if (!result.cancelled) return;
    setOrders(result.orders);
    setProducts(result.products);
    if (authUser && target) {
      const affectedIds = target.lines.map((l) => l.productId);
      void cancelOrderInFirestore(
        authUser.uid,
        orderId,
        result.products,
        affectedIds,
      ).catch(console.error);
    }
    setToast('Pedido cancelado y stock devuelto a tienda.');
  }

  function handleRepeatOrder(order: Order) {
    const prevCart = cart;
    let nextCart = [...cart];
    let addedCount = 0;

    for (const line of order.lines) {
      for (let i = 0; i < line.quantity; i += 1) {
        const updated = addToCart(products, nextCart, line.productId);
        if (
          updated !== nextCart &&
          updated.reduce((s, it) => s + it.quantity, 0) >
            nextCart.reduce((s, it) => s + it.quantity, 0)
        ) {
          nextCart = updated;
          addedCount += 1;
        }
      }
    }

    if (addedCount === 0) {
      setToast('No hay stock disponible de los artículos de este pedido.');
      return;
    }

    setCart(nextCart);
    if (authUser) {
      void syncCartToFirestore(authUser.uid, nextCart, prevCart).catch(console.error);
    }
    openUserSection('carro');
    setToast(`${addedCount} artículo(s) añadidos de nuevo al carro.`);
  }

  function handleSaveProfile(nextProfile: UserProfile) {
    setUserProfile(nextProfile);
    saveUserProfile(nextProfile);
    persistCloudUserState({ profile: nextProfile });
    setToast('Perfil y preferencias guardados');
  }

  function handleUpdateFiscalConfig(nextConfig: FiscalConfig) {
    setFiscalConfig(nextConfig);
    persistCloudUserState({ fiscalConfig: nextConfig });
  }

  async function handleSignOut() {
    try {
      await signOutUser();
      setProducts(INITIAL_PRODUCTS);
      setCart([]);
      setOrders([]);
      setReceipts([]);
      setFavorites([]);
      setUserProfile(DEFAULT_USER_PROFILE);
      setFiscalConfig(DEFAULT_FISCAL_CONFIG);
      setReceiptSequence(1);
      setUserSection('resumen');
      setToast('Sesión cerrada');
    } catch (err) {
      console.error('Sign out failed:', err);
      setToast('No se pudo cerrar sesión.');
    }
  }

  const activeNeonTheme = useMemo(
    () => getNeonThemeById(neonColorId),
    [neonColorId],
  );

  function handleSelectNeonColor(nextColorId: string) {
    const theme = getNeonThemeById(nextColorId);
    setNeonColorId(theme.id);
    saveNeonColorId(theme.id);
    persistCloudUserState({ neonColorId: theme.id });
    setToast(`Neón ${theme.name} activado y guardado`);
  }

  function handleToggleIntensity() {
    setIntenseNeon((prev) => {
      const next = !prev;
      saveNeonIntense(next);
      persistCloudUserState({ intenseNeon: next });
      return next;
    });
  }

  const ledStyleVars = useMemo(
    () => buildNeonCssVars(activeNeonTheme, intenseNeon) as CSSProperties,
    [activeNeonTheme, intenseNeon],
  );

  return (
    <div className={`led-viewport ${intenseNeon ? 'neon-ultra' : ''}`} style={ledStyleVars}>
      <div className="led-screen-edge no-print" aria-hidden="true" />
      <div className="led-app-frame">
        <header className="topbar no-print">
          <div className="topbar-inner">
            <div
              className="brand"
              onClick={() => setActiveTab('tienda')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveTab('tienda');
                }
              }}
            >
              <span className="brand-mark" aria-hidden="true">K&amp;T</span>
              <div className="brand-copy">
                <strong className="brand-title">KICKS &amp; THREADS</strong>
                <span className="brand-sub">Streetwear &amp; Sneakers · Madrid</span>
              </div>
            </div>

            <nav className="main-nav" aria-label="Navegación principal">
              <button
                type="button"
                className={`nav-tab ${activeTab === 'tienda' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('tienda')}
              >
                <Store size={17} />
                <span>Tienda</span>
              </button>
            </nav>

            <div className="topbar-right">
              <LedFrameBadge
                activeTheme={activeNeonTheme}
                intenseMode={intenseNeon}
                onSelectTheme={handleSelectNeonColor}
                onToggleIntensity={handleToggleIntensity}
              />

              <button
                type="button"
                className={`nav-tab user-tab ${activeTab === 'usuario' ? 'is-active' : ''}`}
                onClick={() => openUserSection(userSection)}
                aria-label="Abrir pestaña de Usuario"
                title={authUser ? `Usuario (${authUser.email ?? 'Conectado'})` : 'Usuario · Iniciar sesión'}
              >
                <User size={18} aria-hidden="true" />
                {authUser && (
                  <span
                    className="user-online-dot"
                    aria-hidden="true"
                    title="Conectado con Firebase"
                  />
                )}
                {totalCartItems > 0 && (
                  <span className="nav-badge" title={`${totalCartItems} en carro`}>
                    {totalCartItems}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="main-container no-print">
          {activeTab === 'tienda' && (
            <StoreView
              products={products}
              cart={cart}
              favorites={favorites}
              isAuthenticated={Boolean(authUser)}
              onAddToCart={handleAddToCart}
              onToggleFavorite={handleToggleFavorite}
              onOpenAuth={() => openUserSection('resumen')}
            />
          )}

          {activeTab === 'usuario' && (
            <UserView
              authUser={authUser}
              authLoading={authLoading}
              cloudSyncReady={cloudSyncReady}
              onAuthSuccess={(msg) => setToast(msg)}
              onSignOut={handleSignOut}
              activeSection={userSection}
              onSelectSection={setUserSection}
              userProfile={userProfile}
              onSaveProfile={handleSaveProfile}
              products={products}
              cart={cart}
              favorites={favorites}
              orders={orders}
              receipts={receipts}
              fiscalConfig={fiscalConfig}
              onAddToCart={handleAddToCart}
              onUpdateCartQuantity={handleUpdateCartQuantity}
              onClearCart={handleClearCart}
              onConfirmPurchase={handleConfirmPurchase}
              onUpdateFiscalConfig={handleUpdateFiscalConfig}
              onAddProduct={handleAddProduct}
              onAdjustStock={handleAdjustStock}
              onDeleteProduct={handleDeleteProduct}
              onToggleFavorite={handleToggleFavorite}
              onAdvanceOrderStatus={handleAdvanceOrderStatus}
              onCancelOrder={handleCancelOrder}
              onRepeatOrder={handleRepeatOrder}
              onOpenReceipt={setActiveReceipt}
              onGoToStore={() => setActiveTab('tienda')}
            />
          )}
        </main>

        <footer className="app-footer no-print">
          <div className="app-footer-inner">
            <span>
              <strong>{fiscalConfig.tradeName}</strong> · Iluminación Neón {activeNeonTheme.name}
            </span>
            <span>
              {authUser
                ? 'Precios PVP IVA incluido · Conectado a Firebase Auth y Firestore'
                : 'Precios PVP IVA incluido · Modo local (inicia sesión para sincronizar)'}
            </span>
          </div>
        </footer>
      </div>

      {activeReceipt && (
        <ReceiptView
          receipt={activeReceipt}
          onClose={() => setActiveReceipt(null)}
        />
      )}

      {toast && (
        <div className="toast no-print" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
