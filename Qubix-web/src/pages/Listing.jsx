import React, { useState } from 'react';
import '../styles/shop.css';
import '../styles/compare.css';
import { api } from '../api/index.js';
import { Link, useSearchParams } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { ListingCard } from '../components/product/ProductCard.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Breadcrumbs, EmptyState, ErrorState, Loading, Pagination } from '../components/ui/common.jsx';

const SORTS = [
  { key: 'relevance', label: 'Nổi bật' },
  { key: 'bestseller', label: 'Bán chạy' },
  { key: 'newest', label: 'Mới nhất' },
  { key: 'price_asc', label: 'Giá ↑' },
  { key: 'price_desc', label: 'Giá ↓' },
];

const PRICE_PRESETS = [
  { key: 'all', label: 'Tất cả mức giá', min: '', max: '' },
  { key: 'u1m', label: 'Dưới 1 triệu', min: '', max: '1000000' },
  { key: '1m-5m', label: '1 - 5 triệu', min: '1000000', max: '5000000' },
  { key: '5m-15m', label: '5 - 15 triệu', min: '5000000', max: '15000000' },
  { key: '15m-25m', label: '15 - 25 triệu', min: '15000000', max: '25000000' },
  { key: 'o25m', label: 'Trên 25 triệu', min: '25000000', max: '' },
];

const PAGE_SIZE = 12;

function ProductGroupListing({ group, loading, error, reload }) {
  if (loading) return <main className="listing-page"><Loading /></main>;
  if (error) return <main className="listing-page"><ErrorState error={error} onRetry={reload} /></main>;
  if (!group) {
    return (
      <main className="listing-page">
        <EmptyState title="Không tìm thấy nhóm sản phẩm" action={<Link className="primary" to="/">Về trang chủ</Link>} />
      </main>
    );
  }

  const products = group.products || [];
  return (
    <main className="listing-page">
      <Breadcrumbs items={[{ label: 'Trang chủ', to: '/' }, { label: group.title }]} />
      <section className="group-listing-content">
        <div className="listing-toolbar">
          <h1 className="group-listing-title">{group.title}</h1>
          <span>{products.length} sản phẩm trong nhóm</span>
        </div>
        {products.length ? (
          <div className="listing-products">
            {products.map((product) => <ListingCard key={product.slug} product={product} />)}
          </div>
        ) : (
          <EmptyState title="Nhóm này chưa có sản phẩm" />
        )}
      </section>
    </main>
  );
}

