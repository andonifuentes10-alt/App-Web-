import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ListChecks, ShoppingBag, Store } from 'lucide-react';
import { CartView } from './components/CartView';
import { CatalogManagerView } from './components/CatalogManagerView';
import { LedFrameBadge } from './components/LedFrameBadge';
import { ReceiptView } from './components/ReceiptView';
import { StoreView } from './components/StoreView';
import type {
  CartItem,
  FiscalConfig,
  PaymentMethod,
  Product,
  Receipt,
} from './types';
import {
  loadCart,
  loadFiscalConfig,
  loadProducts,
  loadReceiptSequence,
  loadReceipts,
  saveCart,
  saveFiscalConfig,
  saveProducts,
  saveReceiptSequence,
  saveReceipts,
} from './utils/storage';
import {
  addToCart,
  adjustProductStock,
  checkoutOrder,
  removeProductFromStore,
  updateCartQuantity,
} from './utils/storeLogic';

type ActiveTab = 'tienda' | 'carro' | 'stock';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tienda');
  const [products, setProducts] = useState<Product[]>(() => loadProducts());
  const [cart, setCart] = useState<CartItem[]>(() => loadCart(loadProducts()));
  const [receipts, setReceipts] = useState<Receipt[]>(() => loadReceipts());
  const [receiptSequence, setReceiptSequence] = useState<number>(() =>
    loadReceiptSequence(),
  );
  const [fiscalConfig, setFiscalConfig] = useState<FiscalConfig>(() =>
    loadFiscalConfig(),
  );
  const [activeReceipt, setActiveReceipt] = useState<Receipt | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [intenseNeon, setIntenseNeon] = useState<boolean>(true);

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
    saveReceiptSequence(receiptSequence);
  }, [receiptSequence]);

  useEffect(() => {
    saveFiscalConfig(fiscalConfig);
  }, [fiscalConfig]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  function handleAddToCart(productId: string) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const nextCart = addToCart(products, cart, productId);
    if (nextCart === cart || nextCart.length === cart.length &&
        nextCart.every((item, i) => item.quantity === cart[i]?.quantity)) {
      setToast(`Sin más unidades disponibles de ${product.name}`);
      return;
    }
    setCart(nextCart);
    setToast(`Añadido al carro: ${product.name}`);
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

    setProducts(result.products);
    setCart(result.cart);
    setReceipts((prev) => [result.receipt, ...prev]);
    setReceiptSequence(result.nextSequence);
    setActiveReceipt(result.receipt);
    setToast(`Compra confirmada · Tique ${result.receipt.number}`);
    return null;
  }

  const ledStyleVars = {
    '--led-color': '#00A8FF',
    '--led-secondary': '#5CE1FF',
    '--led-core': '#E8FBFF',
    '--led-glow': intenseNeon ? 'rgba(0, 168, 255, 0.85)' : 'rgba(0, 150, 255, 0.55)',
    '--led-deep': intenseNeon ? 'rgba(0, 82, 255, 0.62)' : 'rgba(0, 72, 255, 0.36)',
    '--led-soft': intenseNeon ? 'rgba(0, 158, 255, 0.16)' : 'rgba(0, 140, 255, 0.10)',
    '--led-ink': '#040A14',
  } as CSSProperties;

  return (
    <div className={`led-viewport ${intenseNeon ? 'neon-ultra' : ''}`} style={ledStyleVars}>
      <div className="led-screen-edge no-print" aria-hidden="true" />
      <div className="led-app-frame">
        <header className="topbar no-print">
          <div className="topbar-inner">
            <div className="brand" onClick={() => setActiveTab('tienda')} role="button" tabIndex={0}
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
              <button
                type="button"
                className={`nav-tab ${activeTab === 'carro' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('carro')}
              >
                <ShoppingBag size={17} />
                <span>Carro</span>
                {totalCartItems > 0 && (
                  <span className="nav-badge">{totalCartItems}</span>
                )}
              </button>
              <button
                type="button"
                className={`nav-tab ${activeTab === 'stock' ? 'is-active' : ''}`}
                onClick={() => setActiveTab('stock')}
                title="Gestión de stock, añadir y quitar productos"
              >
                <ListChecks size={17} />
                <span>Stock</span>
              </button>
            </nav>

            <LedFrameBadge
              intenseMode={intenseNeon}
              onToggleIntensity={() => setIntenseNeon((prev) => !prev)}
            />
          </div>
        </header>

        <main className="main-container no-print">
          {activeTab === 'tienda' && (
            <StoreView
              products={products}
              cart={cart}
              onAddToCart={handleAddToCart}
              onAdjustStock={handleAdjustStock}
            />
          )}
          {activeTab === 'carro' && (
            <CartView
              products={products}
              cart={cart}
              fiscalConfig={fiscalConfig}
              receipts={receipts}
              onUpdateCartQuantity={handleUpdateCartQuantity}
              onClearCart={handleClearCart}
              onConfirmPurchase={handleConfirmPurchase}
              onUpdateFiscalConfig={setFiscalConfig}
              onOpenReceipt={setActiveReceipt}
              onGoToStore={() => setActiveTab('tienda')}
            />
          )}
          {activeTab === 'stock' && (
            <CatalogManagerView
              products={products}
              cart={cart}
              onAddProduct={handleAddProduct}
              onAdjustStock={handleAdjustStock}
              onDeleteProduct={handleDeleteProduct}
              onGoToStore={() => setActiveTab('tienda')}
            />
          )}
        </main>

        <footer className="app-footer no-print">
          <div className="app-footer-inner">
            <span>
              <strong>{fiscalConfig.tradeName}</strong> · Iluminación Neón Azul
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
