import { useEffect, useState } from 'react';
import { ORDER_STATUS } from '../lib/format.js';
import Icon from '../components/ui/Icon.jsx';

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const today = (date = new Date()) => VN_DATE_FORMATTER.format(date);

export const monthStart = (date = new Date()) => `${today(date).slice(0, 7)}-01`;

export const STATUS_NAMES = Object.fromEntries(Object.entries(ORDER_STATUS).map(([key, value]) => [key, value.label]));

export const CATALOG_NAMES = { ACTIVE: 'Đang hiển thị', HIDDEN: 'Đang ẩn', DISCONTINUED: 'Ngừng kinh doanh' };

export const STOCK_NAMES = { OK: 'Còn hàng', LOW: 'Sắp hết', OUT: 'Hết hàng', INACTIVE: 'Không bán' };

export const MOVEMENT_NAMES = { INIT: 'Khởi tạo', ORDER: 'Đặt hàng', CANCEL: 'Hủy đơn', ADJUST: 'Điều chỉnh', COUNT: 'Kiểm kê' };

export function PageHeading({ eyebrow, title, description, onToggleFilter, filterOpen, children }) {
  return (
    <div className="admin-page-heading">
      <div>
        {eyebrow && <p className="admin-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="admin-muted">{description}</p>}
      </div>
      {(children || onToggleFilter) && (
        <div className="oc-heading-actions">
          {onToggleFilter && (
            <button
              type="button"
              className={`oc-btn-filter-mobile ${filterOpen ? 'active' : ''}`}
              onClick={onToggleFilter}
              title="Ẩn/hiện bộ lọc"
              aria-label="Ẩn/hiện bộ lọc"
              aria-expanded={Boolean(filterOpen)}
            >
              <Icon name="filter" size={15} />
            </button>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

export function FilterField({ label, htmlFor, children }) {
  return (
    <div className="oc-filter-group">
      {label && (
        <label className="oc-filter-label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
    </div>
  );
}

export function FilterCard({ title = 'Bộ lọc', open = false, onSubmit, onReset, children }) {
  const handleSubmit = (event) => {
    event.preventDefault();
    if (onSubmit) onSubmit();
  };
  return (
    <aside className={`oc-filter-sidebar ${open ? 'is-open' : ''}`} aria-label={title}>
      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="filter" size={14} />
            {title}
          </span>
        </div>
        <div className="oc-card-body">
          <form className="oc-filter-form" onSubmit={handleSubmit}>
            {children}
            <div className="oc-filter-actions">
              <button type="submit" className="oc-btn-filter" title="Áp dụng bộ lọc">
                <Icon name="filter" size={13} />
                <span>Lọc</span>
              </button>
              {onReset && (
                <button
                  type="button"
                  className="oc-btn-reset"
                  onClick={onReset}
                  title="Đặt lại bộ lọc"
                  aria-label="Đặt lại bộ lọc"
                >
                  <Icon name="filterReset" size={14} />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </aside>
  );
}

export function DataTable({ columns, rows, empty = 'Không có dữ liệu phù hợp.', title = 'Danh sách', footer = null }) {
  return (
    <div className="oc-card">
      <div className="oc-card-header">
        <span className="oc-card-header-title">
          <Icon name="list" size={15} />
          {title}
        </span>
      </div>
      <div className="oc-card-body" style={{ padding: '12px' }}>
        <div className="admin-table-wrap" style={{ border: 'none' }}>
          <table className="admin-table">
            <thead>
              <tr>
                {columns.map((column, i) => (
                  <th key={column || i} style={i === columns.length - 1 ? { textAlign: 'right' } : undefined}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row) => (
                  <tr key={row.key}>
                    {row.cells.map((cell, index) => (
                      <td key={`${row.key}-${index}`} style={index === row.cells.length - 1 ? { textAlign: 'right' } : undefined}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="admin-empty" colSpan={columns.length}>
                    <Icon name="box" size={28} style={{ display: 'block', margin: '0 auto 6px', color: '#adb5bd' }} />
                    {empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {footer && <div className="oc-card-table-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function Feedback({ error, success, onDismiss }) {
  const [hiddenMsg, setHiddenMsg] = useState('');

  useEffect(() => {
    setHiddenMsg('');
    if (!success) return undefined;
    const timer = window.setTimeout(() => {
      if (onDismiss) onDismiss();
      else setHiddenMsg(success);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [success, error]);

  const showError = Boolean(error && error !== hiddenMsg);
  const showSuccess = Boolean(success && success !== hiddenMsg);

  if (!showError && !showSuccess) return null;

  const dismiss = () => {
    if (onDismiss) onDismiss();
    else setHiddenMsg(error || success);
  };

  return (
    <div className="oc-alert-float" aria-live="polite">
      {showError && (
        <div className="admin-alert" role="alert">
          <span className="admin-alert-body">
            <Icon name="alertCircle" size={16} />
            <span>{error}</span>
          </span>
          <button type="button" aria-label="Đóng lỗi" onClick={dismiss}>
            ×
          </button>
        </div>
      )}
      {showSuccess && (
        <div className="admin-success" role="status">
          <span className="admin-success-body">
            <Icon name="checkCircle" size={16} />
            <span>{success}</span>
          </span>
          <button type="button" aria-label="Đóng thông báo" onClick={dismiss}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const run = async (action, message = '') => {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const result = await action();
      setSuccess(message);
      return { ok: true, data: result };
    } catch (e) {
      setError(e.message || 'Thao tác thất bại.');
      return { ok: false, data: null };
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, success, setError, setSuccess, run };
}
