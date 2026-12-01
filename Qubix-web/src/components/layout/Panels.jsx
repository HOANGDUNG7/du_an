import React, { useEffect, useState } from 'react';
import { api } from '../../api/index.js';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { money } from '../../lib/format.js';
import ProductArt from '../art/ProductArt.jsx';
import Icon from '../ui/Icon.jsx';
import { Loading, Quantity } from '../ui/common.jsx';
import { pickVariant } from '../product/ProductCard.jsx';

function Overlay({ label, drawer = false, children }) {
  const { closePanel } = useUI();
  return (
    <div className="overlay" onClick={closePanel}>
      <section role="dialog" aria-modal="true" aria-label={label} className={`dialog${drawer ? ' drawer' : ''}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" autoFocus className="close" aria-label="Đóng" onClick={closePanel}>
          <Icon name="close" />
        </button>
        {children}
      </section>
    </div>
  );
}

const POPULAR_SEARCH_TAGS = [
  'Laptop văn phòng',
  'Laptop gaming',
  'Laptop đồ họa',
  'Bàn phím cơ',
  'Bàn phím thường',
  'Chuột gaming',
  'Chuột văn phòng',
  'Lót chuột',
  'Túi chống sốc',
  'Balo laptop',
];

function SearchPanel() {
  const { closePanel } = useUI();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResult(null);
      return undefined;
    }
    let live = true;
    setBusy(true);
    const id = setTimeout(() => {
      api.catalog
        .products({ q: term, size: 6, sort: 'bestseller' })
        .then((r) => live && setResult(r))
        .catch(() => live && setResult({ content: [], totalElements: 0 }))
        .finally(() => live && setBusy(false));
    }, 220);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q]);

  const submit = (e) => {
    e.preventDefault();
    if (!q.trim()) return;
    closePanel();
    navigate(`/san-pham?q=${encodeURIComponent(q.trim())}`);
  };

  const chooseTag = (tag) => {
    setQ(tag);
  };

  return (
    <Overlay label="Tìm kiếm sản phẩm">
      <h2>Tìm kiếm sản phẩm</h2>
      <form onSubmit={submit} className="search-form-wrap">
        <input
          className="search-field"
          type="search"
          autoFocus
          placeholder="Ví dụ: laptop gaming, bàn phím cơ, chuột…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Từ khóa tìm kiếm"
        />
        {q && (
          <button type="button" className="search-clear-btn" aria-label="Xóa từ khóa" onClick={() => setQ('')}>
            ×
          </button>
        )}
      </form>

      {!q.trim() && (
        <div className="search-popular">
          <p className="search-popular-title">Tìm kiếm phổ biến</p>
          <div className="search-popular-tags">
            {POPULAR_SEARCH_TAGS.map((tag) => (
              <button key={tag} type="button" className="search-tag" onClick={() => chooseTag(tag)}>
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      {busy && <Loading label="Đang tìm…" />}
      {result && !busy && (
        <>
          <div className="search-results">
            {result.content.map((p) => (
              <Link key={p.slug} to={`/san-pham/${p.slug}`} onClick={closePanel}>
                <div className="thumb">
                  <ProductArt categorySlug={p.categorySlug} imageUrl={p.thumbnailUrl} color={pickVariant(p)?.colorHex} alt="" />
                </div>
                <span>
                  {p.name}
                  <small>{money(p.minPrice)}</small>
                </span>
              </Link>
            ))}
          </div>
          {result.content.length === 0 && <p>Không tìm thấy sản phẩm phù hợp. Thử từ khóa ngắn hơn, ví dụ “laptop” hoặc “chuột”.</p>}
          {result.totalElements > result.content.length && (
            <Link className="primary" to={`/san-pham?q=${encodeURIComponent(q.trim())}`} onClick={closePanel}>
              Xem tất cả {result.totalElements} kết quả
            </Link>
          )}
        </>
      )}
    </Overlay>
  );
}

function CartDrawer() {
  const { closePanel } = useUI();
  const { lines, loading, count, subtotal, setQuantity, remove } = useCart();
  return (
    <Overlay label="Giỏ hàng" drawer>
      <h2>Giỏ hàng ({count})</h2>
      {loading && <Loading />}
      {!loading && !lines.length && (
        <>
          <p>Giỏ hàng của bạn đang trống.</p>
          <Link className="primary" to="/san-pham" onClick={closePanel}>
            Khám phá sản phẩm
          </Link>
        </>
      )}
      {lines.map((l) => (
        <div className={`cart-row${l.available ? '' : ' unavailable'}`} key={l.variantId}>
          <div className="thumb">
            <ProductArt categorySlug={l.categorySlug} imageUrl={l.imageUrl} color={l.colorHex} alt="" />
          </div>
          <div>
            <Link to={`/san-pham/${l.productSlug || ''}`} onClick={closePanel}>
              <strong>{l.productName}</strong>
            </Link>
            <p>
              {l.variantName} · {money(l.unitPrice)}
            </p>
            {!l.available && <p className="error">Hiện không còn hàng</p>}
            <div className="row-actions">
              {l.available && <Quantity compact value={l.quantity} max={l.stock} label={l.productName} onChange={(n) => setQuantity(l.variantId, n)} />}
              <button type="button" className="link-button" onClick={() => remove(l.variantId)}>
                Xóa
              </button>
            </div>
          </div>
        </div>
      ))}
      {lines.length > 0 && (
        <div className="drawer-foot">
          <div className="total-line">
            <span>Tạm tính</span>
            <strong>{money(subtotal)}</strong>
          </div>
          <p className="hint">Phí vận chuyển được tính ở bước thanh toán.</p>
          <Link className="primary block" to="/gio-hang" onClick={closePanel}>
            Xem giỏ hàng và thanh toán
          </Link>
        </div>
      )}
    </Overlay>
  );
}

export default function Panels() {
  const { panel } = useUI();
  if (panel === 'search') return <SearchPanel />;
  if (panel === 'cart') return <CartDrawer />;
  return null;
}
