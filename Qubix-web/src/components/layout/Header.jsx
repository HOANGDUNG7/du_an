import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useCompare } from '../../context/CompareContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { useCatalog } from '../../context/CatalogContext.jsx';
import { money } from '../../lib/format.js';
import Navigation from './Navigation.jsx';

export function Logo() {
  const { config } = useCatalog();
  const brandName = config?.storeName || 'Qubix';
  const logoSrc = config?.logoUrl || '/qubix-logo.png';
  return (
    <Link to="/" className="logo-link" aria-label={`${brandName}, về trang chủ`}>
      <span className="logo" aria-hidden="true">
        <img src={logoSrc} alt="" className="logo-img" decoding="async" />
      </span>
      <span className="logo-word">{brandName}</span>
    </Link>
  );
}

export function AnnouncementBar() {
  const { config } = useCatalog();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(true);
  const hideOnCheckoutFlow =
    pathname === '/gio-hang' ||
    pathname === '/thanh-toan' ||
    pathname.startsWith('/dat-hang-thanh-cong');
  if (!open || hideOnCheckoutFlow) return null;
  return (
    <div className="announcement">
      Miễn phí vận chuyển cho đơn từ {money(config.freeShippingThreshold)}. Khám phá laptop và phụ kiện phù hợp với bạn.
      <button type="button" aria-label="Đóng thông báo" onClick={() => setOpen(false)}>
        ×
      </button>
    </div>
  );
}

export default function Header() {
  const { user } = useAuth();
  const { count } = useCart();
  const compare = useCompare();
  const compareCount = compare?.items?.length || 0;
  const { openPanel } = useUI();
  return (
    <header>
      <Logo />
      <Navigation />
      <div className="header-right">
        <Link className="text-link header-support-link" to="/so-sanh">
          SO SÁNH{compareCount > 0 ? ` (${compareCount})` : ''}
        </Link>
        <Link className="text-link header-support-link" to="/ho-tro">
          HỖ TRỢ
        </Link>
        <button
          type="button"
          className="icon-link header-icon-btn"
          onClick={() => openPanel('search')}
          aria-label="Tìm kiếm sản phẩm"
        >
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="4" width="13.5" height="13.5" rx="5.5" />
            <path d="m16.2 16.2 3.8 3.8" />
          </svg>
        </button>
        <button
          type="button"
          aria-label={`Giỏ hàng, ${count} sản phẩm`}
          className="icon-link header-icon-btn cart-icon"
          onClick={() => openPanel('cart')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 4h2.2l1.6 10.2a1.4 1.4 0 0 0 1.4 1.2h8.9a1.4 1.4 0 0 0 1.37-1.1L20 7H6" />
            <circle cx="9.2" cy="19.2" r="1.15" fill="currentColor" stroke="none" />
            <circle cx="16.8" cy="19.2" r="1.15" fill="currentColor" stroke="none" />
          </svg>
          {count > 0 && <b>{count}</b>}
        </button>
        <Link
          to={user ? '/tai-khoan' : '/dang-nhap'}
          aria-label={user ? `Tài khoản của ${user.fullName}` : 'Đăng nhập'}
          className="icon-link header-icon-btn"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="7.5" r="3.3" />
            <path d="M5.5 20v-1.6A4.9 4.9 0 0 1 10.4 13.5h3.2a4.9 4.9 0 0 1 4.9 4.9V20" />
          </svg>
          {user && <i className="user-dot" aria-hidden="true" />}
        </Link>
      </div>
    </header>
  );
}
