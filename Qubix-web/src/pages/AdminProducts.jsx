import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import '../styles/admin.css';
import { api } from '../api/index.js';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { money } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorState, Field, Loading, Pagination } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback, FilterCard, FilterField, PageHeading } from './AdminShared.jsx';
import { flattenCategories, STATUS_LABEL } from './adminProductUtils.js';

const AdminSectionView = lazy(() => import('./AdminSections.jsx'));
const ProductEditor = lazy(() => import('./AdminProductEditor.jsx'));

export const ADMIN_NAV_GROUPS = [
  {
    title: 'TỔNG QUAN',
    items: [
      { key: 'dashboard', label: 'Bảng điều khiển', icon: 'grid' },
      { key: 'reports', label: 'Báo cáo', icon: 'chart' },
    ],
  },
  {
    title: 'BÁN HÀNG & KHO',
    items: [
      { key: 'orders', label: 'Đơn hàng', icon: 'orders' },
      { key: 'vouchers', label: 'Mã giảm giá', icon: 'tag' },
      { key: 'products', label: 'Sản phẩm', icon: 'products' },
      { key: 'categories', label: 'Danh mục', icon: 'tag' },
      { key: 'brands', label: 'Thương hiệu', icon: 'award' },
      { key: 'inventory', label: 'Tồn kho', icon: 'inventory' },
      { key: 'reviews', label: 'Đánh giá sản phẩm', icon: 'edit' },
    ],
  },
  {
    title: 'HỆ THỐNG',
    items: [
      { key: 'home-content', label: 'Nội dung trang chủ', icon: 'bulb' },
      { key: 'accounts', label: 'Tài khoản', icon: 'users' },
      { key: 'settings', label: 'Cài đặt cửa hàng', icon: 'lock' },
    ],
  },
];

const SECTION_TITLES = {
  dashboard: 'Bảng điều khiển',
  'home-content': 'Nội dung trang chủ',
  orders: 'Quản lý đơn hàng',
  vouchers: 'Quản lý mã giảm giá',
  products: 'Quản lý sản phẩm',
  categories: 'Danh mục sản phẩm',
  brands: 'Thương hiệu',
  inventory: 'Quản lý tồn kho',
  reviews: 'Đánh giá sản phẩm',
  accounts: 'Tài khoản người dùng',
  reports: 'Báo cáo thống kê',
  settings: 'Cài đặt cửa hàng',
};

const STOCK_LABEL = { OK: 'Còn hàng', LOW: 'Sắp hết', OUT: 'Hết hàng', INACTIVE: 'Không bán' };
function ProductLogin() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(form);
      if (user.role !== 'ADMIN') {
        setError('Tài khoản này không có quyền quản trị. Hãy đăng nhập bằng tài khoản ADMIN.');
      }
    } catch (err) {
      setError(err.message || 'Không thể đăng nhập.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-login-wrap">
      <form className="admin-login" onSubmit={submit}>
        <Link to="/" className="admin-back-link">
          <Icon name="arrowRight" size={14} style={{ transform: 'rotate(180deg)' }} /> Về cửa hàng
        </Link>
        <div className="admin-login-brand">
          <img src="/qubix-logo.png" alt="" className="admin-brand-logo-mark" />
          <div>
            <p className="admin-eyebrow" style={{ fontSize: '11px', margin: 0 }}>QUBIX ENTERPRISE</p>
            <h1 style={{ fontSize: '23px', margin: '2px 0 0' }}>Đăng nhập quản trị</h1>
          </div>
        </div>
        <p className="admin-muted">Hệ thống điều hành thương mại điện tử, kho vận và dữ liệu khách hàng Qubix.</p>
        {error && <div className="admin-alert" role="alert">{error}</div>}
        <Field label="Email quản trị" htmlFor="admin-email">
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            placeholder="admin@qubix.vn"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </Field>
        <Field label="Mật khẩu" htmlFor="admin-password">
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>
        <button className="primary admin-full-button" disabled={busy}>
          {busy ? 'Đang xác thực…' : 'Đăng nhập vào hệ thống'}
        </button>
      </form>
    </main>
  );
}

