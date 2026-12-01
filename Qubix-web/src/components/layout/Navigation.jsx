import React, { useEffect, useState } from 'react';
import { api } from '../../api/index.js';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCatalog } from '../../context/CatalogContext.jsx';
import ProductArt from '../art/ProductArt.jsx';

const cache = new Map();
const NEW_BADGE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
const CACHE_TTL_MS = 60 * 1000;
const MEGA_CACHE_VERSION_KEY = 'qubix_mega_menu_version';

function readCacheVersion() {
  try {
    return window.localStorage?.getItem(MEGA_CACHE_VERSION_KEY) || '0';
  } catch {
    return '0';
  }
}

export function clearMegaMenuCache() {
  cache.clear();
  try {
    window.localStorage?.setItem(MEGA_CACHE_VERSION_KEY, String(Date.now()));
  } catch {
    /* ignore storage restrictions */
  }
}

export function isNewMegaProduct(createdAt, nowMs = Date.now()) {
  if (!createdAt) return false;
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return false;
  const diff = nowMs - createdMs;
  return diff >= 0 && diff <= NEW_BADGE_WINDOW_MS;
}

// Lazy-load + Cache ở Frontend: chỉ gọi API lấy tối đa 5 sản phẩm nhẹ (id, name, slug, thumbnailUrl, createdAt)
// khi người dùng rê chuột vào danh mục đó lần đầu tiên, tự làm mới khi Admin vừa cập nhật hoặc quá 60 giây.
function loadCategoryPreview(categorySlug) {
  if (!categorySlug) return Promise.resolve([]);
  const version = readCacheVersion();
  const cached = cache.get(categorySlug);
  const isFresh = cached && cached.version === version && Date.now() - cached.at < CACHE_TTL_MS;
  if (!isFresh) {
    const fallbackProducts = () =>
      api.catalog.products({ category: categorySlug, sort: 'newest', size: 5 }).then((res) => res?.content || []);

    const request =
      typeof api.catalog?.megaPreview === 'function'
        ? api.catalog.megaPreview({ category: categorySlug, size: 5 }).catch(fallbackProducts)
        : fallbackProducts();

    const job = Promise.resolve(request)
      .then((list) =>
        (Array.isArray(list) ? list : []).slice(0, 5).map((item) => ({
          id: item.id,
          name: item.name,
          slug: item.slug,
          categorySlug: item.categorySlug || categorySlug,
          thumbnailUrl: item.thumbnailUrl || null,
          createdAt: item.createdAt || null,
          pinnedInMenu: Boolean(item.pinnedInMenu),
        }))
      )
      .catch((err) => {
        cache.delete(categorySlug);
        throw err;
      });
    cache.set(categorySlug, { job, at: Date.now(), version });
  }
  return cache.get(categorySlug).job;
}

