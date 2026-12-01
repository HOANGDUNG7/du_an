import React, { useCallback, useEffect, useRef, useState } from 'react';
import '../styles/shop.css';
import { api } from '../api/index.js';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { money } from '../lib/format.js';
import { normalizeCategoryLabel } from '../lib/storefrontCategories.js';
import { useCart } from '../context/CartContext.jsx';
import { useCompare } from '../context/CompareContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import ProductArt from '../components/art/ProductArt.jsx';
import { pickVariant } from '../components/product/ProductCard.jsx';
import { ProductReviewsSection, StarRating } from '../components/product/ProductReviews.jsx';
import { Breadcrumbs, ErrorState, Loading, Quantity } from '../components/ui/common.jsx';

function RelatedCarousel({ items }) {
  const trackRef = useRef(null);
  const dragState = useRef({ active: false, moved: false, startX: 0, scrollLeft: 0 });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(items.length > 5);

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = trackRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', updateScrollButtons, { passive: true });
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      el.removeEventListener('scroll', updateScrollButtons);
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [items, updateScrollButtons]);

  const scrollByStep = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(el.clientWidth * 0.78, 260);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const onMouseDown = (e) => {
    const el = trackRef.current;
    if (!el || e.button !== 0) return;
    dragState.current = {
      active: true,
      moved: false,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
    };
  };

  const onMouseMove = (e) => {
    const st = dragState.current;
    const el = trackRef.current;
    if (!st.active || !el) return;
    const x = e.pageX - el.offsetLeft;
    const walk = x - st.startX;
    if (Math.abs(walk) > 6) {
      st.moved = true;
      el.scrollLeft = st.scrollLeft - walk;
    }
  };

  const endDrag = () => {
    dragState.current.active = false;
  };

  return (
    <section className="detail-related" id="product-more">
      <h2>Có thể bạn cũng thích</h2>
      <div className="like-carousel-wrap">
        {canPrev && (
          <button
            type="button"
            className="like-nav-btn prev"
            aria-label="Xem sản phẩm trước"
            onClick={() => scrollByStep(-1)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        <div
          ref={trackRef}
          className="like-carousel-track"
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={endDrag}
          onMouseLeave={endDrag}
        >
          {items.map((p) => {
            const rep = pickVariant(p);
            const saving = p.minListPrice && p.minListPrice > p.minPrice ? p.minListPrice - p.minPrice : 0;
            const pct = saving > 0 ? Math.round((saving / p.minListPrice) * 100) : 0;
            return (
              <Link
                key={p.slug}
                to={`/san-pham/${p.slug}`}
                className="like-card"
                draggable={false}
                onClick={(e) => {
                  if (dragState.current.moved) {
                    e.preventDefault();
                    dragState.current.moved = false;
                  }
                }}
              >
                <div className="like-card-badges">
                  {pct > 0 ? <span className="like-discount-ribbon">Giảm {pct}%</span> : <span />}
                  {!p.inStock && <span className="like-out-pill">Tạm hết</span>}
                </div>

                <div className="like-card-photo">
                  <ProductArt
                    categorySlug={p.categorySlug}
                    imageUrl={p.thumbnailUrl}
                    color={rep?.colorHex}
                    alt={p.name}
                  />
                </div>

                <strong className="like-card-title">{p.name}</strong>

                <div className="like-card-prices">
                  <span className="like-price-sale">{money(p.minPrice)}</span>
                  {p.minListPrice && p.minListPrice > p.minPrice && (
                    <del className="like-price-list">{money(p.minListPrice)}</del>
                  )}
                </div>

                <div className="like-card-foot">
                  {p.brandName && <span className="like-brand-chip">{p.brandName}</span>}
                  {p.ratingAvg > 0 && (
                    <span className="like-rating-chip">
                      <i>★</i> {Number(p.ratingAvg).toFixed(1)}
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>

        {canNext && (
          <button
            type="button"
            className="like-nav-btn next"
            aria-label="Xem sản phẩm tiếp theo"
            onClick={() => scrollByStep(1)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>
    </section>
  );
}

const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
const displayTypeOf = (attribute) => (attribute.displayType || (attribute.code === 'color' ? 'COLOR' : 'TEXT')).toUpperCase();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function formatTitleWithColor(baseName, colorName) {
  const base = String(baseName || '').trim();
  const color = String(colorName || '').trim();
  if (!base || !color) return base;
  const pattern = new RegExp(`(?:^|[\\s\\-–—·/,()|])${escapeRegex(color)}(?=$|[\\s\\-–—·/,()|])`, 'i');
  if (pattern.test(base)) return base;
  return `${base} - ${color}`;
}

const attributesFor = (product) => {
  if (product.attributes?.length) return product.attributes;
  const variants = product.variants || [];
  const legacyValues = (property, code, name, displayType, omitDefault = false) => {
    const values = [...new Set(variants.map((item) => item[property]).filter((value) =>
      value && (!omitDefault || value !== 'Mặc định')
    ))];
    return values.length ? [{
      id: `legacy-${code}`,
      code,
      name,
      displayType,
      values: values.map((value, index) => ({
        id: `legacy-${code}-${index}`,
        value,
        colorHex: code === 'color' ? variants.find((item) => item[property] === value)?.colorHex : null,
        images: [],
      })),
    }] : [];
  };
  return [
    ...legacyValues('name', 'configuration', 'Cấu hình', 'TEXT', true),
    ...legacyValues('colorName', 'color', 'Màu sắc', 'COLOR'),
  ];
};

const variantHasValue = (variant, attribute, value) => {
  if (String(attribute.id).startsWith('legacy-')) {
    return (attribute.code === 'color' ? variant.colorName : variant.name) === value.value;
  }
  return variant.attributeValueIds?.includes(Number(value.id));
};

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { add, setSelected } = useCart();
  const compare = useCompare();
  const { config } = useCatalog();
  const { data: product, loading, error, reload } = useAsync(() => api.catalog.product(slug), [slug]);
  const related = useAsync(async () => {
    const base = await api.catalog.related(slug).catch(() => []);
    const list = Array.isArray(base) ? base : [];
    const groupSlug = product?.parentCategory?.slug || product?.category?.slug;
    if (list.length <= 5 && groupSlug && typeof api.catalog?.products === 'function') {
      const extraRes = await api.catalog.products({ category: groupSlug, sort: 'bestseller', size: 12 }).catch(() => null);
      const extra = extraRes?.content || [];
      const seen = new Set([slug, ...list.map((it) => it.slug)]);
      const merged = [...list];
      for (const item of extra) {
        if (item?.slug && !seen.has(item.slug)) {
          seen.add(item.slug);
          merged.push(item);
          if (merged.length >= 10) break;
        }
      }
      return merged;
    }
    return list;
  }, [slug, product?.category?.slug, product?.parentCategory?.slug]);
  const [selectedAttributeValues, setSelectedAttributeValues] = useState({});
  const [qty, setQty] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [selectedImage, setSelectedImage] = useState(null);
  const [activeSection, setActiveSection] = useState('product-overview');
  const [busy, setBusy] = useState(false);
  const [reviewStats, setReviewStats] = useState(null);

  useEffect(() => {
    if (!product) return;
    const variants = product.variants || [];
    const first = variants.find((variant) => variant.stock > 0 && variant.status === 'ACTIVE')
      || variants.find((variant) => variant.status === 'ACTIVE')
      || variants[0];
    const attributes = attributesFor(product);
    const selected = {};
    for (const attribute of attributes) {
      const value = attribute.values?.find((item) => first && variantHasValue(first, attribute, item));
      if (value) selected[attribute.id] = value.id;
    }
    setSelectedAttributeValues(selected);
    setQty(1);
    setImageIndex(0);
    setSelectedImage(null);
    setReviewStats(null);
  }, [product]);

  useEffect(() => {
    const handleScroll = () => {
      const sections = ['product-overview', 'product-specs', 'product-more', 'product-reviews'];
      const offset = 180;
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i]);
        if (el && el.getBoundingClientRect().top <= offset) {
          setActiveSection(sections[i]);
          break;
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const variants = product?.variants || [];
  const attributes = product ? attributesFor(product) : [];
  const selectableAttributes = attributes.filter((attribute) => (attribute.values || []).some((value) => value.active !== false));
  const activeVariants = variants.filter((item) => item.status === 'ACTIVE');
  const variantMatches = (item, selection) =>
    Object.entries(selection).every(([attributeId, valueId]) => {
      const attribute = attributes.find((candidate) => String(candidate.id) === attributeId);
      const value = attribute?.values?.find((candidate) => String(candidate.id) === String(valueId));
      return attribute && value && variantHasValue(item, attribute, value);
    });
  const completeSelection = selectableAttributes.every((attribute) => selectedAttributeValues[attribute.id] != null);
  const variant = product && completeSelection
    ? activeVariants.find((item) => variantMatches(item, selectedAttributeValues)) || null
    : null;
  const selectedValue = (attribute) =>
    attribute.values?.find((value) => String(value.id) === String(selectedAttributeValues[attribute.id])) || null;
  const colorAttribute = selectableAttributes.find((attribute) => displayTypeOf(attribute) === 'COLOR');
  const currentColorValue = colorAttribute ? selectedValue(colorAttribute) : null;
  const selectedColorName = (currentColorValue?.value || variant?.colorName || '').trim();
  const displayTitle = product ? formatTitleWithColor(product.name, selectedColorName) : '';

  useEffect(() => {
    if (!product) return undefined;
    document.title = `${displayTitle || product.name} – Qubix`;
    return () => {
      document.title = 'Qubix – Laptop và phụ kiện';
    };
  }, [product, displayTitle]);

  if (loading) return <Loading />;
  if (error) return <main className="detail-page"><ErrorState error={error} onRetry={reload} /></main>;
  if (!product) return null;

  const price = variant ? (variant.salePrice ?? variant.price) : null;
  const listPrice = variant?.salePrice ? variant.price : null;
  const soldOut = variant ? variant.stock <= 0 : !product.inStock;
  const low = !soldOut && variant && variant.stock <= 5;
  const images = product.images || [];
  const imageAttribute = selectableAttributes.find((attribute) => ['COLOR', 'IMAGE'].includes(displayTypeOf(attribute)));
  const currentImageValue = imageAttribute ? selectedValue(imageAttribute) : null;
  const overrideUrl = variant?.imageOverrideUrl || null;
  const galleryImages = overrideUrl
    ? [{ url: overrideUrl, alt: product.name }]
    : currentImageValue?.images?.length
      ? currentImageValue.images
      : images;
  const image = selectedImage || galleryImages[imageIndex]?.url || variant?.imageUrl || null;
  const hasAnySingleStepSwitch = selectableAttributes.some((attr) =>
    (attr.values || [])
      .filter((val) => val.active !== false && String(val.id) !== String(selectedAttributeValues[attr.id]))
      .some((val) => activeVariants.some((item) => variantMatches(item, { ...selectedAttributeValues, [attr.id]: val.id })))
  );
  const onSelectAttributeValue = (attribute, value) => {
    const next = { ...selectedAttributeValues, [attribute.id]: value.id };
    if (activeVariants.some((item) => variantMatches(item, next))) {
      setSelectedAttributeValues(next);
    } else if (!hasAnySingleStepSwitch) {
      const target = activeVariants.find((item) => variantHasValue(item, attribute, value) && item.stock > 0)
        || activeVariants.find((item) => variantHasValue(item, attribute, value));
      if (!target) return;
      const fallbackSelection = {};
      for (const attr of attributes) {
        const matchedVal = attr.values?.find((item) => variantHasValue(target, attr, item));
        if (matchedVal) fallbackSelection[attr.id] = matchedVal.id;
      }
      setSelectedAttributeValues(fallbackSelection);
    } else {
      return;
    }
    setQty(1);
    setImageIndex(0);
    setSelectedImage(null);
  };

  const onSelectThumbnail = (i) => {
    setImageIndex(i);
    setSelectedImage(galleryImages[i]?.url || null);
  };

  const addToCart = async () => {
    if (!variant) return;
    setBusy(true);
    try {
      await add(variant.id, qty, product.name);
    } finally {
      setBusy(false);
    }
  };
  const buyNow = async () => {
    if (!variant) return;
    setBusy(true);
    try {
      if (await add(variant.id, qty, product.name)) {
        setSelected?.([variant.id]);
        navigate('/thanh-toan');
      }
    } finally {
      setBusy(false);
    }
  };

  const categoryDisplayName = normalizeCategoryLabel(product.category?.name);
  const parentCategoryDisplayName = product.parentCategory
    ? normalizeCategoryLabel(product.parentCategory.name)
    : '';
  const crumbs = [{ label: 'Trang chủ', to: '/' }];
  if (product.parentCategory) crumbs.push({ label: parentCategoryDisplayName, to: `/danh-muc/${product.parentCategory.slug}` });
  crumbs.push({ label: categoryDisplayName, to: `/danh-muc/${product.category.slug}` }, { label: product.name });

  return (
    <main className="detail-page">
      <Breadcrumbs items={crumbs} />
      <div className="product-detail-nav">
        <strong title={displayTitle}>{displayTitle}</strong>
        <div className="product-nav-tabs">
          <button type="button" className={activeSection === 'product-overview' ? 'active' : ''} onClick={() => jumpTo('product-overview')}>Tổng quan</button>
          {product.specs?.length > 0 && (
            <button type="button" className={activeSection === 'product-specs' ? 'active' : ''} onClick={() => jumpTo('product-specs')}>Thông số</button>
          )}
          <button type="button" className={activeSection === 'product-more' ? 'active' : ''} onClick={() => jumpTo('product-more')}>Gợi ý</button>
          <button type="button" className={activeSection === 'product-reviews' ? 'active' : ''} onClick={() => jumpTo('product-reviews')}>
            Đánh giá{reviewStats?.totalReviews ? ` (${reviewStats.totalReviews})` : product.reviewCount ? ` (${product.reviewCount})` : ''}
          </button>
        </div>
        <span>{price != null ? money(price) : 'Không khả dụng'}</span>
        <div className="product-nav-actions">
          <button type="button" className="secondary product-nav-buy" disabled={!variant || soldOut || busy} onClick={buyNow}>
            Mua ngay
          </button>
          <button type="button" className="primary" disabled={!variant || soldOut || busy} onClick={addToCart}>
            {!variant ? 'Không khả dụng' : soldOut ? 'Hết hàng' : 'Thêm vào giỏ'}
          </button>
        </div>
      </div>

      <section className="product-detail-hero" id="product-overview">
        <div className="product-detail-image">
          <ProductArt categorySlug={product.categorySlug} imageUrl={image} color={currentColorValue?.colorHex || variant?.colorHex} alt={`${product.name}${currentColorValue ? `, ${currentColorValue.value}` : ''}`} />
          {galleryImages.length > 1 && (
            <div className="gallery-thumbs">
              {galleryImages.map((im, i) => (
                <button type="button" key={im.url} className={image === im.url || (imageIndex === i && !selectedImage) ? 'on' : ''} onClick={() => onSelectThumbnail(i)} aria-label={`Ảnh ${i + 1}`}>
                  <img src={im.url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-detail-copy">
          <span className="eyebrow-plain">{product.brand?.name || product.brandName} · {categoryDisplayName}</span>
          <h1>{displayTitle}</h1>
          <div className="product-detail-rating-bar">
            <button type="button" className="product-rating-jump" onClick={() => jumpTo('product-reviews')}>
              <StarRating value={(reviewStats?.totalReviews ? reviewStats.averageRating : product.ratingAvg) || 5} size={15} />
              <strong>
                {(reviewStats?.totalReviews ? reviewStats.averageRating : product.ratingAvg)
                  ? Number(reviewStats?.averageRating ?? product.ratingAvg).toFixed(1)
                  : 'Mới'}
              </strong>
              <span>
                ({reviewStats?.totalReviews ?? product.reviewCount ?? 0} đánh giá)
              </span>
            </button>
            {product.soldCount > 0 && (
              <>
                <span className="sep">·</span>
                <span className="product-sold-count">Đã bán {product.soldCount}</span>
              </>
            )}
            {compare && (
              <>
                <span className="sep">·</span>
                <button
                  type="button"
                  className={`detail-compare-btn${compare.isInCompare(product.slug) ? ' active' : ''}`}
                  aria-pressed={compare.isInCompare(product.slug)}
                  onClick={() => compare.toggleCompare(product)}
                >
                  {compare.isInCompare(product.slug) ? '✓ Đang so sánh' : '+ So sánh'}
                </button>
              </>
            )}
          </div>
          <p className="detail-desc">{product.description}</p>
          <p className="detail-price">
            {price != null ? money(price) : 'Lựa chọn này hiện không khả dụng'} {listPrice && <del>{money(listPrice)}</del>}
          </p>

          {selectableAttributes.length > 0 && (
            <div className="variant-picker" aria-label="Tùy chọn sản phẩm">
              {selectableAttributes.map((attribute) => {
                const current = selectedValue(attribute);
                return (
                <section className="variant-choice-group" key={attribute.id}>
                  <p className="variant-label">{attribute.name}: <b>{current?.value || 'Chọn một giá trị'}</b></p>
                  <div className="variant-choice-list">
                    {(attribute.values || []).filter((value) => value.active !== false).map((option) => {
                      const choiceSelection = { ...selectedAttributeValues, [attribute.id]: option.id };
                      const directVariant = activeVariants.find((item) => variantMatches(item, choiceSelection));
                      const fallbackVariant = !directVariant && !hasAnySingleStepSwitch
                        ? activeVariants.find((item) => variantHasValue(item, attribute, option) && item.stock > 0)
                          || activeVariants.find((item) => variantHasValue(item, attribute, option))
                        : null;
                      const optionVariant = directVariant || fallbackVariant;
                      const available = Boolean(optionVariant);
                      const selected = current?.id === option.id;
                      const optionImage = option.images?.[0]?.url;
                      return (
                        <button
                          type="button"
                          key={option.id}
                          aria-label={displayTypeOf(attribute) === 'COLOR'
                            ? `Chọn màu ${option.value}`
                            : `Chọn ${attribute.name} ${option.value}`}
                          aria-pressed={selected}
                          disabled={!available}
                          className={`variant-choice${displayTypeOf(attribute) === 'COLOR' ? ' variant-color-choice' : ''}${displayTypeOf(attribute) === 'IMAGE' ? ' variant-image-choice' : ''}${selected ? ' on' : ''}${!available ? ' unavailable' : ''}`}
                          onClick={() => onSelectAttributeValue(attribute, option)}
                        >
                          {displayTypeOf(attribute) === 'COLOR' && (optionImage
                            ? <img src={optionImage} alt="" />
                            : <i style={{ '--c': option.colorHex || '#eceff3' }} aria-hidden="true" />)}
                          {displayTypeOf(attribute) === 'IMAGE' && optionImage && <img src={optionImage} alt="" />}
                          <span className="variant-choice-copy">
                            <strong>{option.value}</strong>
                            {(['COLOR', 'IMAGE'].includes(displayTypeOf(attribute))) && optionVariant && (
                              <small>{money(optionVariant.salePrice ?? optionVariant.price)}</small>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
                );
              })}
            </div>
          )}

          <p className={`stock-line${soldOut ? ' out' : low ? ' low' : ''}`}>
            {!variant ? 'Lựa chọn này hiện không khả dụng.' : soldOut ? 'Phiên bản này tạm hết hàng.' : low ? `Chỉ còn ${variant.stock} sản phẩm.` : 'Còn hàng.'}
          </p>

          <div className="buy-row">
            <Quantity value={qty} min={1} max={Math.max(variant?.stock || 1, 1)} label={product.name} onChange={setQty} />
            <button type="button" className="primary" disabled={!variant || soldOut || busy} onClick={addToCart}>
              Thêm vào giỏ hàng
            </button>
            <button type="button" className="secondary" disabled={!variant || soldOut || busy} onClick={buyNow}>
              Mua ngay
            </button>
          </div>
          <small className="detail-note">Miễn phí vận chuyển cho đơn từ {money(config.freeShippingThreshold)}. Giá và tồn kho được kiểm tra lại khi đặt hàng.</small>
        </div>

      </section>

      {product.specs?.length > 0 && (
        <section className="product-info-section" id="product-specs">
          <h2>Thông số</h2>
          <div className="spec-table">
            {product.specs.map((s) => (
              <div key={s.name}>
                <strong>{s.name}</strong>
                <span>{s.value}</span>
              </div>
            ))}
            <div>
              <strong>Thương hiệu</strong>
              <span>{product.brand?.name || product.brandName}</span>
            </div>
          </div>
        </section>
      )}

      {(related.data || []).length > 0 && <RelatedCarousel items={related.data} />}

      <ProductReviewsSection
        productSlug={product.slug}
        productName={product.name}
        onStatsLoaded={setReviewStats}
      />
    </main>
  );
}
