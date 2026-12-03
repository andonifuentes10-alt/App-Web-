import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Minus,
  PackageCheck,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  CartItem,
  Product,
  ProductArtworkId,
  ProductCategory,
} from '../types';
import { formatEur } from '../utils/pricing';
import { getCartQty } from '../utils/storeLogic';
import { ProductArtwork } from './ProductArtwork';

interface CatalogManagerViewProps {
  products: Product[];
  cart: CartItem[];
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onAdjustStock: (productId: string, delta: number) => void;
  onDeleteProduct: (productId: string) => void;
  onGoToStore: () => void;
}

const CATEGORIES: Array<'Todos' | ProductCategory> = [
  'Todos',
  'Zapatillas',
  'Ropa',
  'Complementos',
];

const ARTWORK_OPTIONS: Array<{ value: ProductArtworkId; label: string }> = [
  { value: 'sneaker-runner', label: 'Zapatilla Runner' },
  { value: 'sneaker-court', label: 'Zapatilla Court' },
  { value: 'sneaker-trail', label: 'Zapatilla Trail' },
  { value: 'hoodie', label: 'Sudadera' },
  { value: 'tshirt', label: 'Camiseta' },
  { value: 'cargo', label: 'Pantalón Cargo' },
  { value: 'cap', label: 'Gorra' },
  { value: 'bag', label: 'Mochila / Bolso' },
  { value: 'socks', label: 'Calcetines' },
];

const DEFAULT_ARTWORK_BY_CATEGORY: Record<ProductCategory, ProductArtworkId> = {
  Zapatillas: 'sneaker-runner',
  Ropa: 'hoodie',
  Complementos: 'cap',
};