export default function Navigation() {
  const { categories } = useCatalog();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(null);
  const [activeSubSlug, setActiveSubSlug] = useState(null);
  const [items, setItems] = useState(null);

  const parent = categories.find((c) => c.slug === open) || null;
  const children = parent?.children || [];
  const activeChild = activeSubSlug ? children.find((c) => c.slug === activeSubSlug) || null : null;
  const activeTarget = activeChild || parent;

  const openCategory = (parentSlug) => {
    setOpen(parentSlug);
    setActiveSubSlug(null);
  };

  useEffect(() => {
    if (!activeTarget?.slug) {
      setItems(null);
      return undefined;
    }
    let live = true;
    setItems(null);
    loadCategoryPreview(activeTarget.slug)
      .then((list) => {
        if (live) setItems(list);
      })
      .catch(() => {
        if (live) setItems([]);
      });
    return () => {
      live = false;
    };
  }, [activeTarget?.slug]);

  useEffect(() => {
    setOpen(null);
    setActiveSubSlug(null);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(null);
        setActiveSubSlug(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isActiveCategory = (c) =>
    pathname === `/danh-muc/${c.slug}` || (c.children || []).some((ch) => pathname.startsWith(`/danh-muc/${ch.slug}`));
  const shopActive = pathname === '/' || pathname === '/san-pham';
  const closeMenu = () => {
    setOpen(null);
    setActiveSubSlug(null);
  };
  const go = (to) => {
    closeMenu();
    navigate(to);
  };

  return (
    <div className="navigation-shell" onMouseLeave={closeMenu}>
      <nav className="expanded-nav" aria-label="Danh mục chính">
        <Link to="/" className={!open && shopActive ? 'active' : ''} onMouseEnter={closeMenu}>
          Cửa hàng
        </Link>
        {categories.map((c) => (
          <Link
            key={c.slug}
            to={`/danh-muc/${c.slug}`}
            aria-expanded={open === c.slug}
            className={open === c.slug || (!open && isActiveCategory(c)) ? 'active' : ''}
            onMouseEnter={() => openCategory(c.slug)}
            onFocus={() => openCategory(c.slug)}
          >
            {c.name}
          </Link>
        ))}
      </nav>
      <button
        type="button"
        className="mobile-categories"
        onClick={() => (open ? closeMenu() : openCategory(categories[0]?.slug || null))}
        aria-expanded={!!open}
      >
        Danh mục ▾
      </button>

      {parent && (
        <>
          <button type="button" className="mega-shade" aria-label="Đóng danh mục" onClick={closeMenu} />
          <section className="mega" aria-label={parent.name}>
            <div className="mega-mobile-tabs">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c.slug}
                  className={open === c.slug ? 'active' : ''}
                  onClick={() => openCategory(c.slug)}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <button type="button" className="mega-close" aria-label="Đóng menu" onClick={closeMenu}>
              ×
            </button>

            <div className="mega-sidebar">
              <Link
                to={`/danh-muc/${parent.slug}`}
                className={`mega-parent-heading${!activeChild ? ' active' : ''}`}
                onMouseEnter={() => setActiveSubSlug(null)}
                onFocus={() => setActiveSubSlug(null)}
                onClick={closeMenu}
              >
                <span>{parent.name}</span>
                <span className="mega-parent-caret" aria-hidden="true">⌃</span>
              </Link>
              {children.length > 0 ? (
                <ul className="mega-sub-list" role="list">
                  {children.map((child) => {
                    const isSubActive = activeTarget?.slug === child.slug;
                    return (
                      <li key={child.slug}>
                        <Link
                          to={`/danh-muc/${child.slug}`}
                          className={`mega-sub-link${isSubActive ? ' active' : ''}`}
                          onMouseEnter={() => setActiveSubSlug(child.slug)}
                          onFocus={() => setActiveSubSlug(child.slug)}
                          onClick={closeMenu}
                        >
                          {child.name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="mega-sub-list" role="list">
                  <li>
                    <Link
                      to={`/danh-muc/${parent.slug}`}
                      className="mega-sub-link active"
                      onClick={closeMenu}
                    >
                      Tất cả {parent.name}
                    </Link>
                  </li>
                </ul>
              )}
            </div>

            <div className="mega-showcase">
              <div className="mega-cards-row">
                {(items || []).map((p) => {
                  const isNew = isNewMegaProduct(p.createdAt);
                  return (
                    <Link
                      key={p.slug}
                      to={`/san-pham/${p.slug}`}
                      className="mega-product-card"
                      onClick={closeMenu}
                    >
                      <div className="mega-product-card-top">
                        {isNew && <span className="mega-new-badge">Mới</span>}
                      </div>
                      <div className="mega-product-thumb">
                        <ProductArt categorySlug={p.categorySlug} imageUrl={p.thumbnailUrl} alt={p.name} />
                      </div>
                      <span className="mega-product-title">{p.name}</span>
                    </Link>
                  );
                })}
                {!items &&
                  Array.from({ length: 5 }).map((_, i) => (
                    <span key={i} className="mega-skeleton" aria-hidden="true" />
                  ))}
                {items && items.length === 0 && (
                  <div className="mega-empty">Chưa có sản phẩm trong danh mục này.</div>
                )}
              </div>

              {activeTarget && (
                <div className="mega-bottom-bar">
                  <button
                    type="button"
                    className="mega-all-pill"
                    onClick={() => go(`/danh-muc/${activeTarget.slug}`)}
                  >
                    <span className="mega-all-icon" aria-hidden="true">⊞</span>
                    <span>Xem tất cả {activeTarget.name}</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
