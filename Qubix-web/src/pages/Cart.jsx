import React from 'react';
import '../styles/flow.css';
import { Link, useNavigate } from 'react-router-dom';
import { money } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import ProductArt from '../components/art/ProductArt.jsx';
import Icon from '../components/ui/Icon.jsx';
import { EmptyState, Loading, Quantity } from '../components/ui/common.jsx';

export const shippingFor = (subtotal, config) => (subtotal <= 0 ? 0 : subtotal >= config.freeShippingThreshold ? 0 : config.shippingFee);

export default function CartPage() {
  const { lines, loading, selectedIds, selectedLines, selectedSubtotal, setSelected, setQuantity, remove } = useCart();
  const { user } = useAuth();
  const { config } = useCatalog();
  const navigate = useNavigate();

  const buyable = lines.filter((l) => l.available);
  const allSelected = buyable.length > 0 && selectedIds.length === buyable.length;
  const totalQty = selectedLines.reduce((sum, l) => sum + (l.quantity || 0), 0);
  const listSubtotal = selectedLines.reduce(
    (sum, l) => sum + ((l.listPrice && l.listPrice > l.unitPrice ? l.listPrice : l.unitPrice) * l.quantity),
    0
  );
  const savings = Math.max(0, listSubtotal - selectedSubtotal);
  const shipping = shippingFor(selectedSubtotal, config);
  const total = selectedSubtotal + shipping;
  const freeShippingThreshold = Number(config?.freeShippingThreshold) || 0;
  const remain = Math.max(0, freeShippingThreshold - selectedSubtotal);
  const shippingProgress = freeShippingThreshold > 0
    ? Math.min(100, Math.round((selectedSubtotal / freeShippingThreshold) * 100))
    : 100;

  const toggle = (id) => setSelected(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);
  const checkout = () => navigate(user ? '/thanh-toan' : `/dang-nhap?redirect=${encodeURIComponent('/thanh-toan')}`);

  if (loading && !lines.length) return <Loading />;

  return (
    <main className="ck-page">
      <div className="ck-container">
        {/* Top bar */}
        <div className="ck-topbar">
          <div className="ck-topbar-nav">
            <Link to="/san-pham" className="ck-topbar-back">
              <Icon name="chevronLeft" size={16} />
              Tiếp tục mua sắm
            </Link>
            <span>/</span>
            <span>Giỏ hàng của bạn</span>
          </div>
          {freeShippingThreshold > 0 && (
            <div className="ck-free-ship-pill">
              <b>Miễn phí vận chuyển</b> với đơn hàng từ {money(freeShippingThreshold)}
            </div>
          )}
        </div>

        {!lines.length ? (
          <div className="ck-card">
            <EmptyState
              title="Giỏ hàng của bạn đang trống"
              action={
                <div className="btn-row center">
                  <Link className="primary" to="/san-pham">Tiếp tục mua sắm</Link>
                </div>
              }
            >
              Hãy chọn thêm sản phẩm yêu thích để bắt đầu mua sắm.
            </EmptyState>
          </div>
        ) : (
          <div className="ck-grid">
            {/* Left column: Select All + Product Cards */}
            <section className="ck-col-main" aria-label="Sản phẩm trong giỏ">
              <div className="ck-card ck-select-bar">
                <label className="ck-checkbox-label">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={() => setSelected(allSelected ? [] : buyable.map((l) => l.variantId))}
                  />
                  <span>Tất cả ({buyable.length})</span>
                </label>
                <button
                  type="button"
                  className="ck-buy-pill"
                  disabled={!selectedLines.length}
                  onClick={checkout}
                >
                  Mua ngay
                </button>
              </div>

              {lines.map((l) => (
                <article className={`ck-card ck-cart-item${l.available ? '' : ' unavailable'}`} key={l.variantId}>
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${l.productName}`}
                    disabled={!l.available}
                    checked={selectedIds.includes(l.variantId)}
                    onChange={() => toggle(l.variantId)}
                  />
                  <div className="ck-item-thumb">
                    <ProductArt categorySlug={l.categorySlug} imageUrl={l.imageUrl} color={l.colorHex} alt="" />
                  </div>
                  <div className="ck-item-info">
                    <Link to={`/san-pham/${l.productSlug || ''}`}>
                      {l.productName}
                    </Link>
                    <p className="ck-item-meta">
                      {l.variantName}
                      {l.colorName && l.colorName !== l.variantName ? ` · ${l.colorName}` : ''}
                      {l.sku ? ` · ${l.sku}` : ''}
                    </p>
                    {!l.available && <p className="error" style={{ marginTop: 4 }}>Phiên bản này đã hết hàng hoặc ngừng bán. Hãy xóa khỏi giỏ.</p>}
                    {l.available && l.stock <= 5 && <p className="warn-text" style={{ marginTop: 4 }}>Chỉ còn {l.stock} sản phẩm.</p>}
                  </div>
                  <div className="ck-item-right">
                    <div className="ck-price-stack">
                      <b className="ck-price-red">{l.available ? money(l.unitPrice * l.quantity) : '—'}</b>
                      {l.listPrice && l.listPrice > l.unitPrice && l.available ? (
                        <del className="ck-price-del">{money(l.listPrice * l.quantity)}</del>
                      ) : null}
                    </div>
                    <div className="ck-item-controls">
                      {l.available && (
                        <Quantity
                          value={l.quantity}
                          max={l.stock}
                          label={l.productName}
                          onChange={(n) => setQuantity(l.variantId, n)}
                        />
                      )}
                      <button
                        type="button"
                        className="ck-trash-btn"
                        aria-label={`Xóa ${l.productName}`}
                        title="Xóa sản phẩm"
                        onClick={() => remove(l.variantId)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            {/* Right column: Sticky Order Summary */}
            <aside className="ck-col-side" aria-label="Thông tin đơn hàng">
              <div className="ck-card">
                <h2 className="ck-card-title">Thông tin đơn hàng</h2>
                <div className="ck-sum-row">
                  <span>Số lượng sản phẩm</span>
                  <b>{totalQty}</b>
                </div>
                <div className="ck-sum-row">
                  <span>Tổng tiền hàng</span>
                  <b>{money(listSubtotal)}</b>
                </div>
                <div className="ck-sum-row">
                  <span>Phí vận chuyển</span>
                  <b>{selectedLines.length ? (shipping === 0 ? 'Miễn phí' : money(shipping)) : '—'}</b>
                </div>
                {savings > 0 && (
                  <div className="ck-sum-row ck-sum-save">
                    <span>Giảm giá trực tiếp</span>
                    <b>- {money(savings)}</b>
                  </div>
                )}

                <div className="ck-sum-divider" />

                <div className="ck-sum-total">
                  <div className="ck-sum-total-label">
                    <strong>TỔNG TIỀN</strong>
                    <small>(Đã bao gồm VAT)</small>
                  </div>
                  <span className="ck-sum-total-val">{money(total)}</span>
                </div>

                {savings > 0 && (
                  <div className="ck-sum-row ck-sum-save" style={{ paddingTop: 2 }}>
                    <span>Bạn đã tiết kiệm được</span>
                    <b>- {money(savings)}</b>
                  </div>
                )}

                {selectedLines.length > 0 && (
                  <div className={`free-shipping-indicator${remain <= 0 ? ' qualified' : ''}`} style={{ marginTop: 10 }}>
                    <div className="free-shipping-text">
                      {remain > 0 ? (
                        <>Mua thêm <b>{money(remain)}</b> để được miễn phí vận chuyển</>
                      ) : (
                        <>Đơn hàng đủ điều kiện <b>Miễn phí vận chuyển</b></>
                      )}
                    </div>
                    <div className="shipping-progress-track" role="progressbar" aria-valuenow={shippingProgress} aria-valuemin="0" aria-valuemax="100">
                      <div className="shipping-progress-fill" style={{ width: `${shippingProgress}%` }} />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="ck-cta-red"
                  disabled={!selectedLines.length}
                  onClick={checkout}
                >
                  <span>{user ? `MUA NGAY (${totalQty})` : `ĐĂNG NHẬP ĐỂ MUA (${totalQty})`}</span>
                  <small>Giao nhanh toàn quốc hoặc nhận tại cửa hàng</small>
                </button>
              </div>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}
