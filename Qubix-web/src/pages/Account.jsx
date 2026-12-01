import React, { useEffect, useState } from 'react';
import '../styles/flow.css';
import { api } from '../api/index.js';
import { Link, Navigate, NavLink, useLocation, useNavigate, useParams, useRoutes, useSearchParams } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { ORDER_STATUS, PAYMENT_METHOD, formatDateTime, money } from '../lib/format.js';
import { printOrderInvoice } from '../lib/invoice.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProductArt from '../components/art/ProductArt.jsx';
import { RATING_LABELS, ReviewModal, StarRating } from '../components/product/ProductReviews.jsx';
import { Breadcrumbs, EmptyState, ErrorState, Field, Loading, Pagination, StatusBadge } from '../components/ui/common.jsx';
import { AddressBook } from '../components/address/AddressBook.jsx';
import VietQrPaymentPanel from '../components/payment/VietQrPaymentPanel.jsx';

/* ---------------------------------- Hồ sơ ---------------------------------- */
function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: user?.fullName || '', phone: user?.phone || '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const ordersSummary = useAsync(() => api.orders.list({ page: 0, size: 5 }).catch(() => null), [user?.id]);
  const pendingReviews = useAsync(
    () => (api.reviews?.pending ? api.reviews.pending().catch(() => []) : Promise.resolve([])),
    [user?.id]
  );

  useEffect(() => {
    if (user) {
      setForm({ fullName: user.fullName || '', phone: user.phone || '' });
    }
  }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    const nextErr = {};
    if (!form.fullName.trim()) nextErr.fullName = 'Vui lòng nhập họ tên.';
    if (Object.keys(nextErr).length) {
      setErrors(nextErr);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const updated = await api.me.updateProfile({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
      });
      setUser(updated);
      toast('Đã cập nhật hồ sơ tài khoản');
    } catch (err) {
      setErrors(err.fieldErrors || {});
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const totalOrders = ordersSummary.data?.totalElements ?? 0;
  const pendingCount = (pendingReviews.data || []).length;

  return (
    <div className="account-profile-wrap">
      <div className="account-stats-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <Link to="/tai-khoan/don-hang" className="account-stat-card">
          <span className="account-stat-label">Đơn hàng đã đặt</span>
          <strong className="account-stat-value">{totalOrders}</strong>
          <small>Xem lịch sử mua hàng →</small>
        </Link>
        <Link to="/tai-khoan/danh-gia" className="account-stat-card highlight">
          <span className="account-stat-label">Chờ đánh giá</span>
          <strong className="account-stat-value">{pendingCount}</strong>
          <small>{pendingCount > 0 ? 'Đánh giá ngay sản phẩm đã mua →' : 'Đánh giá sản phẩm →'}</small>
        </Link>
      </div>

      <form className="panel-card" onSubmit={submit} noValidate>
        <div className="account-user-banner">
          <div className="account-avatar-large" aria-hidden="true">
            {(user?.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2>Hồ sơ của tôi</h2>
            <p className="account-user-sub">
              Quản lý thông tin hồ sơ để bảo mật tài khoản và nhận thông tin đơn hàng chính xác.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="span-2">
            <Field label="Email đăng nhập" htmlFor="pf-email" hint="Email dùng để đăng nhập và nhận thông báo đơn hàng, không thể thay đổi.">
              <input id="pf-email" value={user?.email || ''} disabled />
            </Field>
          </div>
          <Field label="Họ và tên *" htmlFor="pf-name" error={errors.fullName}>
            <input
              id="pf-name"
              placeholder="Nhập họ và tên của bạn"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </Field>
          <Field label="Số điện thoại" htmlFor="pf-phone" error={errors.phone} hint="Dùng để tự động điền nhanh khi đặt hàng.">
            <input
              id="pf-phone"
              inputMode="tel"
              placeholder="Ví dụ: 0901234567"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </Field>
        </div>
        <div className="btn-row" style={{ marginTop: '8px' }}>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
          <Link to="/tai-khoan/mat-khau" className="secondary">
            Đổi mật khẩu
          </Link>
        </div>
      </form>
    </div>
  );
}

/* --------------------------------- Địa chỉ (Tách riêng) --------------------------------- */
function Addresses() {
  return <AddressBook />;
}

/* --------------------------------- Đơn hàng -------------------------------- */
const STATUS_TABS = [['', 'Tất cả'], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label])];

function Orders() {
  const [sp, setSp] = useSearchParams();
  const status = sp.get('status') || '';
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const [reviewTarget, setReviewTarget] = useState(null);
  const { data, loading, error, reload } = useAsync(
    () => api.orders.list({ status: status || undefined, page: page - 1, size: 8 }),
    [status, page],
    { keepPrevious: true }
  );

  return (
    <section className="panel-card">
      <div className="panel-head">
        <h2>Đơn hàng của tôi</h2>
        <Link to="/tai-khoan/danh-gia" className="link-button" style={{ color: 'var(--orange)', fontWeight: 600 }}>
          ★ Quản lý đánh giá sản phẩm →
        </Link>
      </div>

      <div className="tabs" role="tablist">
        {STATUS_TABS.map(([k, label]) => (
          <button
            type="button"
            role="tab"
            aria-selected={status === k}
            key={k || 'all'}
            className={status === k ? 'active' : ''}
            onClick={() => setSp(() => new URLSearchParams(k ? { status: k } : {}))}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <Loading />}
      {data && !data.content.length && (
        <EmptyState
          title="Chưa có đơn hàng nào trong mục này"
          action={<Link className="primary" to="/san-pham">Khám phá sản phẩm</Link>}
        >
          Các đơn hàng bạn đặt sẽ được hiển thị và cập nhật trạng thái tại đây.
        </EmptyState>
      )}

      {data?.content.map((o) => {
        const isCompleted = o.status === 'COMPLETED';
        const unreviewedItems = isCompleted ? (o.items || []).filter((i) => !i.reviewed) : [];
        return (
          <article key={o.code} className="order-card-item">
            <div className="order-row">
              <div>
                <Link to={`/tai-khoan/don-hang/${encodeURIComponent(o.code)}`} className="order-code-link">
                  <b>#{o.code}</b>
                </Link>
                <small>{formatDateTime(o.createdAt)}</small>
                <p>
                  {o.items
                    .slice(0, 2)
                    .map((i) => `${i.productName} × ${i.quantity}`)
                    .join(', ')}
                  {o.items.length > 2 ? ` và ${o.items.length - 2} món khác` : ''}
                </p>
              </div>
              <div className="order-row-side">
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <StatusBadge code={o.status} />
                  <StatusBadge kind="payment" code={o.paymentStatus} />
                </div>
                <b>{money(o.totalAmount)}</b>
                <div className="order-row-actions">
                  {isCompleted && unreviewedItems.length > 0 && (
                    <button
                      type="button"
                      className="order-review-btn"
                      onClick={() => setReviewTarget({ item: unreviewedItems[0], orderCode: o.code })}
                    >
                      ★ Đánh giá ({unreviewedItems.length})
                    </button>
                  )}
                  {isCompleted && unreviewedItems.length === 0 && (o.items || []).length > 0 && (
                    <span className="order-reviewed-tag">✓ Đã đánh giá</span>
                  )}
                  <Link to={`/tai-khoan/don-hang/${encodeURIComponent(o.code)}`} className="link-button">
                    Xem chi tiết →
                  </Link>
                </div>
              </div>
            </div>
          </article>
        );
      })}

      {data && (
        <Pagination
          page={page}
          totalPages={data.totalPages}
          onChange={(n) =>
            setSp((p) => {
              p.set('page', String(n));
              return p;
            })
          }
        />
      )}

      {reviewTarget && (
        <ReviewModal
          item={reviewTarget.item}
          orderCode={reviewTarget.orderCode}
          onClose={() => setReviewTarget(null)}
          onSubmitted={reload}
        />
      )}
    </section>
  );
}

function OrderDetail() {
  const { code } = useParams();
  const toast = useToast();
  const { config } = useCatalog();
  const { data: order, loading, error, reload } = useAsync(() => api.orders.get(code), [code]);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [vnpayBusy, setVnpayBusy] = useState(false);
  const [reviewItem, setReviewItem] = useState(null);

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const canCancel = order.status === 'PENDING_CONFIRMATION';
  const isCompleted = order.status === 'COMPLETED';
  const transfer = order.paymentMethod === 'BANK_TRANSFER' && order.paymentStatus === 'UNPAID' && order.status !== 'CANCELLED';
  const vnpayPending = order.paymentMethod === 'VNPAY' && order.paymentStatus === 'UNPAID' && order.status !== 'CANCELLED';

  const payWithVnpay = async () => {
    if (!api.payments?.vnpay?.create) return;
    setVnpayBusy(true);
    try {
      const res = await api.payments.vnpay.create(order.code);
      if (res?.paymentUrl) window.location.assign(res.paymentUrl);
    } catch (err) {
      toast(err?.message || 'Không kết nối được cổng thanh toán VNPay.', 'error');
      setVnpayBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      await api.orders.cancel(order.code, reason.trim());
      toast('Đã hủy đơn hàng');
      setCancelling(false);
      reload();
    } catch (err) {
      toast(err.message, 'error');
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="order-detail">
      <Link className="link-button" to="/tai-khoan/don-hang">
        ← Quay lại danh sách đơn hàng
      </Link>
      <section className="panel-card">
        <div className="panel-head">
          <div>
            <h2>Đơn hàng #{order.code}</h2>
            <small>Đặt lúc {formatDateTime(order.createdAt)}</small>
          </div>
          <div className="order-row-side">
            <StatusBadge code={order.status} />
            <StatusBadge kind="payment" code={order.paymentStatus} />
            <button
              type="button"
              className="secondary"
              style={{ padding: '6px 12px', fontSize: '12px' }}
              onClick={() => printOrderInvoice(order, config)}
            >
              In hóa đơn
            </button>
          </div>
        </div>

        {transfer && (
          <div style={{ marginBottom: '16px' }}>
            <VietQrPaymentPanel
              order={order}
              bank={config?.bank}
              showOrderSummary={false}
              onStatusChange={(snap) => {
                if (snap?.paymentStatus === 'PAID') {
                  toast('Đơn hàng đã được xác nhận thanh toán thành công!');
                } else if (snap?.status === 'CANCELLED') {
                  toast('Đơn hàng đã chuyển sang trạng thái hủy.', 'error');
                }
                reload();
              }}
            />
          </div>
        )}

        {vnpayPending && (
          <div className="notice" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <b>Chờ thanh toán qua cổng VNPay ({money(order.totalAmount)}).</b>
              {order.paymentDeadline && <> Hạn thanh toán: <b>{formatDateTime(order.paymentDeadline)}</b>.</>}
            </div>
            <button type="button" className="primary" disabled={vnpayBusy} onClick={payWithVnpay}>
              {vnpayBusy ? 'Đang kết nối VNPay…' : 'Thanh toán ngay qua VNPay'}
            </button>
          </div>
        )}

        {isCompleted && (
          <div className="notice" style={{ background: '#eef8f0', color: '#1f7a3d' }}>
            <b>✓ Đơn hàng đã giao thành công.</b> Cảm ơn bạn đã mua sắm tại Qubix! Bạn có thể đánh giá từng sản phẩm bên dưới để chia sẻ trải nghiệm của mình.
          </div>
        )}

        {order.status === 'CANCELLED' && order.cancelReason && (
          <p className="notice">Lý do hủy: {order.cancelReason}</p>
        )}

        <div className="order-items">
          {order.items.map((i, idx) => (
            <div className="order-item" key={i.id || `${i.variantId}-${idx}`}>
              <div className="thumb">
                <ProductArt categorySlug={i.categorySlug} imageUrl={i.imageUrl} color="#c9ced6" alt="" />
              </div>
              <div>
                <Link to={`/san-pham/${i.productSlug}`}>
                  <b>{i.productName}</b>
                </Link>
                <p>
                  {i.variantName}
                  {i.sku ? ` · ${i.sku}` : ''}
                </p>
                {isCompleted && (
                  <div className="order-item-review-bar">
                    {i.reviewed ? (
                      <div className="order-item-reviewed-info">
                        <span className="order-reviewed-tag">✓ Đã đánh giá</span>
                        <StarRating value={i.reviewRating || 5} size={13} />
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => setReviewItem(i)}
                        >
                          Xem đánh giá của bạn
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="order-review-btn"
                        onClick={() => setReviewItem(i)}
                      >
                        ★ Đánh giá sản phẩm
                      </button>
                    )}
                  </div>
                )}
              </div>
              <span>
                {money(i.unitPrice)} × {i.quantity}
              </span>
              <b>{money(i.lineTotal)}</b>
            </div>
          ))}
        </div>

        <div className="sum-block">
          <div className="sum-row">
            <span>Tạm tính</span>
            <b>{money(order.subtotal)}</b>
          </div>
          {order.discountAmount > 0 && (
            <div className="sum-row" style={{ color: '#059669' }}>
              <span>Mã giảm giá{order.voucherCode ? ` (${order.voucherCode})` : ''}</span>
              <b>- {money(order.discountAmount)}</b>
            </div>
          )}
          <div className="sum-row">
            <span>Phí vận chuyển</span>
            <b>{order.shippingFee === 0 ? 'Miễn phí' : money(order.shippingFee)}</b>
          </div>
          <div className="sum-row total">
            <span>Tổng thanh toán</span>
            <b>{money(order.totalAmount)}</b>
          </div>
        </div>
      </section>

      <div className="two-col">
        <section className="panel-card">
          <h3>Địa chỉ nhận hàng</h3>
          <p>
            <b>{order.shippingAddress.fullName}</b> · {order.shippingAddress.phone}
            <br />
            {order.shippingAddress.addressLine}, {order.shippingAddress.ward}, {order.shippingAddress.province}
          </p>
          <h3>Phương thức thanh toán</h3>
          <p>{PAYMENT_METHOD[order.paymentMethod]}</p>
          {order.note && (
            <>
              <h3>Ghi chú của bạn</h3>
              <p>{order.note}</p>
            </>
          )}
        </section>
        <section className="panel-card">
          <h3>Tiến trình đơn hàng</h3>
          <ol className="timeline">
            {[...(order.history || [])].reverse().map((h, i) => (
              <li key={`${h.status}-${h.at}`} className={i === 0 ? 'now' : ''}>
                <b>{ORDER_STATUS[h.status]?.label || h.status}</b>
                <small>{formatDateTime(h.at)}</small>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {canCancel ? (
        <section className="panel-card">
          {!cancelling ? (
            <div className="panel-head">
              <p>Bạn có thể hủy đơn khi cửa hàng chưa xác nhận.</p>
              <button type="button" className="secondary danger" onClick={() => setCancelling(true)}>
                Hủy đơn hàng
              </button>
            </div>
          ) : (
            <div>
              <Field label="Lý do hủy (không bắt buộc)" htmlFor="cancel-reason">
                <textarea id="cancel-reason" rows="2" value={reason} onChange={(e) => setReason(e.target.value)} />
              </Field>
              <p className="hint">Sau khi hủy, số lượng sản phẩm trong đơn được trả lại kho.</p>
              <div className="btn-row">
                <button type="button" className="primary danger-fill" disabled={busy} onClick={cancel}>
                  {busy ? 'Đang hủy…' : 'Xác nhận hủy đơn'}
                </button>
                <button type="button" className="secondary" onClick={() => setCancelling(false)}>
                  Giữ đơn hàng
                </button>
              </div>
            </div>
          )}
        </section>
      ) : order.status !== 'CANCELLED' && order.status !== 'COMPLETED' ? (
        <p className="hint">
          Đơn đã được cửa hàng xác nhận nên không thể tự hủy. Cần hỗ trợ, vui lòng{' '}
          <Link to="/ho-tro#huy-don">liên hệ cửa hàng</Link>.
        </p>
      ) : null}

      {reviewItem && (
        <ReviewModal
          item={reviewItem}
          orderCode={order.code}
          onClose={() => setReviewItem(null)}
          onSubmitted={reload}
        />
      )}
    </div>
  );
}

/* ----------------------------- Đánh giá của tôi ---------------------------- */
function MyReviews() {
  const [tab, setTab] = useState('pending'); // 'pending' | 'history'
  const [reloadKey, setReloadKey] = useState(0);
  const [activeItem, setActiveItem] = useState(null);

  const pendingQuery = useAsync(
    () => (api.reviews?.pending ? api.reviews.pending() : Promise.resolve([])),
    [reloadKey]
  );
  const historyQuery = useAsync(
    () => (api.reviews?.mine ? api.reviews.mine() : Promise.resolve([])),
    [reloadKey]
  );

  const refresh = () => setReloadKey((k) => k + 1);
  const pendingList = pendingQuery.data || [];
  const historyList = historyQuery.data || [];

  return (
    <section className="panel-card">
      <div className="panel-head">
        <div>
          <h2>Đánh giá sản phẩm</h2>
          <p className="hint" style={{ marginTop: '4px' }}>
            Đánh giá các sản phẩm từ những đơn hàng đã hoàn thành để giúp cộng đồng mua sắm tốt hơn.
          </p>
        </div>
      </div>

      <div className="tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'pending'}
          className={tab === 'pending' ? 'active' : ''}
          onClick={() => setTab('pending')}
        >
          Chờ đánh giá ({pendingList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          className={tab === 'history' ? 'active' : ''}
          onClick={() => setTab('history')}
        >
          Đã đánh giá ({historyList.length})
        </button>
      </div>

      {tab === 'pending' ? (
        <>
          {pendingQuery.loading && <Loading />}
          {pendingQuery.error && <ErrorState error={pendingQuery.error} onRetry={refresh} />}
          {!pendingQuery.loading && !pendingList.length && (
            <EmptyState
              title="Bạn không có sản phẩm nào chờ đánh giá"
              action={<Link className="primary" to="/tai-khoan/don-hang">Xem đơn hàng của tôi</Link>}
            >
              Khi đơn hàng chuyển sang trạng thái Hoàn thành, sản phẩm sẽ xuất hiện tại đây để bạn đánh giá.
            </EmptyState>
          )}
          <div className="my-reviews-list">
            {pendingList.map((item) => (
              <article key={item.orderItemId} className="my-review-pending-card">
                <div className="thumb">
                  <ProductArt categorySlug={item.categorySlug} imageUrl={item.imageUrl} color="#c9ced6" alt="" />
                </div>
                <div className="my-review-pending-info">
                  <Link to={`/san-pham/${item.productSlug}`}>
                    <strong>{item.productName}</strong>
                  </Link>
                  <p>Phân loại hàng: {item.variantName || 'Tiêu chuẩn'} × {item.quantity}</p>
                  <small>
                    Đơn hàng <Link to={`/tai-khoan/don-hang/${encodeURIComponent(item.orderCode)}`}>#{item.orderCode}</Link>
                    {item.orderCompletedAt ? ` · Hoàn thành ${formatDateTime(item.orderCompletedAt)}` : ''}
                  </small>
                </div>
                <div className="my-review-pending-action">
                  <button
                    type="button"
                    className="primary"
                    onClick={() => setActiveItem(item)}
                  >
                    ★ Đánh giá ngay
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <>
          {historyQuery.loading && <Loading />}
          {historyQuery.error && <ErrorState error={historyQuery.error} onRetry={refresh} />}
          {!historyQuery.loading && !historyList.length && (
            <EmptyState
              title="Bạn chưa gửi đánh giá nào"
              action={
                pendingList.length > 0 ? (
                  <button type="button" className="primary" onClick={() => setTab('pending')}>
                    Đánh giá {pendingList.length} sản phẩm đã mua
                  </button>
                ) : null
              }
            >
              Các nhận xét và chấm sao của bạn về sản phẩm đã mua sẽ được lưu tại đây.
            </EmptyState>
          )}
          <div className="my-reviews-list">
            {historyList.map((rev) => (
              <article key={rev.id} className="my-review-history-card">
                <div className="my-review-history-head">
                  <div>
                    <Link to={`/san-pham/${rev.productSlug || ''}`}>
                      <strong>{rev.productName}</strong>
                    </Link>
                    {rev.variantName && <small> · Phân loại: {rev.variantName}</small>}
                  </div>
                  {rev.orderCode && (
                    <Link to={`/tai-khoan/don-hang/${encodeURIComponent(rev.orderCode)}`} className="order-code-chip">
                      Đơn #{rev.orderCode}
                    </Link>
                  )}
                </div>
                <div className="my-review-history-rating">
                  <StarRating value={rev.rating} size={15} />
                  <strong>{RATING_LABELS[rev.rating]}</strong>
                  <small>{formatDateTime(rev.createdAt)}</small>
                </div>
                {rev.comment && <p className="my-review-history-comment">{rev.comment}</p>}
                {rev.images?.length > 0 && (
                  <div className="review-gallery">
                    {rev.images.map((url, idx) => (
                      <img key={`${url}-${idx}`} src={url} alt="" className="my-review-history-img" />
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {activeItem && (
        <ReviewModal
          item={activeItem}
          orderCode={activeItem.orderCode}
          onClose={() => setActiveItem(null)}
          onSubmitted={refresh}
        />
      )}
    </section>
  );
}

/* ---------------------------------- Mật khẩu --------------------------------- */
function Password() {
  const toast = useToast();
  const { config } = useCatalog();
  const { applySession } = useAuth();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = 'Vui lòng nhập mật khẩu hiện tại.';
    if (form.newPassword.length < config.minPasswordLength) {
      next.newPassword = `Mật khẩu cần tối thiểu ${config.minPasswordLength} ký tự.`;
    }
    if (form.confirm !== form.newPassword) next.confirm = 'Mật khẩu nhập lại chưa khớp.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const res = await api.me.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      if (res?.token && applySession) applySession(res);
      toast('Đã đổi mật khẩu thành công. Các phiên đăng nhập cũ trên thiết bị khác đã được đăng xuất.');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="panel-card" onSubmit={submit} noValidate>
      <h2>Đổi mật khẩu</h2>
      <p className="hint" style={{ marginBottom: '16px' }}>
        Để bảo mật tài khoản, vui lòng không chia sẻ mật khẩu cho người khác.
      </p>
      <Field label="Mật khẩu hiện tại *" htmlFor="pw-cur" error={errors.currentPassword}>
        <input
          id="pw-cur"
          type="password"
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        />
      </Field>
      <Field
        label="Mật khẩu mới *"
        htmlFor="pw-new"
        error={errors.newPassword}
        hint={`Tối thiểu ${config.minPasswordLength} ký tự, khác mật khẩu hiện tại.`}
      >
        <input
          id="pw-new"
          type="password"
          autoComplete="new-password"
          value={form.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
        />
      </Field>
      <Field label="Nhập lại mật khẩu mới *" htmlFor="pw-conf" error={errors.confirm}>
        <input
          id="pw-conf"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
        />
      </Field>
      <button type="submit" className="primary" disabled={busy}>
        {busy ? 'Đang lưu…' : 'Cập nhật mật khẩu'}
      </button>
    </form>
  );
}

/* ----------------------------------- Khung ---------------------------------- */
export default function Account() {
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const view = useRoutes([
    { index: true, element: <Profile /> },
    { path: 'dia-chi', element: <Addresses /> },
    { path: 'don-hang', element: <Orders /> },
    { path: 'don-hang/:code', element: <OrderDetail /> },
    { path: 'danh-gia', element: <MyReviews /> },
    { path: 'mat-khau', element: <Password /> },
    { path: '*', element: <Navigate to="/tai-khoan" replace /> },
  ]);

  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/dang-nhap?redirect=${encodeURIComponent(location.pathname)}`} replace />;

  return (
    <main className="flow-page">
      <Breadcrumbs items={[{ label: 'Trang chủ', to: '/' }, { label: 'Tài khoản' }]} />
      <div className="account-layout">
        <aside className="account-nav" aria-label="Tài khoản">
          <p className="account-hello">
            Xin chào, <b>{user.fullName}</b>
          </p>
          <NavLink to="/tai-khoan" end>
            Hồ sơ
          </NavLink>
          <NavLink to="/tai-khoan/dia-chi">Sổ địa chỉ</NavLink>
          <NavLink to="/tai-khoan/don-hang">Đơn hàng</NavLink>
          <NavLink to="/tai-khoan/danh-gia">Đánh giá sản phẩm</NavLink>
          <NavLink to="/tai-khoan/mat-khau">Đổi mật khẩu</NavLink>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              logout();
              navigate('/');
            }}
          >
            Đăng xuất
          </button>
        </aside>
        <div className="account-content">{view}</div>
      </div>
    </main>
  );
}