// category = null: trang "Tất cả sản phẩm" hoặc kết quả tìm kiếm (?q=).
export default function Listing({ category = null }) {
  const { categories } = useCatalog();
  const [sp, setSp] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = sp.get('q') || '';
  const sort = sp.get('sort') || 'relevance';
  const selectedBrands = sp.getAll('brand');
  const selectedSpecs = sp.getAll('spec');
  const min = sp.get('min') || '';
  const max = sp.get('max') || '';
  const inStock = sp.get('inStock') === 'true';
  const groupId = sp.get('group');
  const page = Math.max(1, Number(sp.get('page')) || 1);

  const activeFilterCount = selectedBrands.length + selectedSpecs.length + (min || max ? 1 : 0) + (inStock ? 1 : 0);

  const params = {
    q,
    category: category?.slug,
    brand: selectedBrands,
    minPrice: min,
    maxPrice: max,
    inStock: inStock || undefined,
    spec: selectedSpecs,
    sort,
    page: page - 1,
    size: PAGE_SIZE,
  };
  const productsQuery = useAsync(
    () => (groupId ? Promise.resolve(null) : api.catalog.products(params)),
    [JSON.stringify(params), groupId],
    { keepPrevious: true }
  );
  const productGroupsQuery = useAsync(
    () => (groupId ? api.home.productGroups() : Promise.resolve([])),
    [groupId]
  );
  const brandList = useAsync(
    () => (groupId ? Promise.resolve([]) : api.catalog.brands({ category: category?.slug }).catch(() => [])),
    [category?.slug, groupId]
  );
  const facetsQuery = useAsync(
    () => (groupId || !category?.slug || !api.catalog?.facets ? Promise.resolve([]) : api.catalog.facets(category.slug).catch(() => [])),
    [category?.slug, groupId]
  );
  const group = (productGroupsQuery.data || []).find((item) => String(item.id) === groupId) || null;

  if (groupId) {
    return (
      <ProductGroupListing
        group={group}
        loading={productGroupsQuery.loading}
        error={productGroupsQuery.error}
        reload={productGroupsQuery.reload}
      />
    );
  }

  const { data, loading, error, reload } = productsQuery;

  const update = (fn) =>
    setSp((prev) => {
      fn(prev);
      prev.delete('page');
      return prev;
    });

  const applyPricePreset = (presetKey) => {
    const preset = PRICE_PRESETS.find((r) => r.key === presetKey) || PRICE_PRESETS[0];
    update((p) => {
      p.delete('min');
      p.delete('max');
      if (preset.min) p.set('min', preset.min);
      if (preset.max) p.set('max', preset.max);
    });
  };

  const currentPriceKey =
    PRICE_PRESETS.find((r) => r.min === min && r.max === max)?.key || 'all';

  const clearAll = () => setSp(() => new URLSearchParams(q ? { q } : {}));

  const crumbs = [{ label: 'Trang chủ', to: '/' }, { label: 'Tất cả sản phẩm', to: category || q ? '/san-pham' : undefined }];
  if (category?.parent) crumbs.push({ label: category.parent.name, to: `/danh-muc/${category.parent.slug}` });
  if (category) crumbs.push({ label: category.name });
  if (q) crumbs.push({ label: `Kết quả cho “${q}”` });

  const items = data?.content || [];
  const availableBrands = brandList.data || [];
  const availableFacets = facetsQuery.data || [];

  const selectedSpecValue = (facetName) => {
    const prefix = `${facetName}:`;
    const found = selectedSpecs.find((s) => s.startsWith(prefix));
    return found ? found.slice(prefix.length) : '';
  };

  const setSpecFilter = (facetName, value) => {
    const prefix = `${facetName}:`;
    update((p) => {
      const rest = p.getAll('spec').filter((s) => !s.startsWith(prefix));
      p.delete('spec');
      rest.forEach((s) => p.append('spec', s));
      if (value) p.append('spec', `${facetName}:${value}`);
    });
  };

  const removeSpecChip = (raw) => {
    update((p) => {
      const rest = p.getAll('spec').filter((s) => s !== raw);
      p.delete('spec');
      rest.forEach((s) => p.append('spec', s));
    });
  };

  const activeChips = [];
  selectedBrands.forEach((slug) => {
    const bName = availableBrands.find((b) => b.slug === slug)?.name || slug;
    activeChips.push({
      key: `brand:${slug}`,
      label: `Hãng: ${bName}`,
      onRemove: () => update((p) => {
        const rest = p.getAll('brand').filter((x) => x !== slug);
        p.delete('brand');
        rest.forEach((x) => p.append('brand', x));
      }),
    });
  });
  if (min || max) {
    const presetLabel = PRICE_PRESETS.find((r) => r.min === min && r.max === max)?.label || 'Khoảng giá';
    activeChips.push({
      key: 'price',
      label: presetLabel,
      onRemove: () => update((p) => { p.delete('min'); p.delete('max'); }),
    });
  }
  if (inStock) {
    activeChips.push({
      key: 'inStock',
      label: 'Còn hàng',
      onRemove: () => update((p) => p.delete('inStock')),
    });
  }
  selectedSpecs.forEach((raw) => {
    const [k, ...vParts] = raw.split(':');
    activeChips.push({
      key: `spec:${raw}`,
      label: `${k}: ${vParts.join(':')}`,
      onRemove: () => removeSpecChip(raw),
    });
  });

  return (
    <div className="listing-page">
      <Breadcrumbs items={crumbs} />
      <div className="listing-layout">
        <aside className={`filter-sidebar${filtersOpen ? ' open' : ''}`} aria-label="Danh mục sản phẩm">
          <h3>
            <Link to="/san-pham">Tất cả sản phẩm &gt;</Link>
          </h3>
          {categories.map((c) => (
            <details key={c.slug} open={category?.slug === c.slug || category?.parent?.slug === c.slug || !category}>
              <summary>{c.name}</summary>
              <Link className={`tree-link strong${category?.slug === c.slug ? ' active' : ''}`} to={`/danh-muc/${c.slug}`}>
                Tất cả {c.name}
              </Link>
              {(c.children || []).map((ch) => (
                <Link key={ch.slug} className={`tree-link${category?.slug === ch.slug ? ' active' : ''}`} to={`/danh-muc/${ch.slug}`}>
                  {ch.name}
                </Link>
              ))}
            </details>
          ))}
          {filtersOpen && (
            <button type="button" className="filter-close-btn" onClick={() => setFiltersOpen(false)}>
              Đóng danh mục
            </button>
          )}
        </aside>

        <section className="listing-content">
          {/* Compact Single-Row Filter & Sort Bar */}
          <div className="pro-filter-bar">
            <button type="button" className="filter-toggle" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen}>
              <Icon name="filter" size={14} /> Bộ lọc
            </button>

            <div className="sort-tabs" role="tablist" aria-label="Sắp xếp sản phẩm">
              {SORTS.map((s) => (
                <button
                  type="button"
                  key={s.key}
                  role="tab"
                  aria-selected={sort === s.key}
                  className={`pro-sort-btn${sort === s.key ? ' active' : ''}`}
                  onClick={() => update((p) => p.set('sort', s.key))}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <label className="sort-select-wrap">
              <span className="sr-only">Sắp xếp</span>
              <select value={sort} onChange={(e) => update((p) => p.set('sort', e.target.value))}>
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="pro-criteria-controls">
              {availableBrands.length > 0 && (
                <select
                  aria-label="Lọc theo thương hiệu"
                  className={`pro-select${selectedBrands.length ? ' active' : ''}`}
                  value={selectedBrands[0] || ''}
                  onChange={(e) =>
                    update((p) => {
                      p.delete('brand');
                      if (e.target.value) p.set('brand', e.target.value);
                    })
                  }
                >
                  <option value="">Tất cả hãng</option>
                  {availableBrands.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Lọc theo mức giá"
                className={`pro-select${currentPriceKey !== 'all' ? ' active' : ''}`}
                value={currentPriceKey}
                onChange={(e) => applyPricePreset(e.target.value)}
              >
                {PRICE_PRESETS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>

              {activeFilterCount > 0 && (
                <button type="button" className="pro-clear-btn" onClick={clearAll}>
                  × Bỏ lọc
                </button>
              )}

              <span className="pro-result-badge">
                <b>{data ? data.totalElements : '…'}</b> sản phẩm
              </span>
            </div>
          </div>

          {category?.slug && availableFacets.length > 0 && (
            <div className="facet-bar" aria-label="Bộ lọc thông số kỹ thuật">
              <span className="facet-bar-label">Lọc nhanh:</span>
              {availableFacets.map((facet) => {
                const current = selectedSpecValue(facet.name);
                return (
                  <select
                    key={facet.name}
                    aria-label={`Lọc theo ${facet.name}`}
                    className={`facet-select${current ? ' active' : ''}`}
                    value={current}
                    onChange={(e) => setSpecFilter(facet.name, e.target.value)}
                  >
                    <option value="">{facet.name}</option>
                    {facet.values.map((val) => (
                      <option key={val} value={val}>
                        {val}
                      </option>
                    ))}
                  </select>
                );
              })}
            </div>
          )}

          {activeChips.length > 0 && (
            <div className="active-chips-bar" aria-label="Tiêu chí lọc đang áp dụng">
              {activeChips.map((chip) => (
                <span key={chip.key} className="active-chip">
                  {chip.label}
                  <button type="button" aria-label={`Bỏ lọc ${chip.label}`} onClick={chip.onRemove}>
                    ×
                  </button>
                </span>
              ))}
              <button type="button" className="active-chips-clear" onClick={clearAll}>
                Bỏ chọn tất cả
              </button>
            </div>
          )}

          {error && <ErrorState error={error} onRetry={reload} />}
          {loading && !data && <Loading />}
          {data && (
            <div className={`listing-products${loading ? ' dim' : ''}`}>
              {items.map((p) => (
                <ListingCard key={p.slug} product={p} />
              ))}
            </div>
          )}
          {data && !items.length && (
            <EmptyState
              title="Chưa có sản phẩm phù hợp"
              action={
                activeFilterCount > 0 || q ? (
                  <button type="button" className="primary" onClick={() => setSp(() => new URLSearchParams())}>
                    Xóa bộ lọc và tìm kiếm
                  </button>
                ) : null
              }
            >
              Thử bỏ bớt tiêu chí lọc hoặc đổi từ khóa tìm kiếm.
            </EmptyState>
          )}
          {data && (
            <Pagination
              page={page}
              totalPages={data.totalPages}
              onChange={(n) => {
                setSp((p) => {
                  p.set('page', String(n));
                  return p;
                });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}
        </section>
      </div>
    </div>
  );
}
