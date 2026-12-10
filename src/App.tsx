import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Store, User } from 'lucide-react';
import { LedFrameBadge } from './components/LedFrameBadge';
import { ReceiptView } from './components/ReceiptView';
import { StoreView } from './components/StoreView';
import { UserView } from './components/UserView';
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
  removeProductFromStore,
  updateCartQuantity,
} from './utils/storeLogic';

type ActiveTab = 'tienda' | 'usuario';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tienda');
  const [userSection, setUserSection] = useState<UserSection>('resumen');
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

  // Persist all core states to localStorage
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
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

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
    setCart(nextCart);
    setToast(`Añadido al carro: ${product.name}`);
  }

  function handleToggleFavorite(productId: string) {
    const product = products.find((p) => p.id === productId);
    setFavorites((prev) => {
      const exists = prev.includes(productId);
      if (product) {
        setToast(
          exists
            ? `Quitado de favoritos: ${product.name}`
            : `Guardado en favoritos: ${product.name}`,
        );
      }
      return exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
    });
  }

  function handleAddProduct(newProduct: Omit<Product, 'id'>) {
    const id = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setProducts((prev) => [{ ...newProduct, id }, ...prev]);
    setToast(`Producto añadido: ${newProduct.name}`);
  }

  function handleAdjustStock(productId: string, delta: number) {
    const result = adjustProductStock(products, cart, productId, delta);
    setProducts(result.products);
    setCart(result.cart);
    if (result.clampedInCart) {
      setToast('Stock actualizado y carro ajustado al nuevo inventario.');
    }
  }

  function handleDeleteProduct(productId: string) {
    const target = products.find((p) => p.id === productId);
    const result = removeProductFromStore(products, cart, productId);
    setProducts(result.products);
    setCart(result.cart);
    setFavorites((prev) => prev.filter((id) => id !== productId));
    if (target) {
      setToast(`Eliminado del catálogo: ${target.name}`);
    }
  }

  function handleUpdateCartQuantity(productId: string, nextQuantity: number) {
    setCart((prev) => updateCartQuantity(products, prev, productId, nextQuantity));
  }

  function handleClearCart() {
    setCart([]);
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

    setProducts(result.products);
    setCart(result.cart);
    setReceipts((prev) => [result.receipt, ...prev]);
    setOrders((prev) => [newOrder, ...prev]);
    setReceiptSequence(result.nextSequence);
    setActiveReceipt(result.receipt);
    setToast(`Pedido ${newOrder.orderNumber} confirmado · Tique ${result.receipt.number}`);
    return null;
  }

  function handleAdvanceOrderStatus(orderId: string) {
    setOrders((prev) => advanceOrderStatus(prev, orderId));
    setToast('Estado del pedido actualizado');
  }

  function handleCancelOrder(orderId: string) {
    const result = cancelOrderAndRestoreStock(orders, products, orderId);
    if (!result.cancelled) return;
    setOrders(result.orders);
    setProducts(result.products);
    setToast('Pedido cancelado y stock devuelto a tienda.');
  }

  function handleRepeatOrder(order: Order) {
    let nextCart = [...cart];
    let addedCount = 0;

    for (const line of order.lines) {
      for (let i = 0; i < line.quantity; i += 1) {
        const updated = addToCart(products, nextCart, line.productId);
        if (updated !== nextCart &&
            updated.reduce((s, it) => s + it.quantity, 0) >
              nextCart.reduce((s, it) => s + it.quantity, 0)) {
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
    openUserSection('carro');
    setToast(`${addedCount} artículo(s) añadidos de nuevo al carro.`);
  }

  function handleSaveProfile(nextProfile: UserProfile) {
    setUserProfile(nextProfile);
    saveUserProfile(nextProfile);
    setToast('Perfil y preferencias guardados');
  }

  const activeNeonTheme = useMemo(
    () => getNeonThemeById(neonColorId),
    [neonColorId],
  );

  function handleSelectNeonColor(nextColorId: string) {
    const theme = getNeonThemeById(nextColorId);
    setNeonColorId(theme.id);
    saveNeonColorId(theme.id);
    setToast(`Neón ${theme.name} activado y guardado`);
  }

  function handleToggleIntensity() {
    setIntenseNeon((prev) => {
      const next = !prev;
      saveNeonIntense(next);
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
                title="Usuario"
              >
                <User size={18} aria-hidden="true" />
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
              onAddToCart={handleAddToCart}
              onAdjustStock={handleAdjustStock}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {activeTab === 'usuario' && (
            <UserView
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
              onUpdateFiscalConfig={setFiscalConfig}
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
            <span>Precios PVP IVA incluido · Datos persistentes en navegador</span>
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
