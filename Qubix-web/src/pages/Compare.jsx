import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { money } from '../lib/format.js';
import { useAsync } from '../lib/useAsync.js';
import { useCart } from '../context/CartContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import ProductArt from '../components/art/ProductArt.jsx';
import { Breadcrumbs, EmptyState, ErrorState, Loading } from '../components/ui/common.jsx';
import '../styles/compare.css';

function normalizeCompareValue(v) {
  return String(v || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function buildComparisonRows(products) {
  const rows = [];

  // 1. Các dòng thông tin chung
  rows.push({
    key: '__brand',
    label: 'Thương hiệu',
    values: products.map((p) => p.brandName || p.brand?.name || '—'),
  });
  rows.push({
    key: '__stock',
    label: 'Tình trạng kho',
    values: products.map((p) => (p.inStock ? 'Còn hàng' : 'Tạm hết hàng')),
  });

  // 2. Tập hợp (union) toàn bộ thuộc tính biến thể (Màu sắc, Cấu hình, RAM/SSD...)
  const attrOrder = [];
  const attrMap = new Map();
  for (const p of products) {
    for (const attr of p.attributes || []) {
      const label = (attr.name || '').trim();
      if (!label) continue;
      const key = `attr:${label.toLowerCase()}`;
      if (!attrMap.has(key)) {
        attrMap.set(key, label);
        attrOrder.push(key);
      }
    }
  }
  for (const key of attrOrder) {
    const label = attrMap.get(key);
    rows.push({
      key,
      label: `Tùy chọn ${label}`,
      values: products.map((p) => {
        const found = (p.attributes || []).find((a) => (a.name || '').trim().toLowerCase() === label.toLowerCase());
        const vals = (found?.values || []).filter((v) => v.active !== false).map((v) => v.value);
        return vals.length ? vals.join(', ') : '—';
      }),
    });
  }

  // 3. Tập hợp (union) toàn bộ thông số kỹ thuật động (product_specs)
  const specOrder = [];
  const specMap = new Map();
  for (const p of products) {
    for (const sp of p.specs || []) {
      const label = (sp.name || '').trim();
      if (!label) continue;
      const key = `spec:${label.toLowerCase()}`;
      if (!specMap.has(key)) {
        specMap.set(key, label);
        specOrder.push(key);
      }
    }
  }
  for (const key of specOrder) {
    const label = specMap.get(key);
    rows.push({
      key,
      label,
      values: products.map((p) => {
        const found = (p.specs || []).find((s) => (s.name || '').trim().toLowerCase() === label.toLowerCase());
        return found?.value?.trim() || '—';
      }),
    });
  }

  return rows.map((row) => {
    const normalized = row.values.map(normalizeCompareValue);
    const isDiff = new Set(normalized).size > 1;
    return { ...row, isDiff };
  });
}

export default function ComparePage() {
  const [sp, setSp] = useSearchParams();
  const { add } = useCart();
  const compare = useCompare();
  const [onlyDiff, setOnlyDiff] = useState(false);

  const urlSlugs = useMemo(() => {
    const raw = sp.get('slugs') || '';
    return raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);
  }, [sp]);

  // Nếu mở /so-sanh không kèm query string nhưng đang có sản phẩm trong thanh so sánh -> đồng bộ lên URL
  useEffect(() => {
    if (urlSlugs.length === 0 && compare?.items?.length > 0) {
      setSp({ slugs: compare.items.map((i) => i.slug).join(',') }, { replace: true });
    }
  }, [urlSlugs.length, compare?.items, setSp]);

  const { data, loading, error, reload } = useAsync(
    () => (urlSlugs.length ? api.catalog.compare(urlSlugs) : Promise.resolve([])),
    [urlSlugs.join(',')]
  );

  const products = data || [];

  useEffect(() => {
    if (products.length > 0) {
      compare?.syncFromDetails(products);
    }
  }, [products]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateSlugs = (nextSlugs) => {
    if (!nextSlugs.length) {
      compare?.clearAll();
      setSp({}, { replace: true });
    } else {
      setSp({ slugs: nextSlugs.slice(0, 3).join(',') }, { replace: true });
    }
  };

  const handleRemoveColumn = (slug) => {
    compare?.removeItem(slug);
    updateSlugs(urlSlugs.filter((s) => s !== slug));
  };

  const handleOpenAddOrReplace = (replaceSlug = null) => {
    compare?.openPicker(replaceSlug, (picked) => {
      const next = replaceSlug
        ? urlSlugs.map((s) => (s === replaceSlug ? picked.slug : s))
        : [...urlSlugs.filter((s) => s !== picked.slug), picked.slug];
      updateSlugs(next);
    });
  };

  const handleQuickAddCart = async (product) => {
    const active = (product.variants || []).filter((v) => v.status === 'ACTIVE');
    const chosen = active.find((v) => v.stock > 0) || active[0];
    if (!chosen) return;
    await add(chosen.id, 1, product.name);
  };

  const rows = useMemo(() => buildComparisonRows(products), [products]);
  const diffCount = useMemo(() => rows.filter((r) => r.isDiff).length, [rows]);
  const visibleRows = onlyDiff ? rows.filter((r) => r.isDiff) : rows;

  return (
    <main className="cmp-page">
      <div className="cmp-container">
        <Breadcrumbs items={[{ label: 'Trang chủ', to: '/' }, { label: 'So sánh sản phẩm' }]} />

        <div className="cmp-page-head">
          <div>
            <h1>So sánh sản phẩm{compare?.categoryName ? ` · ${compare.categoryName}` : ''}</h1>
            <p>Đặt tối đa 3 sản phẩm cùng danh mục cạnh nhau để đối chiếu nhanh thông số kỹ thuật và giá bán.</p>
          </div>
          {products.length >= 2 && (
            <label className="cmp-diff-toggle">
              <input
                type="checkbox"
                checked={onlyDiff}
                onChange={(e) => setOnlyDiff(e.target.checked)}
              />
              <span>Chỉ hiện điểm khác biệt ({diffCount}/{rows.length})</span>
            </label>
          )}
        </div>

        {loading && !data ? (
          <Loading label="Đang tải bảng so sánh thông số…" />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : products.length === 0 ? (
          <div className="cmp-empty-card">
            <EmptyState
              title="Chưa có sản phẩm nào để so sánh"
              action={<Link className="primary" to="/san-pham">Khám phá sản phẩm</Link>}
            >
              Nhấn nút <b>+ So sánh</b> trên bất kỳ sản phẩm nào (Laptop, Bàn phím, Chuột, Balo…) để đối chiếu chi tiết thông số kỹ thuật.
            </EmptyState>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr className="cmp-sticky-row">
                  <th className="cmp-label-col">
                    <span className="cmp-label-title">Thông số kỹ thuật</span>
                    <small>{visibleRows.length} tiêu chí hiển thị</small>
                  </th>
                  {products.map((p) => (
                    <th key={p.slug} className="cmp-product-col">
                      <button
                        type="button"
                        className="cmp-col-remove"
                        aria-label={`Bỏ ${p.name}`}
                        onClick={() => handleRemoveColumn(p.slug)}
                      >
                        ×
                      </button>
                      <Link to={`/san-pham/${p.slug}`} className="cmp-col-photo">
                        <ProductArt categorySlug={p.categorySlug} imageUrl={p.thumbnailUrl} alt={p.name} />
                      </Link>
                      <Link to={`/san-pham/${p.slug}`} className="cmp-col-name">
                        {p.name}
                      </Link>
                      <div className="cmp-col-price">
                        <b>{money(p.minPrice)}</b>
                        {p.minListPrice && p.minListPrice > p.minPrice ? <del>{money(p.minListPrice)}</del> : null}
                      </div>
                      <div className="cmp-col-rating">
                        ★ {p.reviewCount > 0 ? `${Number(p.ratingAvg).toFixed(1)} (${p.reviewCount} đánh giá)` : 'Chưa có đánh giá'}
                      </div>
                      <div className="cmp-col-actions">
                        <button
                          type="button"
                          className="primary cmp-col-cart"
                          disabled={!p.inStock}
                          onClick={() => handleQuickAddCart(p)}
                        >
                          {p.inStock ? 'Thêm vào giỏ' : 'Hết hàng'}
                        </button>
                        <button
                          type="button"
                          className="secondary cmp-col-swap"
                          onClick={() => handleOpenAddOrReplace(p.slug)}
                        >
                          Đổi máy
                        </button>
                      </div>
                    </th>
                  ))}
                  {products.length < 3 && (
                    <th className="cmp-product-col cmp-add-col">
                      <button
                        type="button"
                        className="cmp-add-col-btn"
                        onClick={() => handleOpenAddOrReplace(null)}
                      >
                        <span>+</span>
                        <b>Thêm sản phẩm</b>
                        <small>Cùng danh mục</small>
                      </button>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={products.length + (products.length < 3 ? 2 : 1)} style={{ textAlign: 'center', padding: '28px', color: '#64748b' }}>
                      Tất cả thông số của các sản phẩm đang chọn đều giống hệt nhau.
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row) => (
                    <tr key={row.key} className={row.isDiff && products.length >= 2 ? 'cmp-row-diff' : ''}>
                      <th scope="row" className="cmp-spec-name">
                        {row.label}
                        {row.isDiff && products.length >= 2 && <span className="cmp-diff-dot" title="Điểm khác biệt" />}
                      </th>
                      {row.values.map((val, idx) => (
                        <td key={`${row.key}-${idx}`} className="cmp-spec-val">
                          {val}
                        </td>
                      ))}
                      {products.length < 3 && <td className="cmp-spec-val muted">—</td>}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