export function CatalogManagerView({
  products,
  cart,
  onAddProduct,
  onAdjustStock,
  onDeleteProduct,
  onGoToStore,
}: CatalogManagerViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'Todos' | ProductCategory>(
    'Todos',
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Add product form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Zapatillas');
  const [priceInput, setPriceInput] = useState('');
  const [stockInput, setStockInput] = useState('5');
  const [description, setDescription] = useState('');
  const [artwork, setArtwork] = useState<ProductArtworkId>('sneaker-runner');
  const [imageUrl, setImageUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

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

  const totalUnitsInStore = useMemo(
    () => products.reduce((sum, p) => sum + p.stock, 0),
    [products],
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock <= 0).length,
    [products],
  );

  function handleCategoryChange(nextCategory: ProductCategory) {
    setCategory(nextCategory);
    setArtwork(DEFAULT_ARTWORK_BY_CATEGORY[nextCategory]);
  }

  function handleSubmitNewProduct(event: FormEvent) {
    event.preventDefault();
    const trimmedName = name.trim();
    const parsedPrice = Number(priceInput.replace(',', '.'));
    const parsedStock = Number.parseInt(stockInput, 10);

    if (!trimmedName) {
      setFormError('Indica el nombre del artículo.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setFormError('Introduce un precio válido mayor que 0 €.');
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setFormError('El stock inicial debe ser un número entero igual o mayor a 0.');
      return;
    }

    onAddProduct({
      name: trimmedName,
      category,
      description:
        description.trim() ||
        `${category} de colección urbana disponible en tienda.`,
      price: Math.round(parsedPrice * 100) / 100,
      stock: parsedStock,
      artwork,
      accentColor: '#1E293B',
      imageUrl: imageUrl.trim() || undefined,
    });

    setName('');
    setPriceInput('');
    setStockInput('5');
    setDescription('');
    setImageUrl('');
    setFormError(null);
  }

  return (
    <section className="manager-section" aria-label="Gestión de stock y productos">
      <div className="section-hero">
        <div>
          <span className="eyebrow">Inventario · Control de Catálogo</span>
          <h1>Stock</h1>
          <p className="hero-subtitle">
            Añade nuevos productos, ajusta el stock físico disponible o retira
            artículos del catálogo.
          </p>
        </div>

        <div className="hero-stats">
          <div className="stat-card">
            <span className="stat-label">Referencias</span>
            <strong>{products.length}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Stock físico</span>
            <strong>{totalUnitsInStore} ud.</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Agotados</span>
            <strong>{outOfStockCount}</strong>
          </div>
          <button type="button" className="btn btn-secondary" onClick={onGoToStore}>
            <ArrowLeft size={16} />
            Ver tienda
          </button>
        </div>
      </div>

      <form className="add-product-panel" onSubmit={handleSubmitNewProduct}>
        <div className="panel-head">
          <div>
            <h2>Añadir nuevo producto</h2>
            <p>
              Se publicará al instante en la pestaña Tienda y quedará guardado en este
              navegador.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Nombre del producto *</span>
            <input
              type="text"
              placeholder="Ej. Blazer Street Low"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Precio PVP (€ IVA incl.) *</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="89.90"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Stock inicial *</span>
            <input
              type="number"
              step="1"
              min="0"
              value={stockInput}
              onChange={(e) => setStockInput(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Categoría *</span>
            <select
              value={category}
              onChange={(e) => handleCategoryChange(e.target.value as ProductCategory)}
            >
              <option value="Zapatillas">Zapatillas</option>
              <option value="Ropa">Ropa</option>
              <option value="Complementos">Complementos</option>
            </select>
          </label>

          <label className="field">
            <span>Icono representativo</span>
            <select
              value={artwork}
              onChange={(e) => setArtwork(e.target.value as ProductArtworkId)}
            >
              {ARTWORK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>URL de imagen (opcional)</span>
            <input
              type="url"
              placeholder="https://..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
          </label>

          <label className="field field-span-2">
            <span>Descripción breve (opcional)</span>
            <input
              type="text"
              placeholder="Materiales, ajuste o edición..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>

        {formError && <p className="form-error">{formError}</p>}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            <PackageCheck size={16} />
            Añadir producto al catálogo
          </button>
        </div>
      </form>

      <div className="add-product-panel manager-list-panel">
        <div className="store-toolbar manager-toolbar">
          <div className="filter-pills" role="tablist" aria-label="Filtrar catálogo">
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

          <label className="search-box">
            <Search size={16} />
            <input
              type="search"
              placeholder="Filtrar productos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
        </div>

        <div className="catalog-list-head">
          <h3>Productos en tienda ({filteredProducts.length})</h3>
          <span>Ajusta el stock físico o quita referencias del catálogo</span>
        </div>

        {filteredProducts.length === 0 ? (
          <p className="catalog-list-empty">
            No hay productos que coincidan con el filtro actual.
          </p>
        ) : (
          <ul className="catalog-manage-list is-full">
            {filteredProducts.map((product) => {
              const inCart = getCartQty(cart, product.id);
              return (
                <li key={product.id} className="catalog-manage-row">
                  <div className="catalog-manage-thumb">
                    <ProductArtwork
                      artwork={product.artwork}
                      accentColor={product.accentColor}
                      imageUrl={product.imageUrl}
                      name={product.name}
                    />
                  </div>

                  <div className="catalog-manage-info">
                    <strong>{product.name}</strong>
                    <span>
                      {product.category} ·{' '}
                      <span className="num">{formatEur(product.price)}</span>
                      {inCart > 0 ? ` · ${inCart} en carro` : ''}
                    </span>
                  </div>

                  <div className="catalog-manage-actions">
                    <div
                      className="inventory-controls"
                      aria-label={`Stock de ${product.name}`}
                    >
                      <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => onAdjustStock(product.id, -1)}
                        disabled={product.stock <= 0}
                        aria-label={`Restar stock a ${product.name}`}
                        title="Restar 1 al stock"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="inventory-count">{product.stock} ud.</span>
                      <button
                        type="button"
                        className="stepper-btn"
                        onClick={() => onAdjustStock(product.id, 1)}
                        aria-label={`Sumar stock a ${product.name}`}
                        title="Sumar 1 al stock"
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      onClick={() => onDeleteProduct(product.id)}
                      aria-label={`Quitar ${product.name} de la tienda`}
                    >
                      <Trash2 size={14} />
                      Quitar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
