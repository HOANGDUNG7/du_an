import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { money } from '../../lib/format.js';
import { useCart } from '../../context/CartContext.jsx';
import ProductArt from '../art/ProductArt.jsx';

export const pickVariant = (product) => {
  if (!product || !Array.isArray(product.variants) || product.variants.length === 0) return null;
  return product.variants.find((v) => v && v.stock > 0) || product.variants[0] || null;
};

// Thẻ trên trang chủ: tên góc trên, ảnh góc dưới phải, giá góc dưới trái (giữ bố cục bản tham chiếu).
export function ProductCard({ product, wide = false }) {
  if (!product) return null;
  const rep = pickVariant(product);
  const saving = product.minListPrice && product.minListPrice > product.minPrice
    ? product.minListPrice - product.minPrice
    : 0;
  const pct = saving > 0 ? Math.round((saving / product.minListPrice) * 100) : 0;
  return (
    <Link to={`/san-pham/${product.slug}`} className={`product${wide ? ' wide' : ''}`}>
      {pct > 0 && <span className="discount-badge">-{pct}%</span>}
      <span className="product-name">{product.name}</span>
      {saving > 0 && <span className="saving">Tiết kiệm {money(saving)}</span>}
      {!product.inStock && <span className="saving soldout">Tạm hết hàng</span>}
      <ProductArt className="crop" categorySlug={product.categorySlug} imageUrl={product.thumbnailUrl} color={rep?.colorHex} alt={product.name} />
      <span className="price">
        <small>Từ</small>
        {money(product.minPrice)}
        {product.minListPrice ? <del>{money(product.minListPrice)}</del> : null}
      </span>
      <span className="product-hover-action" aria-hidden="true">
        Tìm hiểu thêm →
      </span>
    </Link>
  );
}

// Thẻ trong trang danh sách: có chấm màu để đổi màu minh họa và cập nhật giá tương ứng ngay trên thẻ.
export function ListingCard({ product }) {
  if (!product) return null;
  const navigate = useNavigate();
  const { add, setSelected } = useCart();
  const rep = pickVariant(product);
  const [active, setActive] = useState(() => rep?.id || null);
  const [adding, setAdding] = useState(false);
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const variant = variants.find((v) => v.id === active) || rep || variants[0] || null;

  const vPrice = variant ? (variant.salePrice ?? variant.price ?? product.minPrice) : (product.minPrice || 0);
  const vListPrice = variant
    ? (variant.salePrice && variant.salePrice < variant.price ? variant.price : null)
    : (product.minListPrice && product.minListPrice > vPrice ? product.minListPrice : null);
  const vSaving = vListPrice && vListPrice > vPrice ? vListPrice - vPrice : 0;
  const vPct = vSaving > 0 ? Math.round((vSaving / vListPrice) * 100) : 0;
  const isSoldOut = !product.inStock || (variant ? variant.stock <= 0 : false);
  const low = !isSoldOut && variant && variant.stock > 0 && variant.stock <= 5;

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSoldOut || adding || !variant) return;
    setAdding(true);
    try {
      if (await add(variant.id, 1, product.name)) {
        setSelected?.([variant.id]);
        navigate('/thanh-toan');
      }
    } finally {
      setAdding(false);
    }
  };

  const swatchMap = new Map();
  for (const v of variants) {
    if (!v?.colorHex) continue;
    const existing = swatchMap.get(v.colorHex);
    if (!existing || (existing.stock <= 0 && v.stock > 0)) {
      swatchMap.set(v.colorHex, v);
    }
  }
  const swatchVariants = variants.length > 1 || variants[0]?.colorHex ? [...swatchMap.values()] : [];

  return (
    <article className="listing-card">
      <Link to={`/san-pham/${product.slug}`} className="listing-link" aria-label={product.name}>
        <div className="listing-photo">
          {vPct > 0 && <span className="discount-badge">-{vPct}%</span>}
          <ProductArt categorySlug={product.categorySlug} imageUrl={product.thumbnailUrl} color={variant?.colorHex} alt="" />
        </div>
      </Link>
      <div className="swatches" role="group" aria-label={`Màu của ${product.name}`}>
        {swatchVariants.map((v) => (
          <button
            type="button"
            key={v.id}
            className={`swatch${v.id === variant?.id ? ' on' : ''}${v.stock === 0 ? ' off' : ''}`}
            style={{ '--c': v.colorHex }}
            aria-label={v.colorName}
            aria-pressed={v.id === variant?.id}
            title={v.colorName}
            onClick={() => setActive(v.id)}
          />
        ))}
      </div>
      <div className="listing-info">
        <Link to={`/san-pham/${product.slug}`} className="listing-title-link">
          <strong>{product.name}</strong>
        </Link>
        <span className="chips">
          <span className="saving muted">{product.brandName}</span>
          {vSaving > 0 && <span className="saving">Tiết kiệm {money(vSaving)}</span>}
          {isSoldOut && <span className="saving soldout">Tạm hết hàng</span>}
          {low && <span className="saving soldout">Chỉ còn {variant.stock}</span>}
        </span>
        <div className="listing-price-row">
          <p className="listing-price">
            {variants.length > 1 && !variant?.salePrice ? 'Từ ' : ''}
            {money(vPrice)} {vListPrice ? <del>{money(vListPrice)}</del> : null}
          </p>
          <button
            type="button"
            className="listing-quick-buy"
            disabled={isSoldOut || adding || !variant}
            onClick={handleQuickAdd}
            aria-label={isSoldOut ? 'Hết hàng' : `Mua ngay ${product.name}`}
          >
            {isSoldOut ? 'Hết hàng' : adding ? 'Đang thêm…' : 'Mua ngay'}
          </button>
        </div>
      </div>
    </article>
  );
}
