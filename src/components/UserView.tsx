import { useMemo, useState, type FormEvent } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  CheckCircle2,
  Cloud,
  CreditCard,
  FileText,
  Heart,
  ListChecks,
  LogOut,
  MapPin,
  Package,
  RefreshCw,
  Ruler,
  ShoppingBag,
  Trash2,
  Truck,
  User,
  UserCog,
  XCircle,
} from 'lucide-react';
import type {
  CartItem,
  FiscalConfig,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Receipt,
  UserProfile,
  UserSection,
} from '../types';
import { formatEur, formatEurFromCents, toCents } from '../utils/pricing';
import { formatReceiptDateTime } from '../utils/receiptExport';
import {
  calculateLoyaltyStats,
  getAvailableStock,
  getNextOrderStatus,
  ORDER_FLOW,
} from '../utils/storeLogic';
import { AuthPanel } from './AuthPanel';
import { CartView } from './CartView';
import { CatalogManagerView } from './CatalogManagerView';
import { ProductArtwork } from './ProductArtwork';

interface UserViewProps {
  authUser: FirebaseUser | null;
  authLoading: boolean;
  cloudSyncReady: boolean;
  onAuthSuccess: (message: string) => void;
  onSignOut: () => void;
  activeSection: UserSection;
  onSelectSection: (section: UserSection) => void;
  userProfile: UserProfile;
  onSaveProfile: (profile: UserProfile) => void;
  products: Product[];
  cart: CartItem[];
  favorites: string[];
  orders: Order[];
  receipts: Receipt[];
  fiscalConfig: FiscalConfig;
  onAddToCart: (productId: string) => void;
  onUpdateCartQuantity: (productId: string, nextQuantity: number) => void;
  onClearCart: () => void;
  onConfirmPurchase: (
    paymentMethod: PaymentMethod,
    cashTenderedEuros?: number,
  ) => string | null;
  onUpdateFiscalConfig: (config: FiscalConfig) => void;
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onAdjustStock: (productId: string, delta: number) => void;
  onDeleteProduct: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onAdvanceOrderStatus: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
  onRepeatOrder: (order: Order) => void;
  onOpenReceipt: (receipt: Receipt) => void;
  onGoToStore: () => void;
}

type OrderFilter = 'Todos' | 'En curso' | 'Entregados' | 'Cancelados';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getOrderBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'Entregado':
      return 'is-delivered';
    case 'Cancelado':
      return 'is-cancelled';
    case 'En reparto':
      return 'is-shipping';
    default:
      return 'is-active';
  }
}

