import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { useAuth } from '../context/AuthContext.jsx';
import { money, formatDateTime } from '../lib/format.js';
import { ErrorState, Field, Loading, Pagination, StatusBadge } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { DataTable, Feedback, useAction } from './AdminShared.jsx';

function isRateLimited(user) {
  return Boolean(user?.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now());
}

const EMPTY_ACCOUNT_FILTER = { q: '', role: '', status: '' };

/** Modal xác nhận thao tác nhạy cảm (Khóa/Mở khóa & Đổi phân quyền) thay cho window.confirm(). */
function AccountConfirmModal({ modal, busy, onClose, onConfirm }) {
  if (!modal) return null;
  const isDanger = modal.tone === 'danger';
  return (
    <div className="qord-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="qacc-modal-title" onClick={onClose}>
      <div className="qord-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qord-modal-head">
          <h3 id="qacc-modal-title">{modal.title}</h3>
          <button type="button" className="qord-modal-close" aria-label="Đóng" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="qord-modal-body">
          <div className="qinv-modal-sku">
            <strong>{modal.user.fullName}</strong>
            <span>{modal.user.email}</span>
          </div>
          <p className="qord-modal-desc">{modal.message}</p>
          {modal.note && (
            <div className={`qinv-preview${isDanger ? ' is-error' : ''}`}>
              {modal.note}
            </div>
          )}
          <div className="qord-modal-foot">
            <button type="button" className="secondary admin-btn" disabled={busy} onClick={onClose}>
              Hủy bỏ
            </button>
            <button
              type="button"
              className={`admin-btn ${isDanger ? 'danger' : 'primary'}`}
              disabled={busy}
              onClick={onConfirm}
            >
              {busy ? 'Đang xử lý…' : modal.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Accounts() {
  const { user: currentUser } = useAuth();
  const [draftFilter, setDraftFilter] = useState(EMPTY_ACCOUNT_FILTER);
  const [appliedFilter, setAppliedFilter] = useState(EMPTY_ACCOUNT_FILTER);
  const [activeTab, setActiveTab] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const action = useAction();

  const params = useMemo(
    () => ({
      q: appliedFilter.q.trim() || undefined,
      role: appliedFilter.role || undefined,
      status: appliedFilter.status || undefined,
      page: page - 1,
      size: 12,
    }),
    [appliedFilter, page]
  );

  const { data, loading, error, reload } = useAsync(() => api.admin.users(params), [JSON.stringify(params), reloadKey], {
    keepPrevious: true,
  });

  const detail = useAsync(() => (selectedId ? api.admin.user(selectedId) : Promise.resolve(null)), [selectedId, reloadKey]);

  const applyFilter = (e) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilter({ ...draftFilter });
  };

  const resetFilter = () => {
    setDraftFilter(EMPTY_ACCOUNT_FILTER);
    setAppliedFilter(EMPTY_ACCOUNT_FILTER);
    setActiveTab('ALL');
    setPage(1);
  };

  const handleSelectTab = (tabItem) => {
    setActiveTab(tabItem.id);
    const next = {
      ...draftFilter,
      role: tabItem.role || '',
      status: tabItem.status || '',
    };
    setDraftFilter(next);
    setAppliedFilter(next);
    setPage(1);
  };

  const refresh = () => {
    reload();
    setReloadKey((v) => v + 1);
  };

  const askToggleLock = (user) => {
    const currentlyLocked = user.locked || isRateLimited(user);
    setConfirmModal({
      kind: 'LOCK',
      user,
      currentlyLocked,
      tone: currentlyLocked ? 'primary' : 'danger',
      title: currentlyLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản người dùng',
      message: currentlyLocked
        ? 'Bạn có chắc muốn mở khóa tài khoản này để người dùng có thể đăng nhập lại?'
        : 'Bạn có chắc muốn khóa tài khoản này?',
      note: currentlyLocked
        ? 'Số lần đăng nhập sai (nếu có) cũng sẽ được đặt lại về 0.'
        : 'Mọi phiên đăng nhập hiện tại (JWT) của tài khoản này sẽ bị vô hiệu hóa ngay lập tức.',
      confirmLabel: currentlyLocked ? 'Xác nhận mở khóa' : 'Xác nhận khóa',
    });
  };

  const askChangeRole = (user) => {
    const nextRole = user.role === 'ADMIN' ? 'CUSTOMER' : 'ADMIN';
    setConfirmModal({
      kind: 'ROLE',
      user,
      nextRole,
      tone: nextRole === 'ADMIN' ? 'primary' : 'danger',
      title: 'Thay đổi phân quyền tài khoản',
      message: `Chuyển phân quyền của tài khoản từ ${user.role} sang ${nextRole}?`,
      note:
        nextRole === 'ADMIN'
          ? 'Tài khoản sẽ có toàn quyền truy cập và quản trị hệ thống Qubix.'
          : 'Tài khoản sẽ bị thu hồi quyền quản trị và ngắt phiên Admin ngay lập tức.',
      confirmLabel: `Chuyển sang ${nextRole}`,
    });
  };

  const executeConfirm = async () => {
    if (!confirmModal) return;
    const { kind, user } = confirmModal;
    let result;
    if (kind === 'LOCK') {
      const verb = confirmModal.currentlyLocked ? 'mở khóa' : 'khóa';
      result = await action.run(
        () => (confirmModal.currentlyLocked ? api.admin.unlockUser(user.id) : api.admin.lockUser(user.id)),
        `Đã ${verb} tài khoản ${user.email}.`
      );
    } else if (kind === 'ROLE') {
      result = await action.run(
        () => api.admin.setUserRole(user.id, confirmModal.nextRole),
        `Đã cập nhật phân quyền tài khoản ${user.email} thành ${confirmModal.nextRole}.`
      );
    }
    if (result?.ok) {
      setConfirmModal(null);
      refresh();
    } else {
      setConfirmModal(null);
    }
  };

  const createAdmin = async (body) => {
    const result = await action.run(() => api.admin.createAdmin(body), 'Đã tạo tài khoản quản trị mới.');
    if (result.ok) {
      setCreating(false);
      refresh();
    }
  };

  if (creating) {
    return (
      <>
        <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />
        <CreateAdminForm busy={action.busy} onClose={() => setCreating(false)} onSave={createAdmin} />
      </>
    );
  }

  if (selectedId) {
    return (
      <>
        <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />
        <UserDetail
          detail={detail}
          currentUserId={currentUser?.id}
          busy={action.busy}
          onChangeRole={askChangeRole}
          onToggleLock={askToggleLock}
          onClose={() => setSelectedId(null)}
        />
        <AccountConfirmModal
          modal={confirmModal}
          busy={action.busy}
          onClose={() => setConfirmModal(null)}
          onConfirm={executeConfirm}
        />
      </>
    );
  }

  const quickTabs = [
    { id: 'ALL', label: 'Tất cả tài khoản', role: '', status: '' },
    { id: 'ADMIN', label: 'Quản trị viên (ADMIN)', role: 'ADMIN', status: '' },
    { id: 'CUSTOMER', label: 'Khách hàng', role: 'CUSTOMER', status: '' },
    { id: 'LOCKED', label: 'Đang bị khóa', role: '', status: 'LOCKED' },
  ];

  return (
    <div className="qdash qacc">
      {/* Header gọn + nút Tạo ADMIN */}
      <div className="qdash-header">
        <div>
          <span className="qrep-eyebrow">QUẢN TRỊ HỆ THỐNG</span>
          <h1>Tài khoản người dùng</h1>
          <p>Quản lý danh sách tài khoản, phân quyền (CUSTOMER / ADMIN), khóa/mở khóa tức thời và tạo tài khoản quản trị viên.</p>
        </div>
        <div className="qdash-header-actions">
          <button className="primary admin-btn" type="button" onClick={() => setCreating(true)}>
            <Icon name="plus" size={15} /> Tạo tài khoản ADMIN
          </button>
        </div>
      </div>

      <Feedback error={action.error || error?.message} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

      {/* Tab lọc nhanh */}
      <div className="oc-nav-tabs qrep-tabs">
        {quickTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={activeTab === t.id ? 'active' : ''}
            onClick={() => handleSelectTab(t)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Thanh bộ lọc ngang 100% chiều rộng */}
      <form className="qrep-filter-bar" onSubmit={applyFilter}>
        <div className="qrep-filter-controls">
          <label className="qrep-field qord-search-field">
            <span>Tìm họ tên / Email</span>
            <input
              id="filter-account-q"
              placeholder="Nhập họ tên hoặc email…"
              value={draftFilter.q}
              onChange={(e) => setDraftFilter({ ...draftFilter, q: e.target.value })}
            />
          </label>
          <label className="qrep-field">
            <span>Vai trò</span>
            <select
              id="filter-account-role"
              value={draftFilter.role}
              onChange={(e) => {
                setActiveTab('ALL');
                setDraftFilter({ ...draftFilter, role: e.target.value });
              }}
            >
              <option value="">Mọi vai trò</option>
              <option value="ADMIN">Quản trị viên (ADMIN)</option>
              <option value="CUSTOMER">Khách hàng (CUSTOMER)</option>
            </select>
          </label>
          <label className="qrep-field">
            <span>Trạng thái</span>
            <select
              id="filter-account-status"
              value={draftFilter.status}
              onChange={(e) => {
                setActiveTab('ALL');
                setDraftFilter({ ...draftFilter, status: e.target.value });
              }}
            >
              <option value="">Mọi trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="LOCKED">Đã khóa</option>
            </select>
          </label>
          <div className="qrep-filter-btns">
            <button type="submit" className="primary admin-btn">
              Lọc tài khoản
            </button>
            <button type="button" className="secondary admin-btn" onClick={resetFilter}>
              Đặt lại
            </button>
          </div>
        </div>
      </form>

      {/* Bảng tài khoản 100% chiều rộng */}
      <section className="qdash-card">
        <div className="qdash-card-head">
          <div>
            <h2>Danh sách tài khoản</h2>
            <p>Tài khoản đang đăng nhập được đánh dấu “Bạn” và bảo vệ khỏi thao tác tự khóa hoặc tự hạ quyền</p>
          </div>
          {data && <span className="qrep-total-chip">Tổng {data.totalElements} tài khoản</span>}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <Loading label="Đang tải danh sách tài khoản…" />
        ) : data?.content?.length ? (
          <>
            <div className="qdash-table-wrap">
              <table className="qdash-table">
                <thead>
                  <tr>
                    <th>Người dùng</th>
                    <th>Email &amp; Liên hệ</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Ngày tham gia</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((user) => {
                    const tempLocked = isRateLimited(user);
                    const isSelf = currentUser?.id != null && Number(user.id) === Number(currentUser.id);
                    const isAdmin = user.role === 'ADMIN';
                    return (
                      <tr key={user.id}>
                        <td>
                          <div className="qacc-user-cell">
                            <span className={`qacc-avatar${isAdmin ? ' is-admin' : ''}`}>
                              {user.fullName ? user.fullName.charAt(0).toUpperCase() : 'U'}
                            </span>
                            <div>
                              <div className="qacc-name-row">
                                <b>{user.fullName}</b>
                                {isSelf && <span className="qacc-self-badge">Bạn</span>}
                              </div>
                              {user.oauthProvider && (
                                <div className="qdash-stock-var">Liên kết: {user.oauthProvider}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ color: '#0f172a', fontWeight: 500 }}>{user.email}</div>
                          {user.phone && <div className="qdash-stock-var">{user.phone}</div>}
                        </td>
                        <td className="qord-nowrap">
                          <span className={`qacc-role-badge${isAdmin ? ' is-admin' : ''}`}>
                            {isAdmin ? 'Quản trị viên' : 'Khách hàng'}
                          </span>
                        </td>
                        <td>
                          <span className={`admin-status ${user.locked || tempLocked ? 'status-discontinued' : 'status-active'}`}>
                            {user.locked ? 'Đã khóa' : tempLocked ? 'Tạm khóa (ĐN sai)' : 'Hoạt động'}
                          </span>
                          {user.mustChangePassword && (
                            <div className="qdash-stock-var" style={{ color: '#b45309' }}>Cần đổi MK tạm</div>
                          )}
                          {!user.locked && user.failedAttempts > 0 && (
                            <div className="qdash-stock-var">Đăng nhập sai: {user.failedAttempts} lần</div>
                          )}
                        </td>
                        <td className="qord-nowrap">{formatDateTime(user.createdAt)}</td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <div className="qinv-row-btns">
                            <button
                              type="button"
                              className="qdash-mini-btn"
                              onClick={() => setSelectedId(user.id)}
                            >
                              Chi tiết
                            </button>
                            <button
                              type="button"
                              className="qdash-mini-btn"
                              disabled={action.busy || isSelf}
                              title={isSelf ? 'Không thể tự hạ quyền tài khoản đang đăng nhập' : `Chuyển sang ${isAdmin ? 'CUSTOMER' : 'ADMIN'}`}
                              onClick={() => askChangeRole(user)}
                            >
                              {isAdmin ? 'Hạ quyền' : 'Cấp ADMIN'}
                            </button>
                            <button
                              type="button"
                              className={`qdash-mini-btn${user.locked || tempLocked ? '' : ' is-danger'}`}
                              disabled={action.busy || isSelf}
                              title={isSelf ? 'Không thể tự khóa tài khoản đang đăng nhập' : undefined}
                              onClick={() => askToggleLock(user)}
                            >
                              {user.locked || tempLocked ? 'Mở khóa' : 'Khóa'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="oc-card-table-footer">
              <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
              <span className="oc-table-summary">
                Tổng cộng <b>{data.totalElements}</b> tài khoản
              </span>
            </div>
          </>
        ) : (
          <div className="qdash-empty-box">Không có tài khoản nào khớp với điều kiện lọc hiện tại.</div>
        )}
      </section>

      <AccountConfirmModal
        modal={confirmModal}
        busy={action.busy}
        onClose={() => setConfirmModal(null)}
        onConfirm={executeConfirm}
      />
    </div>
  );
}

function CreateAdminForm({ busy, onClose, onSave }) {
  const [form, setForm] = useState({ fullName: '', email: '', temporaryPassword: '' });
  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1>Tài khoản người dùng</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Tài khoản</button>
            <span>/</span>
            <span>Tạo tài khoản quản trị mới</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button type="submit" form="oc-create-admin-form" className="primary admin-btn" disabled={busy}>
            <Icon name="save" size={15} /> {busy ? 'Đang tạo…' : 'Lưu'}
          </button>
          <button type="button" className="secondary admin-btn" onClick={onClose} disabled={busy}>
            <Icon name="reply" size={15} /> Quay lại
          </button>
        </div>
      </div>

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            Tạo tài khoản quản trị mới
          </span>
        </div>
        <div className="oc-card-body">
          <p className="admin-muted" style={{ margin: '0 0 14px' }}>
            Tài khoản này có toàn quyền quản lý hệ thống. Người nhận sẽ phải đổi mật khẩu khi đăng nhập lần đầu.
          </p>
          <form
            id="oc-create-admin-form"
            className="oc-form-horizontal"
            onSubmit={(e) => {
              e.preventDefault();
              onSave({ ...form, fullName: form.fullName.trim(), email: form.email.trim() });
            }}
          >
            <Field label="Họ và tên *" htmlFor="admin-new-name">
              <input
                id="admin-new-name"
                required
                maxLength="120"
                placeholder="Ví dụ: Trần Quốc Tuấn"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
            </Field>
            <Field label="Email quản trị *" htmlFor="admin-new-email">
              <input
                id="admin-new-email"
                type="email"
                required
                placeholder="admin.tuan@qubix.vn"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <Field label="Mật khẩu tạm *" htmlFor="admin-new-password" hint="Tối thiểu 8 ký tự. Gửi mật khẩu này riêng cho quản trị viên mới.">
              <input
                id="admin-new-password"
                type="password"
                autoComplete="new-password"
                minLength="8"
                maxLength="72"
                required
                placeholder="••••••••"
                value={form.temporaryPassword}
                onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })}
              />
            </Field>
          </form>
        </div>
      </div>
    </div>
  );
}

function UserDetail({ detail, currentUserId, busy, onChangeRole, onToggleLock, onClose }) {
  const u = detail.data?.user;
  const orders = detail.data?.orders || [];
  const tempLocked = isRateLimited(u);
  const isSelf = u && currentUserId != null && Number(u.id) === Number(currentUserId);
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED');
  const totalSpent = completedOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1>Tài khoản người dùng</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Tài khoản</button>
            <span>/</span>
            <span>{u?.fullName || 'Hồ sơ tài khoản'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button type="button" className="secondary admin-btn" onClick={onClose}>
            <Icon name="reply" size={15} /> Quay lại
          </button>
        </div>
      </div>

      {detail.error && <ErrorState error={detail.error} onRetry={detail.reload} />}
      {detail.loading && !detail.data ? (
        <Loading label="Đang tải dữ liệu tài khoản…" />
      ) : (
        detail.data && (
          <>
            <div className="oc-card">
              <div className="oc-card-header">
                <span className="oc-card-header-title">
                  <Icon name="user" size={15} />
                  Hồ sơ tài khoản: {u.fullName} {isSelf && '(Bạn)'}
                </span>
              </div>
              <div className="oc-card-body">
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div>
                    <p style={{ margin: '0 0 6px', fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>
                      {u.email} · {u.phone || 'Chưa cập nhật SĐT'}
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
                      <span className={`qacc-role-badge${u.role === 'ADMIN' ? ' is-admin' : ''}`}>
                        {u.role === 'ADMIN' ? 'Quản trị viên (ADMIN)' : 'Khách hàng (CUSTOMER)'}
                      </span>
                      <span className={`admin-status ${u.locked || tempLocked ? 'status-discontinued' : 'status-active'}`}>
                        {u.locked ? 'Đang bị khóa' : tempLocked ? `Tạm khóa đến ${formatDateTime(u.lockedUntil)}` : 'Hoạt động'}
                      </span>
                      {u.oauthProvider && <span className="admin-pill-badge">Liên kết: {u.oauthProvider}</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="secondary admin-btn"
                      disabled={busy || isSelf}
                      title={isSelf ? 'Không thể tự hạ quyền tài khoản đang đăng nhập' : undefined}
                      onClick={() => onChangeRole(u)}
                    >
                      Chuyển sang {u.role === 'ADMIN' ? 'CUSTOMER' : 'ADMIN'}
                    </button>
                    <button
                      type="button"
                      className={`admin-btn ${u.locked || tempLocked ? 'secondary' : 'danger'}`}
                      disabled={busy || isSelf}
                      title={isSelf ? 'Không thể tự khóa tài khoản đang đăng nhập' : undefined}
                      onClick={() => onToggleLock(u)}
                    >
                      {u.locked || tempLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Mini-CRM tóm tắt mua hàng */}
            <div className="qdash-kpi-grid qrep-kpi-3" style={{ marginBottom: '16px' }}>
              <div className="qdash-kpi-card">
                <span className="qdash-kpi-label">Tổng số đơn gần đây</span>
                <strong className="qdash-kpi-value">{orders.length} đơn</strong>
              </div>
              <div className="qdash-kpi-card">
                <span className="qdash-kpi-label">Đơn đã hoàn thành</span>
                <strong className="qdash-kpi-value">{completedOrders.length} đơn</strong>
              </div>
              <div className="qdash-kpi-card">
                <span className="qdash-kpi-label">Tổng chi tiêu (hoàn thành)</span>
                <strong className="qdash-kpi-value" style={{ color: '#0284c7' }}>{money(totalSpent)}</strong>
              </div>
            </div>

            <DataTable
              title={`Đơn hàng gần đây (${orders.length})`}
              columns={['Mã đơn', 'Ngày đặt', 'Tổng thanh toán', 'Trạng thái']}
              rows={orders.map((order) => ({
                key: order.id,
                cells: [
                  <code>{order.code}</code>,
                  formatDateTime(order.createdAt),
                  <b>{money(order.totalAmount)}</b>,
                  <StatusBadge code={order.status} />,
                ],
              }))}
              empty="Tài khoản này chưa có đơn hàng nào."
            />
          </>
        )
      )}
    </div>
  );
}
