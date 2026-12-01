import React from 'react';
import '../styles/shop.css';
import { api } from '../api/index.js';
import { Link } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { money, normalizeText } from '../lib/format.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import Hero from '../components/layout/Hero.jsx';
import ProductArt from '../components/art/ProductArt.jsx';
import CategoryStudioArt from '../components/art/CategoryStudioArt.jsx';
import { ProductCard, pickVariant } from '../components/product/ProductCard.jsx';
import Icon from '../components/ui/Icon.jsx';
import { HERO_SLIDES } from '../data/heroSlides.js';

function buildTrustCommitments(freeShippingThreshold) {
  const threshold = Number(freeShippingThreshold);
  const shipCopy = threshold > 0
    ? `Miễn phí vận chuyển cho đơn từ ${money(threshold)}, kiểm tra trước khi nhận.`
    : 'Giao nhanh toàn quốc, đồng kiểm sản phẩm trước khi nhận hàng.';
  return [
    {
      icon: 'shieldCheck',
      title: 'Hàng chính hãng 100%',
      description: 'Nguyên seal, đầy đủ hóa đơn VAT và tem nhà phân phối.',
    },
    {
      icon: 'award',
      title: 'Bảo hành uy tín',
      description: 'Hỗ trợ 1 đổi 1 trong 15 ngày, bảo hành chính hãng 12–24 tháng.',
    },
    {
      icon: 'truck',
      title: 'Giao hàng toàn quốc',
      description: shipCopy,
    },
    {
      icon: 'support',
      title: 'Hỗ trợ kỹ thuật tận tâm',
      description: 'Tư vấn cấu hình, cài đặt phần mềm và vệ sinh máy miễn phí.',
    },
  ];
}

const DEFAULT_LAYOUT = [
  { key: 'HERO_BANNERS', zone: 'CONTENT_TOP', sortOrder: 0 },
  { key: 'CATEGORY_SHORTCUTS', zone: 'CONTENT_TOP', sortOrder: 1 },
  { key: 'CATEGORY_PRODUCTS', zone: 'CONTENT_BOTTOM', sortOrder: 0 },
  { key: 'BENEFITS', zone: 'CONTENT_BOTTOM', sortOrder: 1 },
];

const LEGACY_ART_KINDS = new Set(['builder', 'scene', 'survey', 'lamp', 'cable']);
const LEGACY_TERMS = ['góc làm việc', 'phối góc', 'đèn bàn', 'giá đỡ màn hình', 'sắp xếp dây', 'kê tay'];
const CATEGORY_ART = {
  'lap-top': 'laptop',
  laptop: 'laptop',
  'ban-phim': 'keyboard',
  'ban-phim-co': 'keyboard',
  'ban-phim-thuong': 'keyboard',
  chuot: 'mouse',
  'chuot-gaming': 'mouse',
  'chuot-van-phong': 'mouse',
  'lot-chuot': 'mat',
};

function isLegacyContent(item) {
  if (item?.imageUrl) return false;
  const text = normalizeText([
    item.title,
    item.subtitle,
    item.description,
    item.targetUrl,
    item.artKind,
  ].filter(Boolean).join(' '));
  return (item.type !== 'SHORTCUT' && LEGACY_ART_KINDS.has(normalizeText(item.artKind))) ||
    LEGACY_TERMS.some((term) => text.includes(normalizeText(term)));
}