function AdminDenied() {
  const { user, logout } = useAuth();
  return (
    <main className="admin-login-wrap">
      <section className="admin-login">
        <Link to="/" className="admin-back-link">
          <Icon name="arrowRight" size={14} style={{ transform: 'rotate(180deg)' }} /> Về cửa hàng
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '16px' }}>
          <span className="admin-brand-mark" style={{ background: '#ef4444' }}>!</span>
          <div>
            <p className="admin-eyebrow" style={{ color: '#ef4444', margin: 0 }}>TỪ CHỐI TRUY CẬP</p>
            <h1 style={{ fontSize: '22px', margin: 0 }}>Không đủ thẩm quyền</h1>
          </div>
        </div>
        <p className="admin-muted" style={{ margin: '14px 0 24px' }}>
          Tài khoản <b>{user?.email}</b> (vai trò: <code>{user?.role}</code>) không được phân quyền truy cập trang quản trị này.
        </p>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <button type="button" className="primary" onClick={logout}>Đăng xuất tài khoản</button>
          <Link className="secondary admin-btn" to="/">Về cửa hàng</Link>
        </div>
      </section>
    </main>
  );
}

export function AdminShell({ user, logout, currentView, onViewChange, children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(ADMIN_NAV_GROUPS.map((g) => [g.title, true]))
  );

  const toggleGroup = (title) => {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const userInitial = user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'A';

  return (
    <div className="admin-shell">
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* OpenCart 4 Left Column (#column-left) */}
      <aside className={`admin-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-header">
          <Link to="/admin" className="admin-sidebar-brand" onClick={() => setMobileOpen(false)}>
            <img src="/qubix-logo.png" alt="" className="admin-brand-logo-mark" />
            <div className="admin-brand-title">
              <span className="admin-brand-name">QUBIX</span>
              <span className="admin-brand-badge">Quản trị</span>
            </div>
          </Link>
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Đóng thanh điều hướng"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="oc-nav-banner">
          <Icon name="menu" size={14} />
          <span>Điều hướng</span>
        </div>

        <nav className="admin-sidebar-nav" aria-label="Điều hướng quản trị">
          {ADMIN_NAV_GROUPS.map((group) => {
            const isExpanded = openGroups[group.title] !== false;
            const hasActive = group.items.some((item) => item.key === currentView);
            return (
              <div key={group.title} className="admin-nav-group">
                <button
                  type="button"
                  className={`admin-nav-group-trigger ${hasActive ? 'has-active' : ''}`}
                  aria-expanded={isExpanded}
                  onClick={() => toggleGroup(group.title)}
                >
                  <span className="admin-nav-group-trigger-left">
                    <Icon name={group.items[0]?.icon || 'grid'} size={15} />
                    <span>{group.title}</span>
                  </span>
                  <Icon
                    name={isExpanded ? 'chevronDown' : 'chevronRight'}
                    size={13}
                    className="admin-nav-chevron"
                  />
                </button>
                {isExpanded && (
                  <div className="admin-nav-submenu">
                    {group.items.map((item) => {
                      const isActive = currentView === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          className={`admin-nav-item is-sub ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            onViewChange(item.key);
                            setMobileOpen(false);
                          }}
                        >
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-card">
            <div className="admin-user-info">
              <span className="admin-avatar">{userInitial}</span>
              <div className="admin-user-meta">
                <span className="admin-user-name" title={user?.fullName || user?.email}>
                  {user?.fullName || 'Quản trị viên'}
                </span>
                <span className="admin-user-role">ADMIN</span>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Container (#content) */}
      <div className="admin-main">
        {/* OpenCart 4 Top Navbar (#header) */}
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu điều hướng"
            >
              <Icon name="menu" size={20} />
            </button>
            <div className="admin-breadcrumbs">
              <button
                type="button"
                className="admin-breadcrumb-root"
                onClick={() => onViewChange('dashboard')}
              >
                Trang chủ
              </button>
              <span className="sep">/</span>
              <strong>{SECTION_TITLES[currentView] || 'Quản trị'}</strong>
            </div>
          </div>

          <div className="admin-topbar-right">
            <Link to="/" className="oc-header-link" title="Xem cửa hàng Qubix">
              <Icon name="externalLink" size={14} />
              <span className="desktop-only">Xem cửa hàng</span>
            </Link>
            <button
              type="button"
              className="oc-header-link"
              onClick={logout}
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <Icon name="logout" size={15} />
              <span className="desktop-only">Đăng xuất</span>
            </button>
          </div>
        </header>

        {/* Dynamic Content Outlet */}
        {children}
      </div>
    </div>
  );
}

function AdminForcePasswordChange() {
  const { user, setUser, applySession, logout } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = 'Vui lòng nhập mật khẩu tạm hiện tại.';
    if (form.newPassword.length < 8) next.newPassword = 'Mật khẩu mới cần tối thiểu 8 ký tự.';
    if (form.confirm !== form.newPassword) next.confirm = 'Mật khẩu nhập lại chưa khớp.';
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const res = await api.me.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      if (res?.token && applySession) applySession(res);
      else setUser({ ...user, mustChangePassword: false });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setError(err.message || 'Không thể đổi mật khẩu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-login-wrap">
      <form className="admin-login" onSubmit={submit} noValidate>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginTop: '8px' }}>
          <span className="admin-brand-mark">N</span>
          <div>
            <p className="admin-eyebrow" style={{ fontSize: '11px', margin: 0 }}>BẢO MẬT QUẢN TRỊ</p>
            <h1 style={{ fontSize: '20px', margin: 0 }}>Đổi mật khẩu lần đầu</h1>
          </div>
        </div>
        <p className="admin-muted">
          Tài khoản <b>{user?.email}</b> đang dùng mật khẩu tạm. Vui lòng đặt mật khẩu mới để tiếp tục vào trang quản trị.
        </p>
        {error && <div className="admin-alert" role="alert">{error}</div>}
        <Field label="Mật khẩu tạm hiện tại" htmlFor="admin-cur-pw" error={errors.currentPassword}>
          <input
            id="admin-cur-pw"
            type="password"
            autoComplete="current-password"
            required
            value={form.currentPassword}
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
          />
        </Field>
        <Field label="Mật khẩu mới (tối thiểu 8 ký tự)" htmlFor="admin-new-pw" error={errors.newPassword}>
          <input
            id="admin-new-pw"
            type="password"
            autoComplete="new-password"
            required
            value={form.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          />
        </Field>
        <Field label="Nhập lại mật khẩu mới" htmlFor="admin-conf-pw" error={errors.confirm}>
          <input
            id="admin-conf-pw"
            type="password"
            autoComplete="new-password"
            required
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          />
        </Field>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button type="submit" className="primary admin-full-button" disabled={busy}>
            {busy ? 'Đang lưu…' : 'Cập nhật mật khẩu'}
          </button>
          <button type="button" className="secondary admin-btn" onClick={logout} disabled={busy}>
            Đăng xuất
          </button>
        </div>
      </form>
    </main>
  );
}

function AdminProductRoute() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  if (!user) return <ProductLogin />;
  if (user.role !== 'ADMIN') return <AdminDenied />;
  if (user.mustChangePassword) return <AdminForcePasswordChange />;
  return <AdminDashboard />;
}