export function UserView({
  authUser,
  authLoading,
  cloudSyncReady,
  onAuthSuccess,
  onSignOut,
  activeSection,
  onSelectSection,
  userProfile,
  onSaveProfile,
  products,
  cart,
  favorites,
  orders,
  receipts,
  fiscalConfig,
  onAddToCart,
  onUpdateCartQuantity,
  onClearCart,
  onConfirmPurchase,
  onUpdateFiscalConfig,
  onAddProduct,
  onAdjustStock,
  onDeleteProduct,
  onToggleFavorite,
  onAdvanceOrderStatus,
  onCancelOrder,
  onRepeatOrder,
  onOpenReceipt,
  onGoToStore,
}: UserViewProps) {
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('Todos');
  const [draftProfile, setDraftProfile] = useState<UserProfile>(userProfile);

  const totalCartItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const cartTotalCents = useMemo(() => {
    return cart.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return sum;
      return sum + toCents(product.price) * item.quantity;
    }, 0);
  }, [cart, products]);

  const totalStoreStock = useMemo(
    () => products.reduce((sum, p) => sum + p.stock, 0),
    [products],
  );

  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock <= 0).length,
    [products],
  );

  const favoriteProducts = useMemo(
    () => products.filter((p) => favorites.includes(p.id)),
    [products, favorites],
  );

  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== 'Entregado' && o.status !== 'Cancelado',
      ).length,
    [orders],
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (orderFilter === 'Todos') return true;
      if (orderFilter === 'En curso') {
        return order.status !== 'Entregado' && order.status !== 'Cancelado';
      }
      if (orderFilter === 'Entregados') return order.status === 'Entregado';
      return order.status === 'Cancelado';
    });
  }, [orders, orderFilter]);

  const loyalty = useMemo(() => calculateLoyaltyStats(orders), [orders]);

  function handleProfileSubmit(event: FormEvent) {
    event.preventDefault();
    onSaveProfile({
      ...draftProfile,
      name: draftProfile.name.trim() || 'Cliente K&T',
      email: draftProfile.email.trim(),
      phone: draftProfile.phone.trim(),
      address: draftProfile.address.trim(),
      city: draftProfile.city.trim(),
      postalCode: draftProfile.postalCode.trim(),
    });
  }

  function handleOpenReceiptForOrder(order: Order) {
    const found = receipts.find((r) => r.id === order.receiptId);
    if (found) {
      onOpenReceipt(found);
    }
  }

  if (authLoading) {
    return (
      <section className="user-section" aria-label="Área de usuario">
        <div className="empty-cart-card">
          <h2>Conectando con Firebase...</h2>
          <p>Comprobando tu sesión y cargando tus datos de Firestore.</p>
        </div>
      </section>
    );
  }

  if (!authUser) {
    return (
      <section className="user-section" aria-label="Acceso de usuario">
        <AuthPanel onAuthSuccess={onAuthSuccess} />
      </section>
    );
  }

  return (
    <section className="user-section" aria-label="Área de usuario">
      {/* Firebase Auth Status Bar */}
      <div className="user-firebase-bar">
        <div className="firebase-status-copy">
          <Cloud size={15} />
          <span>
            {cloudSyncReady
              ? 'Sincronizado con Cloud Firestore'
              : 'Conectando con Firestore...'}
            {' · '}
            <strong>{authUser.email || authUser.displayName || authUser.uid}</strong>
          </span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          onClick={onSignOut}
        >
          <LogOut size={13} />
          Cerrar sesión
        </button>
      </div>

      {/* User Hero Header */}
      <div className="user-hero-card">
        <div className="user-identity">
          {authUser.photoURL ? (
            <img
              src={authUser.photoURL}
              alt={userProfile.name}
              className="user-avatar-img"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="user-avatar" aria-hidden="true">
              {getInitials(userProfile.name)}
            </div>
          )}
          <div className="user-identity-copy">
            <div className="user-name-row">
              <h1>{userProfile.name}</h1>
              <span className="club-tier-pill">
                <Award size={13} />
                Club {loyalty.tier}
              </span>
            </div>
            <p className="user-meta-line">
              {userProfile.email} · Talla {userProfile.shoeSize} /{' '}
              {userProfile.clothingSize} · {userProfile.city}
            </p>
          </div>
        </div>

        <div className="user-club-progress">
          <div className="club-points-top">
            <span>
              <strong>{loyalty.points}</strong> pts K&amp;T
            </span>
            <small>
              {loyalty.nextTier
                ? `A ${loyalty.pointsToNext} pts de ${loyalty.nextTier}`
                : 'Nivel máximo alcanzado'}
            </small>
          </div>
          <div className="club-bar-track" aria-hidden="true">
            <div
              className="club-bar-fill"
              style={{ width: `${loyalty.progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Sub-navigation inside Usuario */}
      <div className="user-subnav" role="tablist" aria-label="Opciones de usuario">
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'resumen'}
          className={`user-subtab ${activeSection === 'resumen' ? 'is-active' : ''}`}
          onClick={() => onSelectSection('resumen')}
        >
          <User size={15} />
          <span>Resumen</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'carro'}
          className={`user-subtab ${activeSection === 'carro' ? 'is-active' : ''}`}
          onClick={() => onSelectSection('carro')}
        >
          <ShoppingBag size={15} />
          <span>Carro</span>
          {totalCartItems > 0 && (
            <span className="subtab-badge">{totalCartItems}</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'stock'}
          className={`user-subtab ${activeSection === 'stock' ? 'is-active' : ''}`}
          onClick={() => onSelectSection('stock')}
        >
          <ListChecks size={15} />
          <span>Stock</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'pedidos'}
          className={`user-subtab ${activeSection === 'pedidos' ? 'is-active' : ''}`}
          onClick={() => onSelectSection('pedidos')}
        >
          <Package size={15} />
          <span>Pedidos</span>
          {orders.length > 0 && (
            <span className="subtab-badge">{orders.length}</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'favoritos'}
          className={`user-subtab ${activeSection === 'favoritos' ? 'is-active' : ''}`}
          onClick={() => onSelectSection('favoritos')}
        >
          <Heart size={15} />
          <span>Favoritos</span>
          {favoriteProducts.length > 0 && (
            <span className="subtab-badge">{favoriteProducts.length}</span>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'cuenta'}
          className={`user-subtab ${activeSection === 'cuenta' ? 'is-active' : ''}`}
          onClick={() => {
            setDraftProfile(userProfile);
            onSelectSection('cuenta');
          }}
        >
          <UserCog size={15} />
          <span>Mi Cuenta</span>
        </button>
      </div>

      {/* Section: Resumen */}
      {activeSection === 'resumen' && (
        <div className="user-overview">
          <div className="quick-hub-grid">
            <button
              type="button"
              className="hub-card"
              onClick={() => onSelectSection('carro')}
            >
              <div className="hub-card-icon">
                <ShoppingBag size={20} />
              </div>
              <div className="hub-card-body">
                <span className="hub-card-label">Carro de compra</span>
                <strong className="hub-card-value">
                  {totalCartItems > 0
                    ? `${totalCartItems} ud. · ${formatEurFromCents(cartTotalCents)}`
                    : 'Carro vacío'}
                </strong>
                <small>Revisar artículos, pago y emitir tique</small>
              </div>
              <ArrowRight size={16} className="hub-card-arrow" />
            </button>

            <button
              type="button"
              className="hub-card"
              onClick={() => onSelectSection('stock')}
            >
              <div className="hub-card-icon">
                <ListChecks size={20} />
              </div>
              <div className="hub-card-body">
                <span className="hub-card-label">Gestión de Stock</span>
                <strong className="hub-card-value">
                  {products.length} refs · {totalStoreStock} ud.
                </strong>
                <small>
                  {outOfStockCount > 0
                    ? `${outOfStockCount} producto(s) agotado(s)`
                    : 'Añadir, editar inventario o retirar'}
                </small>
              </div>
              <ArrowRight size={16} className="hub-card-arrow" />
            </button>

            <button
              type="button"
              className="hub-card"
              onClick={() => onSelectSection('pedidos')}
            >
              <div className="hub-card-icon">
                <Package size={20} />
              </div>
              <div className="hub-card-body">
                <span className="hub-card-label">Mis Pedidos</span>
                <strong className="hub-card-value">
                  {orders.length}{' '}
                  {orders.length === 1 ? 'pedido' : 'pedidos'}
                </strong>
                <small>
                  {activeOrdersCount > 0
                    ? `${activeOrdersCount} en seguimiento activo`
                    : 'Seguimiento, estado y tiques'}
                </small>
              </div>
              <ArrowRight size={16} className="hub-card-arrow" />
            </button>

            <button
              type="button"
              className="hub-card"
              onClick={() => onSelectSection('favoritos')}
            >
              <div className="hub-card-icon">
                <Heart size={20} />
              </div>
              <div className="hub-card-body">
                <span className="hub-card-label">Lista de Favoritos</span>
                <strong className="hub-card-value">
                  {favoriteProducts.length}{' '}
                  {favoriteProducts.length === 1 ? 'guardado' : 'guardados'}
                </strong>
                <small>Zapatillas y prendas guardadas</small>
              </div>
              <ArrowRight size={16} className="hub-card-arrow" />
            </button>
          </div>

          <div className="user-summary-panels">
            <div className="user-panel">
              <div className="user-panel-head">
                <h2>
                  <Truck size={17} /> Último pedido
                </h2>
                {orders.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => onSelectSection('pedidos')}
                  >
                    Ver todos
                  </button>
                )}
              </div>

              {orders.length === 0 ? (
                <div className="user-panel-empty">
                  <p>
                    Todavía no has completado ningún pedido. Añade artículos al
                    carro para generar tu primer pedido con seguimiento.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={onGoToStore}
                  >
                    Ir a la Tienda
                  </button>
                </div>
              ) : (
                <div className="latest-order-box">
                  <div className="latest-order-top">
                    <div>
                      <strong>{orders[0].orderNumber}</strong>
                      <small>{formatReceiptDateTime(orders[0].createdAt)}</small>
                    </div>
                    <span
                      className={`order-status-badge ${getOrderBadgeClass(orders[0].status)}`}
                    >
                      {orders[0].status}
                    </span>
                  </div>
                  <p className="latest-order-meta">
                    {orders[0].lines.reduce((s, l) => s + l.quantity, 0)} artículo(s) ·{' '}
                    <strong className="num">
                      {formatEurFromCents(orders[0].totalCents)}
                    </strong>{' '}
                    · {orders[0].paymentMethod}
                  </p>
                  <div className="latest-order-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSelectSection('pedidos')}
                    >
                      Seguir pedido
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleOpenReceiptForOrder(orders[0])}
                    >
                      <FileText size={14} /> Ver tique
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="user-panel">
              <div className="user-panel-head">
                <h2>
                  <MapPin size={17} /> Envío y preferencias
                </h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => {
                    setDraftProfile(userProfile);
                    onSelectSection('cuenta');
                  }}
                >
                  Editar
                </button>
              </div>

              <div className="user-prefs-list">
                <div className="pref-item">
                  <MapPin size={15} />
                  <div>
                    <span>Dirección de entrega</span>
                    <strong>
                      {userProfile.address}, {userProfile.postalCode} {userProfile.city}
                    </strong>
                  </div>
                </div>
                <div className="pref-item">
                  <Ruler size={15} />
                  <div>
                    <span>Tallas habituales</span>
                    <strong>
                      Calzado {userProfile.shoeSize} · Ropa {userProfile.clothingSize}
                    </strong>
                  </div>
                </div>
                <div className="pref-item">
                  <CreditCard size={15} />
                  <div>
                    <span>Método de pago preferido</span>
                    <strong>{userProfile.preferredPayment}</strong>
                  </div>
                </div>
                <div className="pref-item">
                  <Bell size={15} />
                  <div>
                    <span>Alertas activas</span>
                    <strong>
                      {[
                        userProfile.notifyDrops && 'Lanzamientos',
                        userProfile.notifyRestocks && 'Reposiciones',
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Desactivadas'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section: Carro */}
      {activeSection === 'carro' && (
        <CartView
          products={products}
          cart={cart}
          fiscalConfig={fiscalConfig}
          receipts={receipts}
          preferredPayment={userProfile.preferredPayment}
          onUpdateCartQuantity={onUpdateCartQuantity}
          onClearCart={onClearCart}
          onConfirmPurchase={onConfirmPurchase}
          onUpdateFiscalConfig={onUpdateFiscalConfig}
          onOpenReceipt={onOpenReceipt}
          onGoToStore={onGoToStore}
        />
      )}

      {/* Section: Stock */}
      {activeSection === 'stock' && (
        <CatalogManagerView
          products={products}
          cart={cart}
          onAddProduct={onAddProduct}
          onAdjustStock={onAdjustStock}
          onDeleteProduct={onDeleteProduct}
          onGoToStore={onGoToStore}
        />
      )}

      {/* Section: Pedidos */}
      {activeSection === 'pedidos' && (
        <div className="orders-section">
          <div className="section-hero">
            <div>
              <span className="eyebrow">Seguimiento en tiempo real · Compras</span>
              <h2>Mis Pedidos</h2>
              <p className="hero-subtitle">
                Consulta el estado de tus pedidos, descarga su factura
                simplificada o vuelve a añadir los artículos al carro.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={onGoToStore}>
              <ArrowLeft size={16} />
              Ir a Tienda
            </button>
          </div>

          <div className="filter-pills orders-filter-row" role="tablist" aria-label="Filtrar pedidos">
            {(['Todos', 'En curso', 'Entregados', 'Cancelados'] as OrderFilter[]).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={orderFilter === tab}
                  className={`filter-pill ${orderFilter === tab ? 'is-active' : ''}`}
                  onClick={() => setOrderFilter(tab)}
                >
                  {tab}
                </button>
              ),
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="empty-cart-card">
              <h3>
                {orders.length === 0
                  ? 'Aún no tienes pedidos registrados'
                  : 'No hay pedidos en este filtro'}
              </h3>
              <p>
                Cuando confirmes una compra desde el <strong>Carro</strong>,
                aparecerá aquí con su seguimiento completo.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={
                  totalCartItems > 0
                    ? () => onSelectSection('carro')
                    : onGoToStore
                }
              >
                {totalCartItems > 0 ? 'Ir al Carro para pagar' : 'Explorar Tienda'}
              </button>
            </div>
          ) : (
            <div className="orders-list">
              {filteredOrders.map((order) => {
                const nextStatus = getNextOrderStatus(order.status);
                const activeStepIdx = ORDER_FLOW.indexOf(order.status);
                const receiptExists = receipts.some((r) => r.id === order.receiptId);

                return (
                  <article key={order.id} className="order-card">
                    <div className="order-card-header">
                      <div>
                        <div className="order-id-line">
                          <strong>{order.orderNumber}</strong>
                          <span className="order-receipt-tag">
                            Tique {order.receiptNumber}
                          </span>
                        </div>
                        <small className="order-date-line">
                          {formatReceiptDateTime(order.createdAt)} · Entrega estimada:{' '}
                          {order.estimatedDelivery}
                        </small>
                      </div>

                      <div className="order-header-right">
                        <span
                          className={`order-status-badge ${getOrderBadgeClass(order.status)}`}
                        >
                          {order.status}
                        </span>
                        <strong className="order-total num">
                          {formatEurFromCents(order.totalCents)}
                        </strong>
                      </div>
                    </div>

                    {order.status !== 'Cancelado' && (
                      <div className="order-stepper" aria-label="Progreso del envío">
                        {ORDER_FLOW.map((step, idx) => {
                          const isDone = activeStepIdx >= idx;
                          return (
                            <div
                              key={step}
                              className={`order-step ${isDone ? 'is-done' : ''}`}
                            >
                              <span className="order-step-dot" />
                              <span>{step}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <ul className="order-lines">
                      {order.lines.map((line) => (
                        <li key={`${order.id}-${line.productId}`}>
                          <span>
                            {line.quantity}× {line.name}
                          </span>
                          <span className="num">
                            {formatEurFromCents(line.lineTotalCents)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="order-card-footer">
                      <span className="order-shipping-meta">
                        <MapPin size={13} /> {order.shippingAddress} ·{' '}
                        {order.paymentMethod}
                      </span>

                      <div className="order-card-actions">
                        {nextStatus && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onAdvanceOrderStatus(order.id)}
                          >
                            <CheckCircle2 size={14} />
                            Marcar {nextStatus}
                          </button>
                        )}
                        {receiptExists && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleOpenReceiptForOrder(order)}
                          >
                            <FileText size={14} />
                            Tique
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onRepeatOrder(order)}
                        >
                          <RefreshCw size={14} />
                          Repetir
                        </button>
                        {order.status !== 'Entregado' &&
                          order.status !== 'Cancelado' && (
                            <button
                              type="button"
                              className="btn btn-danger-soft btn-sm"
                              onClick={() => onCancelOrder(order.id)}
                            >
                              <XCircle size={14} />
                              Cancelar
                            </button>
                          )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Section: Favoritos */}
      {activeSection === 'favoritos' && (
        <div className="favorites-section">
          <div className="section-hero">
            <div>
              <span className="eyebrow">Lista de Deseos · Guardados</span>
              <h2>Favoritos ({favoriteProducts.length})</h2>
              <p className="hero-subtitle">
                Tus zapatillas, prendas y complementos favoritos listos para
                añadir al carro cuando quieras.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={onGoToStore}>
              <ArrowLeft size={16} />
              Explorar catálogo
            </button>
          </div>

          {favoriteProducts.length === 0 ? (
            <div className="empty-cart-card">
              <h3>No tienes productos en favoritos</h3>
              <p>
                Pulsa el icono de corazón en cualquier artículo de la{' '}
                <strong>Tienda</strong> para guardarlo aquí.
              </p>
              <button type="button" className="btn btn-primary" onClick={onGoToStore}>
                Descubrir productos
              </button>
            </div>
          ) : (
            <div className="wishlist-grid">
              {favoriteProducts.map((product) => {
                const available = getAvailableStock(product, cart);
                const isOutOfStock = available <= 0;

                return (
                  <article key={product.id} className="wishlist-card">
                    <div className="wishlist-media">
                      <ProductArtwork
                        artwork={product.artwork}
                        accentColor={product.accentColor}
                        imageUrl={product.imageUrl}
                        name={product.name}
                      />
                    </div>
                    <div className="wishlist-body">
                      <span className="cart-item-cat">{product.category}</span>
                      <h3>{product.name}</h3>
                      <div className="wishlist-price-row">
                        <strong className="product-price">
                          {formatEur(product.price)}
                        </strong>
                        <small>
                          {isOutOfStock ? 'Agotado' : `${available} ud. disp.`}
                        </small>
                      </div>
                      <div className="wishlist-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={isOutOfStock}
                          onClick={() => onAddToCart(product.id)}
                        >
                          <ShoppingBag size={14} />
                          {isOutOfStock ? 'Agotado' : 'Al carro'}
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => onToggleFavorite(product.id)}
                          aria-label={`Quitar ${product.name} de favoritos`}
                          title="Quitar de favoritos"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Section: Mi Cuenta */}
      {activeSection === 'cuenta' && (
        <form className="add-product-panel account-form" onSubmit={handleProfileSubmit}>
          <div className="panel-head">
            <h2>Datos personales, envío y preferencias</h2>
            <p>
              Esta información se guarda en Firestore y se utiliza para tus
              pedidos y método de pago predeterminado en el carro.
            </p>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Nombre completo</span>
              <input
                type="text"
                value={draftProfile.name}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, name: e.target.value })
                }
                required
              />
            </label>

            <label className="field">
              <span>Email</span>
              <input
                type="email"
                value={draftProfile.email}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, email: e.target.value })
                }
                required
              />
            </label>

            <label className="field">
              <span>Teléfono</span>
              <input
                type="tel"
                value={draftProfile.phone}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, phone: e.target.value })
                }
              />
            </label>

            <label className="field field-span-2">
              <span>Dirección de envío</span>
              <input
                type="text"
                value={draftProfile.address}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, address: e.target.value })
                }
              />
            </label>

            <label className="field">
              <span>Ciudad</span>
              <input
                type="text"
                value={draftProfile.city}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, city: e.target.value })
                }
              />
            </label>

            <label className="field">
              <span>Código postal</span>
              <input
                type="text"
                value={draftProfile.postalCode}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, postalCode: e.target.value })
                }
              />
            </label>

            <label className="field">
              <span>Talla de zapatillas</span>
              <select
                value={draftProfile.shoeSize}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, shoeSize: e.target.value })
                }
              >
                {['38 EU', '39 EU', '40 EU', '41 EU', '42 EU', '43 EU', '44 EU', '45 EU', '46 EU'].map(
                  (size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label className="field">
              <span>Talla de ropa</span>
              <select
                value={draftProfile.clothingSize}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    clothingSize: e.target.value,
                  })
                }
              >
                {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Método de pago preferido</span>
              <select
                value={draftProfile.preferredPayment}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    preferredPayment: e.target.value as PaymentMethod,
                  })
                }
              >
                <option value="Tarjeta">Tarjeta</option>
                <option value="Bizum">Bizum</option>
                <option value="Efectivo">Efectivo</option>
              </select>
            </label>
          </div>

          <div className="account-toggles">
            <label className="toggle-check">
              <input
                type="checkbox"
                checked={draftProfile.notifyDrops}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    notifyDrops: e.target.checked,
                  })
                }
              />
              <span>Avisarme de nuevos lanzamientos y ediciones limitadas</span>
            </label>

            <label className="toggle-check">
              <input
                type="checkbox"
                checked={draftProfile.notifyRestocks}
                onChange={(e) =>
                  setDraftProfile({
                    ...draftProfile,
                    notifyRestocks: e.target.checked,
                  })
                }
              />
              <span>Alertas de reposición de mis productos favoritos</span>
            </label>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              <CheckCircle2 size={16} />
              Guardar cambios de cuenta
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
