import React from 'react';
import { Link } from 'react-router-dom';
import { ORDER_STATUS, PAYMENT_STATUS, money, statusOf } from '../../lib/format.js';
import Icon from './Icon.jsx';

export function Breadcrumbs({ items }) {
  return (
    <nav className="breadcrumbs" aria-label="Đường dẫn">
      {items.map((item, i) => (
        <React.Fragment key={`${item.label}-${i}`}>
          {i > 0 && <span aria-hidden="true">/</span>}
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function StatusBadge({ kind = 'order', code }) {
  const s = statusOf(kind === 'order' ? ORDER_STATUS : PAYMENT_STATUS, code);
  return <span className={`badge badge-${s.tone}`}>{s.label}</span>;
}

export function Price({ price, listPrice, prefix }) {
  return (
    <span className="price-line">
      {prefix && <small>{prefix} </small>}
      <b>{money(price)}</b>
      {listPrice ? <del>{money(listPrice)}</del> : null}
    </span>
  );
}

export function Quantity({ value, min = 1, max = 99, onChange, label = 'sản phẩm', compact = false }) {
  return (
    <div className={`quantity${compact ? ' compact' : ''}`}>
      <button type="button" aria-label={`Giảm số lượng ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Icon name="minus" size={14} />
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" aria-label={`Tăng số lượng ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Icon name="plus" size={14} />
      </button>
    </div>
  );
}

export function Loading({ label = 'Đang tải…' }) {
  return (
    <div className="loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="empty-state" role="alert">
      <h2>{error?.status === 404 ? 'Không tìm thấy nội dung' : 'Chưa tải được dữ liệu'}</h2>
      <p>{error?.message || 'Đã có lỗi xảy ra.'}</p>
      {onRetry && (
        <button type="button" className="primary" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Field({ label, error, hint, children, htmlFor }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && !error && <small className="hint">{hint}</small>}
      {error && <small className="error" role="alert">{error}</small>}
    </div>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  const pages = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) pages.push(i);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  return (
    <nav className="pagination" aria-label="Phân trang">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Trang trước">
        <Icon name="chevronLeft" size={16} />
      </button>
      {pages.map((p, i) =>
        p === '…' ? (
          <span key={`gap-${i}`}>…</span>
        ) : (
          <button type="button" key={p} className={p === page ? 'active' : ''} aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)}>
            {p}
          </button>
        )
      )}
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Trang sau">
        <Icon name="chevronRight" size={16} />
      </button>
    </nav>
  );
}

// Dùng khi trang cần đăng nhập: chuyển tới /dang-nhap và quay lại sau khi đăng nhập xong.
export function LoginPrompt({ redirect }) {
  return (
    <EmptyState
      title="Vui lòng đăng nhập"
      action={
        <Link className="primary" to={`/dang-nhap?redirect=${encodeURIComponent(redirect)}`}>
          Đăng nhập
        </Link>
      }
    >
      Bạn cần đăng nhập để xem nội dung này.
    </EmptyState>
  );
}