function AdminDashboard() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const rawSection = location.pathname.replace(/^\/admin\/?/, '').split('/')[0] || 'dashboard';
  const view = SECTION_TITLES[rawSection] ? rawSection : 'dashboard';
  const setView = (next) => {
    const target = next === 'dashboard' ? '/admin' : `/admin/${next}`;
    if (location.pathname !== target) navigate(target);
  };
  const EMPTY_FILTER = { q: '', categoryId: '', brandId: '', stock: '', status: '' };
  const [draftFilter, setDraftFilter] = useState(EMPTY_FILTER);
  const [appliedFilter, setAppliedFilter] = useState(EMPTY_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [editorId, setEditorId] = useState(undefined);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const { data: categoryTree } = useAsync(
    () => (view === 'products' ? api.admin.categories() : Promise.resolve([])),
    [view]
  );
  const { data: brandsList } = useAsync(
    () => (view === 'products' ? api.admin.brands() : Promise.resolve([])),
    [view]
  );
  const flatCategories = useMemo(() => flattenCategories(categoryTree || []), [categoryTree]);

  const params = useMemo(
    () => ({
      q: appliedFilter.q.trim() || undefined,
      categoryId: appliedFilter.categoryId ? Number(appliedFilter.categoryId) : undefined,
      brandId: appliedFilter.brandId ? Number(appliedFilter.brandId) : undefined,
      stock: appliedFilter.stock || undefined,
      status: appliedFilter.status || undefined,
      page: page - 1,
      size: 12,
    }),
    [appliedFilter, page]
  );
  const { data, loading, error: loadError, reload } = useAsync(
    () => (view === 'products' ? api.admin.products(params) : Promise.resolve(null)),
    [view, JSON.stringify(params)],
    { keepPrevious: true }
  );

  const applyFilter = () => {
    setPage(1);
    setAppliedFilter({ ...draftFilter });
  };

  const resetFilter = () => {
    setDraftFilter(EMPTY_FILTER);
    setAppliedFilter(EMPTY_FILTER);
    setPage(1);
  };

  const mutateStatus = async (product) => {
    const target = product.status === 'ACTIVE' ? 'HIDDEN' : product.status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN';
    const action = target === 'ACTIVE' ? 'đưa sản phẩm lên cửa hàng' : 'đưa sản phẩm về bản nháp';
    if (!window.confirm(`Bạn có chắc muốn ${action} “${product.name}” không?`)) return;
    setError('');
    try {
      await api.admin.setProductStatus(product.id, target);
      setNotice(`Đã cập nhật trạng thái “${product.name}”.`);
      reload();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Xóa “${product.name}”? Nếu sản phẩm đã có đơn hàng hoặc lịch sử tồn kho, hệ thống sẽ không cho xóa; hãy ẩn sản phẩm thay thế.`)) return;
    setError('');
    try {
      await api.admin.deleteProduct(product.id);
      setNotice(`Đã xóa “${product.name}”.`);
      reload();
    } catch (err) {
      setError(err.message);
    }
  };

  if (view !== 'products') {
    return (
      <AdminShell user={user} logout={logout} currentView={view} onViewChange={setView}>
        <section className="admin-content">
          <Suspense fallback={<Loading label="Đang tải mục quản trị…" />}>
            <AdminSectionView section={view} onNavigate={setView} />
          </Suspense>
        </section>
      </AdminShell>
    );
  }

  return (
    <AdminShell user={user} logout={logout} currentView={view} onViewChange={setView}>
      <section className="admin-content" id="admin-products">
        {editorId !== undefined ? (
          <Suspense fallback={<Loading label="Đang tải trình chỉnh sửa sản phẩm…" />}>
            <ProductEditor
              key={editorId === null ? 'new-product' : editorId}
              productId={editorId}
              onClose={() => setEditorId(undefined)}
              onCreated={(id) => setEditorId(id)}
              onChanged={(text = 'Đã lưu thay đổi sản phẩm.') => { setNotice(text); reload(); }}
            />
          </Suspense>
        ) : (
          <>
        <PageHeading
          eyebrow="DANH MỤC CỬA HÀNG"
          title="Quản lý sản phẩm"
          description="Quản lý thông tin chi tiết, hình ảnh, phiên bản màu sắc, giá và trạng thái hiển thị."
          onToggleFilter={() => setFilterOpen((v) => !v)}
          filterOpen={filterOpen}
        >
          <button
            className="primary admin-btn"
            type="button"
            onClick={() => { setError(''); setNotice(''); setEditorId(null); }}
          >
            <Icon name="plus" size={16} /> Thêm sản phẩm mới
          </button>
        </PageHeading>

        <Feedback
          error={error}
          success={notice}
          onDismiss={() => {
            setError('');
            setNotice('');
          }}
        />
        {loadError && <ErrorState error={loadError} onRetry={reload} />}

        <div className="oc-list-layout">
          <div className="oc-list-main">
            {loading && !data ? (
              <Loading label="Đang tải danh sách sản phẩm…" />
            ) : data && (
              <div className="oc-card">
                <div className="oc-card-header">
                  <span className="oc-card-header-title">
                    <Icon name="list" size={15} />
                    Danh sách sản phẩm
                  </span>
                </div>
                <div className="oc-card-body" style={{ padding: '12px' }}>
                  <div className="admin-table-wrap" style={{ border: 'none' }}>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Sản phẩm</th>
                          <th>Danh mục / Thương hiệu</th>
                          <th>Giá từ</th>
                          <th>Tồn kho</th>
                          <th>Trạng thái</th>
                          <th style={{ textAlign: 'right' }}>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.content.map((product) => (
                          <tr key={product.id}>
                            <td>
                              <div className="admin-product-cell">
                                {product.thumbnailUrl ? (
                                  <img src={product.thumbnailUrl} alt="" />
                                ) : (
                                  <span className="admin-product-placeholder">
                                    <Icon name="box" size={22} />
                                  </span>
                                )}
                                <div>
                                  <b>{product.name}</b>
                                  <small>{product.slug}</small>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span style={{ fontWeight: 500 }}>{product.categoryName}</span>
                              <small className="admin-table-sub">{product.brandName}</small>
                            </td>
                            <td>
                              <b style={{ color: 'var(--admin-slate-900)' }}>
                                {product.minPrice == null ? '—' : money(product.minPrice)}
                              </b>
                            </td>
                            <td>
                              <span style={{ fontWeight: 600 }}>{product.totalStock}</span>
                              <small className="admin-table-sub">
                                <span
                                  style={{
                                    display: 'inline-block',
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    marginRight: 4,
                                    background:
                                      product.stockState === 'OK'
                                        ? 'var(--admin-success)'
                                        : product.stockState === 'LOW'
                                        ? 'var(--admin-warning)'
                                        : 'var(--admin-danger)',
                                  }}
                                />
                                {STOCK_LABEL[product.stockState] || product.stockState}
                              </small>
                            </td>
                            <td>
                              <span className={`admin-status status-${product.status?.toLowerCase()}`}>
                                {STATUS_LABEL[product.status] || product.status}
                              </span>
                            </td>
                            <td>
                              <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="admin-action oc-edit"
                                  onClick={() => { setError(''); setNotice(''); setEditorId(product.id); }}
                                  title="Chỉnh sửa sản phẩm"
                                >
                                  <Icon name="edit" size={13} />
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  className="admin-action"
                                  onClick={() => mutateStatus(product)}
                                  title={product.status === 'ACTIVE' ? 'Ẩn sản phẩm' : 'Đưa lên cửa hàng'}
                                >
                                  <Icon
                                    name={product.status === 'ACTIVE' ? 'eyeOff' : 'eye'}
                                    size={13}
                                  />
                                  {product.status === 'ACTIVE' ? 'Ẩn' : product.status === 'HIDDEN' ? 'Bán' : 'Khôi phục'}
                                </button>
                                <button
                                  type="button"
                                  className="admin-action danger"
                                  onClick={() => removeProduct(product)}
                                  aria-label={`Xóa ${product.name}`}
                                  title="Xóa sản phẩm"
                                >
                                  <Icon name="trash" size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {!data.content.length && (
                          <tr>
                            <td className="admin-empty" colSpan="6">
                              <Icon name="box" size={36} style={{ display: 'block', margin: '0 auto 8px', color: '#cbd5e1' }} />
                              Không tìm thấy sản phẩm nào phù hợp với bộ lọc hiện tại.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="oc-card-table-footer">
                    <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
                    <span className="oc-table-summary">
                      Tổng cộng <b>{data.totalElements}</b> sản phẩm {loading ? '· Đang cập nhật…' : ''}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <FilterCard open={filterOpen} onSubmit={applyFilter} onReset={resetFilter}>
            <FilterField label="Tên sản phẩm / Mã SKU" htmlFor="filter-product-q">
              <input
                id="filter-product-q"
                placeholder="Tên sản phẩm, slug hoặc SKU…"
                value={draftFilter.q}
                onChange={(e) => setDraftFilter({ ...draftFilter, q: e.target.value })}
              />
            </FilterField>
            <FilterField label="Danh mục" htmlFor="filter-product-cat">
              <select
                id="filter-product-cat"
                value={draftFilter.categoryId}
                onChange={(e) => setDraftFilter({ ...draftFilter, categoryId: e.target.value })}
              >
                <option value="">— Tất cả danh mục —</option>
                {flatCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.displayName || cat.name}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField label="Thương hiệu" htmlFor="filter-product-brand">
              <select
                id="filter-product-brand"
                value={draftFilter.brandId}
                onChange={(e) => setDraftFilter({ ...draftFilter, brandId: e.target.value })}
              >
                <option value="">— Tất cả thương hiệu —</option>
                {(brandsList || []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField label="Tình trạng tồn kho" htmlFor="filter-product-stock">
              <select
                id="filter-product-stock"
                value={draftFilter.stock}
                onChange={(e) => setDraftFilter({ ...draftFilter, stock: e.target.value })}
              >
                <option value="">— Tất cả tồn kho —</option>
                <option value="LOW">Sắp hết hàng</option>
                <option value="OUT">Đã hết hàng</option>
              </select>
            </FilterField>
            <FilterField label="Trạng thái" htmlFor="filter-product-status">
              <select
                id="filter-product-status"
                value={draftFilter.status}
                onChange={(e) => setDraftFilter({ ...draftFilter, status: e.target.value })}
              >
                <option value="">— Tất cả trạng thái —</option>
                <option value="ACTIVE">Đang bán</option>
                <option value="HIDDEN">Bản nháp</option>
                <option value="DISCONTINUED">Ngừng kinh doanh</option>
              </select>
            </FilterField>
          </FilterCard>
        </div>
          </>
        )}
      </section>
    </AdminShell>
  );
}









export default AdminProductRoute;
