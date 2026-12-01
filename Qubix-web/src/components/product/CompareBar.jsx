import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api/index.js';
import { money } from '../../lib/format.js';
import { useCompare } from '../../context/CompareContext.jsx';
import ProductArt from '../art/ProductArt.jsx';
import '../../styles/compare.css';

function QuickPickerModal({ categorySlug, categoryName, excludeSlugs, onSelect, onClose }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api.catalog
        .products({
          category: categorySlug || undefined,
          q: q.trim() || undefined,
          size: 8,
          page: 0,
        })
        .then((res) => {
          if (live) setResults((res?.content || []).filter((p) => !excludeSlugs.includes(p.slug)));
        })
        .catch(() => {
          if (live) setResults([]);
        })
        .finally(() => {
          if (live) setLoading(false);
        });
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [categorySlug, q, excludeSlugs.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="cmp-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chọn sản phẩm để so sánh">
      <div className="cmp-modal">
        <div className="cmp-modal-head">
          <div>
            <h3>Chọn sản phẩm cùng danh mục{categoryName ? ` (${categoryName})` : ''}</h3>
            <p>Chỉ hiển thị các sản phẩm cùng nhóm để bảng thông số khớp nhau hoàn toàn.</p>
          </div>
          <button type="button" className="cmp-close-x" aria-label="Đóng" onClick={onClose}>×</button>
        </div>
        <div className="cmp-modal-search">
          <input
            type="search"
            autoFocus
            placeholder={`Tìm nhanh trong ${categoryName || 'cửa hàng'}…`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="cmp-modal-list">
          {loading ? (
            <p className="cmp-modal-empty">Đang tải sản phẩm…</p>
          ) : results.length === 0 ? (
            <p className="cmp-modal-empty">Không tìm thấy sản phẩm phù hợp để thêm.</p>
          ) : (
            results.map((p) => (
              <button
                key={p.slug}
                type="button"
                className="cmp-picker-row"
                onClick={() => onSelect(p)}
              >
                <div className="cmp-picker-thumb">
                  <ProductArt categorySlug={p.categorySlug} imageUrl={p.thumbnailUrl} alt="" />
                </div>
                <div className="cmp-picker-info">
                  <strong>{p.name}</strong>
                  <span>{p.brandName} · <b style={{ color: '#d70018' }}>{money(p.minPrice)}</b></span>
                </div>
                <span className="cmp-picker-add">+ Chọn</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function CompareBar() {
  const compare = useCompare();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (!compare) return null;

  const {
    items,
    categorySlug,
    categoryName,
    collapsed,
    setCollapsed,
    removeItem,
    replaceItem,
    toggleCompare,
    clearAll,
    switchPrompt,
    confirmSwitchCategory,
    cancelSwitchCategory,
    pickerState,
    openPicker,
    closePicker,
    maxItems,
  } = compare;

  const onComparePage = pathname === '/so-sanh';
  const slots = Array.from({ length: maxItems }, (_, i) => items[i] || null);

  const handlePicked = (product) => {
    if (pickerState.onPicked) {
      pickerState.onPicked(product);
    } else if (pickerState.replaceSlug) {
      replaceItem(pickerState.replaceSlug, product);
    } else {
      toggleCompare(product);
    }
    closePicker();
  };

  const goCompare = () => {
    const slugs = items.map((i) => i.slug).join(',');
    navigate(`/so-sanh?slugs=${encodeURIComponent(slugs)}`);
  };

  return (
    <>
      {/* Hộp thoại xác nhận khi khách chọn sản phẩm thuộc danh mục khác */}
      {switchPrompt && (
        <div className="cmp-modal-backdrop" role="dialog" aria-modal="true" aria-label="Đổi danh mục so sánh">
          <div className="cmp-modal cmp-confirm-modal">
            <h3>Đổi danh mục so sánh?</h3>
            <p>
              Danh sách đang so sánh <b>{switchPrompt.currentName}</b>, bạn có muốn xóa để chuyển sang so sánh{' '}
              <b>{switchPrompt.nextName}</b> không?
            </p>
            <div className="cmp-confirm-actions">
              <button type="button" className="secondary" onClick={cancelSwitchCategory}>
                Giữ danh sách cũ
              </button>
              <button type="button" className="primary" onClick={confirmSwitchCategory}>
                Xóa &amp; chuyển danh mục
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal chọn nhanh sản phẩm cùng danh mục */}
      {pickerState.open && (
        <QuickPickerModal
          categorySlug={categorySlug}
          categoryName={categoryName}
          excludeSlugs={items.map((i) => i.slug)}
          onSelect={handlePicked}
          onClose={closePicker}
        />
      )}

      {/* Thanh so sánh nổi dưới đáy màn hình (ẩn trên chính trang /so-sanh) */}
      {!onComparePage && items.length > 0 && (
        collapsed ? (
          <button
            type="button"
            className="cmp-collapsed-pill"
            onClick={() => setCollapsed(false)}
          >
            ⇄ So sánh ({items.length}/{maxItems})
          </button>
        ) : (
          <aside className="cmp-bar" aria-label="Thanh so sánh sản phẩm">
            <div className="cmp-bar-inner">
              <div className="cmp-slots">
                {slots.map((item, idx) =>
                  item ? (
                    <div key={item.slug} className="cmp-slot filled">
                      <button
                        type="button"
                        className="cmp-slot-remove"
                        aria-label={`Xóa ${item.name} khỏi so sánh`}
                        onClick={() => removeItem(item.slug)}
                      >
                        ×
                      </button>
                      <div className="cmp-slot-thumb">
                        <ProductArt categorySlug={item.categorySlug} imageUrl={item.thumbnailUrl} alt="" />
                      </div>
                      <div className="cmp-slot-meta">
                        <span className="cmp-slot-name" title={item.name}>{item.name}</span>
                        <b className="cmp-slot-price">{money(item.minPrice)}</b>
                      </div>
                    </div>
                  ) : (
                    <button
                      key={`empty-${idx}`}
                      type="button"
                      className="cmp-slot empty"
                      onClick={() => openPicker(null)}
                    >
                      <span className="cmp-slot-plus">+</span>
                      <span>Thêm sản phẩm</span>
                    </button>
                  )
                )}
              </div>

              <div className="cmp-bar-actions">
                <button
                  type="button"
                  className="cmp-go-btn"
                  disabled={items.length < 2}
                  onClick={goCompare}
                  title={items.length < 2 ? 'Chọn ít nhất 2 sản phẩm để so sánh' : 'So sánh ngay'}
                >
                  So sánh ngay ({items.length})
                </button>
                <div className="cmp-bar-links">
                  <button type="button" onClick={clearAll}>Xóa tất cả</button>
                  <button type="button" onClick={() => setCollapsed(true)}>Thu gọn</button>
                </div>
              </div>
            </div>
          </aside>
        )
      )}
    </>
  );
}
