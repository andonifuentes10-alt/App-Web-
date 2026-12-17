import { useMemo, useState } from 'react';
import { Cloud, Heart, LogIn, Search, ShoppingBag } from 'lucide-react';
import type { CartItem, Product, ProductCategory } from '../types';
import { formatEur } from '../utils/pricing';
import { getAvailableStock, getCartQty } from '../utils/storeLogic';
import { ProductArtwork } from './ProductArtwork';

interface StoreViewProps {
  products: Product[];
  cart: CartItem[];
  favorites: string[];
  isAuthenticated?: boolean;
  onAddToCart: (productId: string) => void;
  onToggleFavorite: (productId: string) => void;
  onOpenAuth?: () => void;
}

const CATEGORIES: Array<'Todos' | ProductCategory> = [
  'Todos',
  'Zapatillas',
  'Ropa',
  'Complementos',
];

export function StoreView({
  products,
  cart,
  favorites,
  isAuthenticated = false,
  onAddToCart,
  onToggleFavorite,
  onOpenAuth,
}: StoreViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Todos' | ProductCategory>(
    'Todos',
  );
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        selectedCategory === 'Todos' || product.category === selectedCategory;
      const matchesSearch =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <section className="store-section" aria-label="Catálogo de tienda">
      {!isAuthenticated && onOpenAuth && (
        <div className="cloud-auth-banner">
          <div className="cloud-auth-copy">
            <Cloud size={17} />
            <span>
              Inicia sesión con <strong>Correo</strong> o <strong>Google</strong>{' '}
              para sincronizar tu carro, pedidos y stock en Cloud Firestore.
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenAuth}
          >
            <LogIn size={14} />
            Iniciar sesión
          </button>
        </div>
      )}

      <div className="store-toolbar">
        <div className="filter-pills" role="tablist" aria-label="Filtrar por categoría">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`filter-pill ${selectedCategory === cat ? 'is-active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="toolbar-right">
          <label className="search-box">
            <Search size={16} />
            <input
              type="search"
              placeholder="Buscar zapatillas, ropa..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="empty-state">
          <p>No hay artículos que coincidan con tu búsqueda o categoría.</p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSelectedCategory('Todos');
              setSearchQuery('');
            }}
          >
            Mostrar todo el catálogo
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {filteredProducts.map((product) => {
            const inCart = getCartQty(cart, product.id);
            const available = getAvailableStock(product, cart);
            const isOutOfStock = available <= 0;
            const isFavorite = favorites.includes(product.id);

            return (
              <article
                key={product.id}
                className={`product-card ${isOutOfStock ? 'is-sold-out' : 'is-clickable'}`}
                onClick={() => {
                  if (!isOutOfStock) onAddToCart(product.id);
                }}
              >
                <div
                  className={`product-media ${isOutOfStock ? 'is-disabled' : ''}`}
                  role="button"
                  tabIndex={isOutOfStock ? -1 : 0}
                  aria-disabled={isOutOfStock}
                  aria-label={
                    isOutOfStock
                      ? `${product.name} agotado`
                      : `Añadir ${product.name} al carro`
                  }
                  onKeyDown={(e) => {
                    if (!isOutOfStock && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onAddToCart(product.id);
                    }
                  }}
                >
                  <ProductArtwork
                    artwork={product.artwork}
                    accentColor={product.accentColor}
                    imageUrl={product.imageUrl}
                    name={product.name}
                  />
                  <span className="category-badge">{product.category}</span>
                  <button
                    type="button"
                    className={`fav-btn ${isFavorite ? 'is-active' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(product.id);
                    }}
                    aria-label={
                      isFavorite
                        ? `Quitar ${product.name} de favoritos`
                        : `Guardar ${product.name} en favoritos`
                    }
                    aria-pressed={isFavorite}
                    title={isFavorite ? 'Quitar de favoritos' : 'Guardar en favoritos'}
                  >
                    <Heart
                      size={15}
                      fill={isFavorite ? 'currentColor' : 'none'}
                    />
                  </button>
                  {isOutOfStock ? (
                    <span className="stock-status-badge sold-out">Agotado</span>
                  ) : available <= 2 ? (
                    <span className="stock-status-badge low">
                      Últimas {available} ud.
                    </span>
                  ) : null}
                </div>

                <div className="product-body">
                  <div className="product-title-row">
                    <h3>{product.name}</h3>
                    <span className="product-price">{formatEur(product.price)}</span>
                  </div>
                  <p className="product-desc">{product.description}</p>

                  <div className="product-availability">
                    <span>
                      Disponible:{' '}
                      <strong className={isOutOfStock ? 'text-danger' : ''}>
                        {available} ud.
                      </strong>
                    </span>
                    {inCart > 0 && (
                      <span className="reserved-pill">{inCart} en carro</span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-full"
                    disabled={isOutOfStock}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToCart(product.id);
                    }}
                  >
                    <ShoppingBag size={16} />
                    {isOutOfStock ? 'Agotado' : 'Añadir al carro'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