function categorySlugFromUrl(url) {
  return /^\/danh-muc\/([^/?#]+)/.exec(url || '')?.[1] || null;
}

function shortcutKind(item) {
  const slug = categorySlugFromUrl(item.targetUrl || item.to);
  if (CATEGORY_ART[slug]) return CATEGORY_ART[slug];
  return ['wrist', 'stand', 'lamp', 'cable'].includes(item.artKind) ? null : item.artKind || item.kind;
}

function isGenericProductsUrl(url) {
  const [path, query = ''] = url.split('?');
  return path.replace(/\/$/, '') === '/san-pham' && !new URLSearchParams(query).has('group');
}

function categoryListingUrl(url) {
  const [path, query = ''] = url.split('?');
  if (!path.startsWith('/danh-muc/')) return url;
  const params = new URLSearchParams(query);
  params.set('view', 'all');
  return `${path}?${params.toString()}`;
}

function groupViewAllUrl(group, categories, fallbackCategory = null) {
  const configuredUrl = group.viewAllUrl?.trim();
  if (configuredUrl && !isGenericProductsUrl(configuredUrl)) return categoryListingUrl(configuredUrl);
  const allCategories = categories.flatMap((category) => [category, ...(category.children || [])]);
  const matchingCategory = allCategories.find((category) =>
    normalizeText(category.name) === normalizeText(group.title)
  ) || fallbackCategory;
  return matchingCategory
    ? `/danh-muc/${matchingCategory.slug}?view=all`
    : `/san-pham?group=${encodeURIComponent(group.id)}`;
}

function CategoryShortcutsRibbon({ items = [], categories = [] }) {
  if (!items.length) return null;
  const allCategories = categories.flatMap((c) => [c, ...(c.children || [])]);
  return (
    <div className="categories">
      {items.map((shortcut) => {
        const to = shortcut.targetUrl || shortcut.to || '/';
        const label = shortcut.title || shortcut.label;
        const slug = categorySlugFromUrl(to);
        const matched = slug ? allCategories.find((c) => c.slug === slug) : null;
        const imgUrl = shortcut.imageUrl || matched?.imageUrl || null;
        const customBg = shortcut.backgroundColor || null;
        return (
          <Link key={shortcut.id || to || label} to={to}>
            <span
              className={`cat-icon${customBg ? ' has-custom-bg' : ''}`}
              style={customBg ? { background: customBg } : undefined}
              aria-hidden="true"
            >
              {imgUrl ? (
                <img src={imgUrl} alt="" loading="lazy" />
              ) : (
                <CategoryStudioArt
                  title={label}
                  slug={slug || ''}
                  artKind={shortcutKind(shortcut) || ''}
                />
              )}
            </span>
            <span className="cat-label">{label}</span>
          </Link>
        );
      })}
    </div>
  );
}

function AllProductsCard({ to, products = [] }) {
  return (
    <Link to={to || '/san-pham'} className="all-products all-products-card">
      <span className="all-products-card-title">
        Tất cả sản phẩm <span aria-hidden="true">→</span>
      </span>
      {products.length > 0 && (
        <div className="all-products-card-art" aria-hidden="true">
          {products.slice(0, 2).map((product) => (
            <ProductArt
              key={product.slug}
              categorySlug={product.categorySlug}
              imageUrl={product.thumbnailUrl}
              color={pickVariant(product)?.colorHex}
              alt=""
            />
          ))}
        </div>
      )}
    </Link>
  );
}

function ManualCategoryGroupSection({ category, group }) {
  const items = group.products || [];
  return (
    <section className="catalog" id={`group-${category.slug}`}>
      <div className="section-head">
        <h2>{category.name}</h2>
        <Link to={`/danh-muc/${category.slug}?view=all`} className="section-more-link">
          Xem tất cả <span aria-hidden="true">→</span>
        </Link>
      </div>
      <div className="product-grid">
        {items.map((p, i) => (
          <ProductCard key={p.slug} product={p} wide={i === 0} />
        ))}
        <AllProductsCard to={groupViewAllUrl(group, [category], category)} products={items} />
      </div>
    </section>
  );
}

function PromoBanner({ item, className = '', children }) {
  const w = Number(item.bannerWidth) || null;
  const h = Number(item.bannerHeight) || null;
  const hasImg = Boolean(item.imageUrl);
  const overlayTitle = (item.overlayTitle || '').trim();
  const overlaySubtitle = (item.overlaySubtitle || '').trim();
  const ctaText = (item.ctaText || '').trim();
  const hasOverlayCopy = Boolean(overlayTitle || overlaySubtitle || ctaText);
  const textTheme = item.textTheme === 'dark' ? 'theme-dark-text' : 'theme-light-text';
  const customStyle = {
    ...(item.backgroundColor ? { background: item.backgroundColor } : null),
    ...(w ? { width: `min(100%, ${w}px)`, maxWidth: `${w}px`, marginInline: 'auto' } : null),
    ...(h ? { height: `${h}px`, minHeight: `${h}px`, ...(!hasImg && h < 220 ? { padding: '16px 5%' } : null) } : null),
  };
  return (
    <Link
      to={item.targetUrl || '/'}
      className={`banner ${className}${hasImg ? ` banner-with-image ${textTheme}` : ''}`}
      style={Object.keys(customStyle).length ? customStyle : undefined}
      aria-label={hasImg ? (overlayTitle || item.title || 'Banner quảng cáo') : undefined}
    >
      {hasImg ? (
        <>
          <img className="home-promo-image" src={item.imageUrl} alt={overlayTitle || item.title || ''} />
          {hasOverlayCopy && (
            <div className="promo-overlay-copy">
              {overlayTitle && <strong className="promo-overlay-title">{overlayTitle}</strong>}
              {overlaySubtitle && <span className="promo-overlay-sub">{overlaySubtitle}</span>}
              {ctaText && <span className="promo-overlay-cta">{ctaText}</span>}
            </div>
          )}
        </>
      ) : (
        children || (
          <>
            <div className="banner-copy">
              <strong>{item.title}</strong>
              <span>{item.description || item.subtitle}</span>
            </div>
            <div className="banner-art">
              <><ProductArt kind="keyboard" color="#a9c7e6" alt="" /><ProductArt kind="mouse" color="#2b2d32" alt="" /></>
            </div>
          </>
        )
      )}
    </Link>
  );
}

export default function Home() {
  const { categories, config } = useCatalog();
  const trustCommitments = buildTrustCommitments(config?.freeShippingThreshold ?? 500000);
  const { data: content } = useAsync(() => api.home.content().catch(() => null), []);
  const { data: productGroups, loading: productGroupsLoading } = useAsync(() => api.home.productGroups().catch(() => []), []);
  const { data: layout } = useAsync(() => api.home.layout().catch(() => null), []);
  const { data: moduleInstances } = useAsync(
    () => (api.home.modules ? api.home.modules().catch(() => []) : Promise.resolve([])),
    []
  );
  const allowedCategorySlugs = new Set(categories.flatMap((category) => [
    category.slug,
    ...(category.children || []).map((child) => child.slug),
  ]));
  const contentItems = Array.isArray(content) ? content.filter((item) => !isLegacyContent(item)) : null;
  const contentShortcuts = contentItems
    ? contentItems.filter((item) => item.type === 'SHORTCUT' && allowedCategorySlugs.has(categorySlugFromUrl(item.targetUrl)))
    : [];
  const shortcuts = contentShortcuts.length
    ? contentShortcuts
    : categories.map((category) => ({ label: category.name, to: `/danh-muc/${category.slug}` }));
  const promos = contentItems
    ? contentItems.filter((item) => {
      const slug = categorySlugFromUrl(item.targetUrl);
      return item.type === 'PROMO' && (Boolean(item.imageUrl) || !slug || allowedCategorySlugs.has(slug));
    })
    : [];
  const laptopCategory = categories.find((category) => normalizeText(category.name) === 'laptop');
  const laptopSlug = laptopCategory?.slug || 'lap-top';
  const hasGraphicsCategory = (laptopCategory?.children || []).some((category) => normalizeText(category.name) === 'laptop do hoa');
  const laptopSlide = {
    id: 'laptop-feature',
    tint: '#f1fafb',
    eyebrow: 'Laptop',
    title: 'Tìm chiếc laptop phù hợp',
    subtitle: 'Chọn máy cho học tập, công việc và giải trí',
    meta: hasGraphicsCategory ? 'Laptop văn phòng, gaming và đồ họa' : 'Laptop văn phòng và gaming',
    to: `/danh-muc/${laptopSlug}`,
    art: 'laptop',
  };
  const contentSlides = contentItems
    ? contentItems.filter((item) => {
      const slug = categorySlugFromUrl(item.targetUrl);
      return item.type === 'HERO' && (Boolean(item.imageUrl) || !slug || allowedCategorySlugs.has(slug));
    }).map((item) => {
      const darkBanner = item.backgroundColor?.toLowerCase() === '#293d53';
      return {
        id: item.id,
        eyebrow: item.subtitle || '',
        title: item.title,
        subtitle: item.description || '',
        meta: item.meta || '',
        to: item.targetUrl || '/',
        art: item.artKind || 'scene',
        tint: darkBanner && !item.imageUrl ? '#f1fafb' : item.backgroundColor || '#f1fafb',
        imageUrl: item.imageUrl,
        bannerWidth: item.bannerWidth ?? null,
        bannerHeight: item.bannerHeight ?? null,
      };
    })
    : null;
  const hasLaptopHero = contentSlides?.some((slide) =>
    slide.to === `/danh-muc/${laptopSlug}` || normalizeText(slide.title).includes('laptop')
  );
  const hasCustomImageHero = contentSlides?.some((slide) => Boolean(slide.imageUrl));
  const slides = contentSlides === null
    ? HERO_SLIDES
    : [...(hasLaptopHero || hasCustomImageHero ? [] : [laptopSlide]), ...contentSlides];
  const moduleInstanceMap = new Map((moduleInstances || []).map((m) => [m.key, m]));
  const modules = layout || DEFAULT_LAYOUT;
  const hasPlacedModuleOfType = (targetType) =>
    modules.some((m) => {
      if (m.active === false || !m.key.startsWith('MODULE_')) return false;
      const inst = moduleInstanceMap.get(m.key);
      return inst && inst.active !== false && inst.type === targetType;
    });
  const isFullBleedModule = (key) => {
    if (key === 'HERO_BANNERS') return true;
    const inst = moduleInstanceMap.get(key);
    if (inst?.type === 'BANNER_SLIDER') return true;
    if (inst?.type === 'PROMO_BANNER') {
      const w = Number(inst.config?.width) || null;
      return !w || w > 1226;
    }
    return false;
  };
  const renderCustomModule = (inst) => {
    if (!inst || inst.active === false) return null;
    const cfg = inst.config || {};
    const ids = Array.isArray(cfg.contentItemIds) ? cfg.contentItemIds.map(Number) : [];

    if (inst.type === 'BANNER_SLIDER') {
      const allBannerSlides = (contentItems || [])
        .filter((item) => item.type === 'HERO' || item.type === 'PROMO')
        .map((item) => {
          const darkBanner = item.backgroundColor?.toLowerCase() === '#293d53';
          return {
            id: item.id,
            eyebrow: item.subtitle || '',
            title: item.title,
            subtitle: item.description || '',
            meta: item.meta || '',
            to: item.targetUrl || '/',
            art: item.artKind || 'scene',
            tint: darkBanner && !item.imageUrl ? '#f1fafb' : item.backgroundColor || '#f1fafb',
            imageUrl: item.imageUrl,
          };
        });
      const selected = ids.length
        ? ids.map((id) => allBannerSlides.find((s) => s.id === id)).filter(Boolean)
        : slides;
      const styledSlides = selected.map((s) => ({
        ...s,
        bannerWidth: cfg.width ? Number(cfg.width) : null,
        bannerHeight: cfg.height ? Number(cfg.height) : null,
      }));
      return styledSlides.length ? <Hero slides={styledSlides} /> : null;
    }

    if (inst.type === 'PROMO_BANNER') {
      const allBanners = (contentItems || []).filter((item) => item.type === 'PROMO' || item.type === 'HERO');
      const selected = ids.length
        ? ids.map((id) => allBanners.find((p) => p.id === id)).filter(Boolean)
        : promos;
      return selected.length ? selected.map((item, idx) => (
        <PromoBanner
          key={item.id || item.title}
          item={{
            ...item,
            bannerWidth: cfg.width ? Number(cfg.width) : null,
            bannerHeight: cfg.height ? Number(cfg.height) : null,
            overlayTitle: cfg.overlayTitle || '',
            overlaySubtitle: cfg.overlaySubtitle || '',
            ctaText: cfg.ctaText || '',
            textTheme: cfg.textTheme || 'light',
          }}
          className={idx % 2 ? 'banner-light' : ''}
        />
      )) : null;
    }

    if (inst.type === 'CATEGORY_SHORTCUTS') {
      const selected = ids.length
        ? ids.map((id) => contentShortcuts.find((s) => s.id === id)).filter(Boolean)
        : shortcuts;
      return <CategoryShortcutsRibbon items={selected} categories={categories} />;
    }

    if (inst.type === 'PRODUCT_SHOWCASE') {
      const group = (productGroups || []).find((g) => g.id === Number(cfg.productGroupId));
      if (!group) return null;
      let products = (group.products || []).filter((p) => allowedCategorySlugs.has(p.categorySlug));
      if (cfg.limit && Number(cfg.limit) > 0) {
        products = products.slice(0, Number(cfg.limit));
      }
      if (!products.length) return null;
      return (
        <section className="recommend">
          <h2>{inst.name || group.title}</h2>
          <div className="product-grid">
            {products.map((product, index) => <ProductCard key={product.slug} product={product} wide={index === 0} />)}
            {cfg.showViewAll !== false && <AllProductsCard to={groupViewAllUrl(group, categories)} products={products} />}
          </div>
        </section>
      );
    }

    if (inst.type === 'RICH_TEXT') {
      if (!cfg.heading && !cfg.body) return null;
      return (
        <section
          className="banner"
          style={{
            background: cfg.backgroundColor || '#f1fafb',
            padding: '28px 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '20px',
            flexWrap: 'wrap',
          }}
        >
          <div className="banner-copy" style={{ maxWidth: '720px' }}>
            {cfg.heading && <strong>{cfg.heading}</strong>}
            {cfg.body && <span>{cfg.body}</span>}
          </div>
          {cfg.ctaText && (
            <Link to={cfg.ctaUrl || '/san-pham'} className="primary" style={{ padding: '10px 20px', borderRadius: '6px', textDecoration: 'none' }}>
              {cfg.ctaText}
            </Link>
          )}
        </section>
      );
    }

    return null;
  };
  const moduleContent = (key) => {
    if (key.startsWith('MODULE_')) {
      return renderCustomModule(moduleInstanceMap.get(key));
    }
    if (key.startsWith('PRODUCT_GROUP_')) {
      const group = (productGroups || []).find((item) => item.id === Number(key.slice('PRODUCT_GROUP_'.length)));
      if (group?.categoryId != null || (group && isLegacyContent(group))) return null;
      const products = (group?.products || []).filter((product) => allowedCategorySlugs.has(product.categorySlug));
      return products.length ? (
        <section className="recommend">
          <h2>{group.title}</h2>
          <div className="product-grid">
            {products.map((product, index) => <ProductCard key={product.slug} product={product} wide={index === 0} />)}
            <AllProductsCard to={groupViewAllUrl(group, categories)} products={products} />
          </div>
        </section>
      ) : null;
    }
    switch (key) {
      case 'HERO_BANNERS': {
        if (hasPlacedModuleOfType('BANNER_SLIDER')) return null;
        const defaultSliderMod = (moduleInstances || []).find((m) => m.type === 'BANNER_SLIDER' && m.active !== false);
        if (defaultSliderMod) {
          return renderCustomModule(defaultSliderMod);
        }
        return <Hero slides={slides} />;
      }
      case 'CATEGORY_SHORTCUTS':
        if (hasPlacedModuleOfType('CATEGORY_SHORTCUTS')) return null;
        return <CategoryShortcutsRibbon items={shortcuts} categories={categories} />;
      case 'PROMO_POSTS':
        if (hasPlacedModuleOfType('PROMO_BANNER')) return null;
        return promos.map((item, index) => (
          <PromoBanner key={item.id || item.title} item={item} className={index % 2 ? 'banner-light' : ''} />
        ));
      case 'CATEGORY_PRODUCTS':
        if (productGroupsLoading) return null;
        return categories
          .map((category) => ({
            category,
            manualGroup: (productGroups || []).find((group) => group.categoryId === category.id),
          }))
          .filter(({ manualGroup }) => manualGroup)
          .map(({ category, manualGroup }) => (
            <ManualCategoryGroupSection key={category.slug} category={category} group={manualGroup} />
          ));
      case 'BENEFITS':
        return (
          <section className="benefits" aria-labelledby="home-benefits-heading">
            <h2 id="home-benefits-heading">Vì sao mua sắm tại Qubix</h2>
            <div className="benefits-grid">
              {trustCommitments.map((item) => (
                <article key={item.title} className="benefit-card">
                  <span className="benefit-icon" aria-hidden="true">
                    <Icon name={item.icon} size={22} />
                  </span>
                  <div className="benefit-copy">
                    <strong>{item.title}</strong>
                    <p>{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        );
      default:
        return null;
    }
  };
  const renderZone = (zone) => modules
    .filter((module) => module.zone === zone && module.active !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((module) => isFullBleedModule(module.key)
      ? <React.Fragment key={module.key}>{moduleContent(module.key)}</React.Fragment>
      : <div key={module.key} className="home">{moduleContent(module.key)}</div>);

  return <main className="home-layout-main">{renderZone('CONTENT_TOP')}{renderZone('CONTENT_BOTTOM')}</main>;
}
