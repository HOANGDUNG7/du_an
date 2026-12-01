import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { money, formatDateTime, PAYMENT_STATUS, PAYMENT_METHOD } from '../lib/format.js';
import { printOrderInvoice } from '../lib/invoice.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { ErrorState, Loading, Pagination, StatusBadge } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { DataTable, Feedback, STATUS_NAMES, useAction } from './AdminShared.jsx';

const EMPTY_ORDER_FILTER = {
  q: '',
  status: '',
  paymentStatus: '',
  paymentMethod: '',
  from: '',
  to: '',
  sort: 'createdAt',
};

const PAYMENT_METHOD_SHORT = {
  COD: 'COD',
  BANK_TRANSFER: 'VietQR 24/7',
  VNPAY: 'VNPay',
};

const CANCEL_SUGGESTIONS = [
  'Khách hàng yêu cầu hủy đơn',
  'Không liên hệ được người nhận',
  'Hết hàng tại kho xuất',
  'Quá hạn thanh toán',
];

const CARRIER_SUGGESTIONS = ['GHN', 'GHTK', 'Viettel Post', 'J&T Express'];

/** Modal nhập liệu thay thế hoàn toàn window.prompt() khi xử lý đơn hàng. */
function OrderActionModal({ modal, busy, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [carrier, setCarrier] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [note, setNote] = useState('');

  if (!modal) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (modal.kind === 'CANCELLED') {
      if (!reason.trim()) return;
      onSubmit({ reason: reason.trim() });
    } else if (modal.kind === 'SHIPPING') {
      if (!carrier.trim() || !trackingCode.trim()) return;
      onSubmit({ carrier: carrier.trim(), trackingCode: trackingCode.trim() });
    } else {
      onSubmit({ note: note.trim() });
    }
  };

  return (
    <div className="qord-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="qord-modal-title" onClick={onClose}>
      <div className="qord-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qord-modal-head">
          <h3 id="qord-modal-title">{modal.title}</h3>
          <button type="button" className="qord-modal-close" aria-label="Đóng" onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="qord-modal-body">
          {modal.kind === 'CANCELLED' && (
            <>
              <p className="qord-modal-desc">
                Vui lòng nhập lý do hủy đơn <b>{modal.orderCode}</b>. Nếu đơn đã thanh toán trước, hệ thống sẽ tự tạo yêu cầu hoàn tiền.
              </p>
              <div className="qord-chips">
                {CANCEL_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`qord-chip${reason === item ? ' active' : ''}`}
                    onClick={() => setReason(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <label className="qord-field">
                <span>Lý do hủy đơn *</span>
                <textarea
                  rows="3"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Nhập lý do hủy đơn hàng…"
                  autoFocus
                />
              </label>
            </>
          )}

          {modal.kind === 'SHIPPING' && (
            <>
              <p className="qord-modal-desc">
                Nhập thông tin vận chuyển cho đơn <b>{modal.orderCode}</b> để chuyển sang trạng thái Đang giao.
              </p>
              <div className="qord-chips">
                {CARRIER_SUGGESTIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`qord-chip${carrier === item ? ' active' : ''}`}
                    onClick={() => setCarrier(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <label className="qord-field">
                <span>Đơn vị vận chuyển *</span>
                <input
                  type="text"
                  required
                  value={carrier}
                  onChange={(e) => setCarrier(e.target.value)}
                  placeholder="Ví dụ: GHN, Viettel Post…"
                  autoFocus
                />
              </label>
              <label className="qord-field">
                <span>Mã vận đơn *</span>
                <input
                  type="text"
                  required
                  value={trackingCode}
                  onChange={(e) => setTrackingCode(e.target.value)}
                  placeholder="Nhập mã vận đơn theo dõi…"
                />
              </label>
            </>
          )}

          {(modal.kind === 'CONFIRM_PAYMENT' || modal.kind === 'COMPLETE_REFUND') && (
            <>
              <p className="qord-modal-desc">{modal.description}</p>
              <label className="qord-field">
                <span>Ghi chú đối soát (không bắt buộc)</span>
                <textarea
                  rows="3"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ví dụ: Đã nhận chuyển khoản Vietcombank mã GD #…"
                  autoFocus
                />
              </label>
            </>
          )}

          <div className="qord-modal-foot">
            <button type="button" className="secondary admin-btn" disabled={busy} onClick={onClose}>
              Hủy bỏ
            </button>
            <button
              type="submit"
              className={`admin-btn ${modal.kind === 'CANCELLED' ? 'danger' : 'primary'}`}
              disabled={busy}
            >
              {busy ? 'Đang xử lý…' : modal.confirmLabel || 'Xác nhận'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Orders() {
  const { config } = useCatalog();
  const [draftFilter, setDraftFilter] = useState(EMPTY_ORDER_FILTER);
  const [appliedFilter, setAppliedFilter] = useState(EMPTY_ORDER_FILTER);
  const [activeTab, setActiveTab] = useState('ALL');
  const [group, setGroup] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [actionModal, setActionModal] = useState(null);
  const action = useAction();

  // Lấy số đếm nhanh cho các tab quy trình
  const summaryStats = useAsync(
    () => (api.admin.dashboard ? api.admin.dashboard('30d').catch(() => null) : Promise.resolve(null)),
    [reloadKey]
  );

  const params = useMemo(
    () => ({
      q: appliedFilter.q.trim() || undefined,
      status: appliedFilter.status || undefined,
      paymentStatus: appliedFilter.paymentStatus || undefined,
      paymentMethod: appliedFilter.paymentMethod || undefined,
      from: appliedFilter.from || undefined,
      to: appliedFilter.to || undefined,
      group: group || undefined,
      sort: appliedFilter.sort,
      page: page - 1,
      size: 10,
    }),
    [appliedFilter, group, page]
  );

  const { data, loading, error, reload } = useAsync(() => api.admin.orders(params), [JSON.stringify(params), reloadKey], {
    keepPrevious: true,
  });

  const detail = useAsync(() => (selectedId ? api.admin.order(selectedId) : Promise.resolve(null)), [selectedId, reloadKey]);

  const applyFilter = (e) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilter({ ...draftFilter });
  };

  const resetFilter = () => {
    setDraftFilter(EMPTY_ORDER_FILTER);
    setAppliedFilter(EMPTY_ORDER_FILTER);
    setActiveTab('ALL');
    setGroup('');
    setPage(1);
  };

  const refresh = () => {
    reload();
    setReloadKey((value) => value + 1);
  };

  const handleSelectTab = (tabItem) => {
    setActiveTab(tabItem.id);
    setGroup(tabItem.group || '');
    const nextFilter = {
      ...draftFilter,
      status: tabItem.status || '',
      sort: tabItem.group === 'BANK_AWAITING' || tabItem.group === 'OVERDUE' ? 'dueAt' : 'createdAt',
    };
    setDraftFilter(nextFilter);
    setAppliedFilter(nextFilter);
    setPage(1);
  };

  const startTransition = async (to) => {
    if (!detail.data) return;
    if (to === 'CANCELLED') {
      setActionModal({
        kind: 'CANCELLED',
        title: 'Hủy đơn hàng',
        orderCode: detail.data.code,
        confirmLabel: 'Xác nhận hủy đơn',
      });
      return;
    }
    if (to === 'SHIPPING') {
      setActionModal({
        kind: 'SHIPPING',
        title: 'Cập nhật thông tin giao hàng',
        orderCode: detail.data.code,
        confirmLabel: 'Chuyển sang Đang giao',
      });
      return;
    }
    const result = await action.run(
      () => api.admin.transitionOrder(selectedId, { to, expectedStatus: detail.data.status }),
      'Đã cập nhật trạng thái đơn hàng.'
    );
    if (result.ok) refresh();
  };

  const submitModal = async (payload) => {
    if (!actionModal || !detail.data) return;
    let result;
    if (actionModal.kind === 'CANCELLED') {
      result = await action.run(
        () =>
          api.admin.transitionOrder(selectedId, {
            to: 'CANCELLED',
            expectedStatus: detail.data.status,
            reason: payload.reason,
          }),
        'Đã hủy đơn hàng.'
      );
    } else if (actionModal.kind === 'SHIPPING') {
      result = await action.run(
        () =>
          api.admin.transitionOrder(selectedId, {
            to: 'SHIPPING',
            expectedStatus: detail.data.status,
            carrier: payload.carrier,
            trackingCode: payload.trackingCode,
          }),
        'Đã chuyển đơn sang trạng thái Đang giao.'
      );
    } else if (actionModal.kind === 'CONFIRM_PAYMENT') {
      result = await action.run(
        () => api.admin.confirmPayment(selectedId, payload.note),
        'Đã xác nhận thanh toán.'
      );
    } else if (actionModal.kind === 'COMPLETE_REFUND') {
      result = await action.run(
        () => api.admin.completeRefund(selectedId, payload.note),
        'Đã ghi nhận hoàn tiền cho khách.'
      );
    }
    if (result?.ok) {
      setActionModal(null);
      refresh();
    }
  };

  const cards = summaryStats.data?.cards;
  const processTabs = [
    { id: 'ALL', label: 'Tất cả đơn', group: '', status: '' },
    { id: 'PENDING', label: 'Chờ xác nhận', group: '', status: 'PENDING_CONFIRMATION', count: cards?.pendingOrders, tone: 'warning' },
    { id: 'PACKING', label: 'Đóng gói', group: '', status: 'PACKING' },
    { id: 'SHIPPING', label: 'Đang giao', group: '', status: 'SHIPPING' },
    { id: 'BANK_AWAITING', label: 'Chờ thanh toán', group: 'BANK_AWAITING', status: '', count: cards?.bankAwaiting, tone: 'info' },
    { id: 'OVERDUE', label: 'Quá hạn thanh toán', group: 'OVERDUE', status: '', count: cards?.bankOverdue, tone: 'danger' },
    { id: 'REFUND_PENDING', label: 'Hoàn tiền chờ xử lý', group: 'REFUND_PENDING', status: '', count: cards?.refundPending, tone: 'danger' },
  ];

  if (selectedId) {
    return (
      <div className="oc-page-form">
        <div className="oc-form-header">
          <div className="oc-form-header-left">
            <h1 id="admin-order-title">Đơn hàng {detail.data?.code || ''}</h1>
            <div className="oc-form-breadcrumb">
              <button type="button" onClick={() => setSelectedId(null)}>Đơn hàng</button>
              <span>/</span>
              <span>Chi tiết đơn hàng</span>
            </div>
          </div>
          <div className="oc-form-toolbar">
            {detail.data && (
              <button
                className="primary admin-btn"
                type="button"
                onClick={() => printOrderInvoice(detail.data, config)}
              >
                In hóa đơn
              </button>
            )}
            <button className="secondary admin-btn" type="button" onClick={() => setSelectedId(null)}>
              <Icon name="reply" size={15} /> Quay lại
            </button>
          </div>
        </div>

        {detail.error && <ErrorState error={detail.error} onRetry={detail.reload} />}
        {detail.loading && !detail.data ? (
          <Loading label="Đang tải chi tiết đơn hàng…" />
        ) : (
          detail.data && (
            <>
              <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

              <section className="oc-card">
                <div className="oc-card-header">
                  <span className="oc-card-header-title">
                    <Icon name="orders" size={15} />
                    Thông tin đơn hàng &amp; Trạng thái xử lý
                  </span>
                </div>
                <div className="oc-card-body">
                  <div className="admin-order-actions">
                    <StatusBadge code={detail.data.status} />
                    <StatusBadge kind="payment" code={detail.data.paymentStatus} />

                    {detail.data.allowedTransitions.map((state) => (
                      <button
                        key={state}
                        className={`admin-btn ${state === 'CANCELLED' ? 'danger' : 'primary'}`}
                        type="button"
                        disabled={action.busy}
                        onClick={() => startTransition(state)}
                      >
                        {state === 'CANCELLED' ? 'Hủy đơn hàng' : `Chuyển sang: ${STATUS_NAMES[state] || state}`}
                      </button>
                    ))}

                    {detail.data.paymentMethod === 'BANK_TRANSFER' &&
                      detail.data.paymentStatus === 'UNPAID' &&
                      ['PENDING_CONFIRMATION', 'CONFIRMED'].includes(detail.data.status) && (
                        <button
                          className="secondary admin-btn"
                          type="button"
                          disabled={action.busy}
                          onClick={() =>
                            setActionModal({
                              kind: 'CONFIRM_PAYMENT',
                              title: 'Xác nhận đã nhận tiền chuyển khoản',
                              description: `Xác nhận đã nhận đủ ${money(detail.data.totalAmount)} cho đơn hàng ${detail.data.code}.`,
                              confirmLabel: 'Xác nhận đã nhận tiền',
                            })
                          }
                        >
                          ✓ Xác nhận đã nhận tiền CK
                        </button>
                      )}

                    {detail.data.refund?.status === 'PENDING' && (
                      <button
                        className="secondary admin-btn"
                        type="button"
                        disabled={action.busy}
                        onClick={() =>
                          setActionModal({
                            kind: 'COMPLETE_REFUND',
                            title: 'Xác nhận hoàn tiền cho khách',
                            description: `Xác nhận đã hoàn trả ${money(detail.data.refund.amount)} cho đơn hàng ${detail.data.code}.`,
                            confirmLabel: 'Xác nhận đã hoàn tiền',
                          })
                        }
                      >
                        ✓ Xác nhận hoàn tiền cho khách
                      </button>
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginTop: '14px' }}>
                    <div>
                      <p style={{ margin: '0 0 4px', fontSize: '11px', fontWeight: 600, color: '#64748b' }}>KHÁCH HÀNG</p>
                      <p style={{ margin: 0, fontWeight: 600 }}>{detail.data.customerName}</p>
                      <p className="admin-muted" style={{ margin: '2px 0' }}>{detail.data.customerEmail}</p>
                      <p className="admin-muted" style={{ margin: '2px 0' }}>{detail.data.shippingAddress?.phone}</p>
                    </div>
                    <div>
                      <p style={{ margin: '0 0 4px', fontSize: '11px', fontWeight: 600, color: '#64748b' }}>ĐỊA CHỈ NHẬN HÀNG</p>
                      <p style={{ margin: 0, fontWeight: 600 }}>{detail.data.shippingAddress?.fullName}</p>
                      <p className="admin-muted" style={{ margin: '2px 0' }}>
                        {[detail.data.shippingAddress?.addressLine, detail.data.shippingAddress?.ward, detail.data.shippingAddress?.district, detail.data.shippingAddress?.province].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </div>

                  {detail.data.customerNote && (
                    <div style={{ marginTop: '14px', padding: '10px 14px', background: 'var(--admin-slate-50)', border: '1px solid var(--admin-slate-200)' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#64748b' }}>Ghi chú của khách: </span>
                      <span style={{ fontSize: '13px', color: 'var(--admin-slate-800)' }}>{detail.data.customerNote}</span>
                    </div>
                  )}
                </div>
              </section>

              <DataTable
                title="Danh sách sản phẩm trong đơn"
                columns={['SKU', 'Sản phẩm / Phiên bản', 'Đơn giá', 'SL', 'Thành tiền']}
                rows={detail.data.items.map((item, index) => ({
                  key: `${item.variantId}-${index}`,
                  cells: [
                    <code>{item.sku}</code>,
                    <span>
                      <b>{item.productName}</b> · {item.variantName}
                    </span>,
                    money(item.unitPrice),
                    <b>{item.quantity}</b>,
                    <b>{money(item.lineTotal)}</b>,
                  ],
                }))}
              />
              <div className="oc-card">
                <div className="oc-card-body">
                  <div className="admin-order-total" style={{ marginTop: 0 }}>
                    Tiền hàng: {money(detail.data.subtotal)}
                    {detail.data.discountAmount > 0 && (
                      <>
                        <br />
                        <span style={{ color: '#059669' }}>
                          Mã giảm giá ({detail.data.voucherCode}): -{money(detail.data.discountAmount)}
                        </span>
                      </>
                    )}
                    <br />
                    Phí vận chuyển: {money(detail.data.shippingFee)}
                    <br />
                    <span style={{ fontSize: '15px' }}>
                      Tổng thanh toán: <b>{money(detail.data.totalAmount)}</b>
                    </span>
                  </div>
                </div>
              </div>

              <section className="oc-card">
                <div className="oc-card-header">
                  <span className="oc-card-header-title">
                    <Icon name="truck" size={15} />
                    Thanh toán &amp; Giao hàng
                  </span>
                </div>
                <div className="oc-card-body">
                  <p style={{ margin: '0 0 6px' }}>
                    <b>Phương thức:</b> {PAYMENT_METHOD[detail.data.paymentMethod] || detail.data.paymentMethod}
                    {detail.data.paymentDueAt && <> · Hạn thanh toán: {formatDateTime(detail.data.paymentDueAt)}</>}
                  </p>
                  <p style={{ margin: '0 0 6px' }}>
                    <b>Đơn vị giao hàng:</b> {detail.data.carrier || 'Chưa cập nhật'} · <b>Mã vận đơn:</b>{' '}
                    {detail.data.trackingCode ? <code>{detail.data.trackingCode}</code> : 'Chưa có'}
                  </p>
                  {detail.data.refund && (
                    <p style={{ margin: '0 0 10px', color: 'var(--admin-warning-text)' }}>
                      <b>Hoàn tiền:</b> {money(detail.data.refund.amount)} · Trạng thái: {detail.data.refund.status}
                    </p>
                  )}
                  {(detail.data.paymentEvents || []).length > 0 && (
                    <div style={{ marginTop: '10px', borderTop: '1px solid var(--admin-slate-100)', paddingTop: '10px' }}>
                      <p style={{ margin: '0 0 6px', fontSize: '12px', fontWeight: 700, color: 'var(--admin-slate-600)' }}>
                        Lịch sử thanh toán &amp; hoàn tiền
                      </p>
                      {detail.data.paymentEvents.map((ev, idx) => (
                        <div className="admin-history-row" key={`${ev.at}-${idx}`}>
                          <b>{ev.type}</b>
                          {ev.note ? ` — ${ev.note}` : ''}
                          <small>
                            {formatDateTime(ev.at)} · Thực hiện: {ev.actorName || 'Hệ thống'}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              <section className="oc-card">
                <div className="oc-card-header">
                  <span className="oc-card-header-title">
                    <Icon name="list" size={15} />
                    Lịch sử xử lý đơn
                  </span>
                </div>
                <div className="oc-card-body">
                  {detail.data.history.length ? (
                    detail.data.history.map((item, index) => (
                      <div className="admin-history-row" key={`${item.at}-${index}`}>
                        <b>
                          {item.from ? `${STATUS_NAMES[item.from] || item.from} → ` : ''}
                          {STATUS_NAMES[item.to] || item.to}
                        </b>
                        <small>
                          {formatDateTime(item.at)} · Thực hiện: {item.actorName}
                          {item.note ? ` · Ghi chú: ${item.note}` : ''}
                        </small>
                      </div>
                    ))
                  ) : (
                    <p className="admin-muted">Chưa có lịch sử trạng thái.</p>
                  )}
                </div>
              </section>

              <OrderNotes order={detail.data} onAdded={refresh} />
            </>
          )
        )}

        <OrderActionModal
          modal={actionModal}
          busy={action.busy}
          onClose={() => setActionModal(null)}
          onSubmit={submitModal}
        />
      </div>
    );
  }

  return (
    <div className="qdash qord">
      <div className="qdash-header">
        <div>
          <span className="qrep-eyebrow">VẬN HÀNH &amp; BÁN HÀNG</span>
          <h1>Quản lý đơn hàng</h1>
          <p>Theo dõi toàn bộ đơn hàng, duyệt đơn, đối soát chuyển khoản/VNPay, giao hàng và hoàn tiền.</p>
        </div>
      </div>

      <Feedback error={action.error || error?.message} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

      {/* Tầng 1: Tab quy trình có badge đếm */}
      <div className="oc-nav-tabs qrep-tabs">
        {processTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            className={activeTab === t.id ? 'active' : ''}
            onClick={() => handleSelectTab(t)}
          >
            <span>{t.label}</span>
            {t.count > 0 && <span className={`qord-tab-badge tone-${t.tone}`}>{t.count}</span>}
          </button>
        ))}
      </div>

      {/* Tầng 2: Thanh bộ lọc ngang 100% chiều rộng */}
      <form className="qrep-filter-bar" onSubmit={applyFilter}>
        <div className="qrep-filter-controls">
          <label className="qrep-field qord-search-field">
            <span>Tìm đơn / Khách hàng</span>
            <input
              id="filter-order-q"
              placeholder="Mã đơn, tên, SĐT, email…"
              value={draftFilter.q}
              onChange={(e) => setDraftFilter({ ...draftFilter, q: e.target.value })}
            />
          </label>
          <label className="qrep-field">
            <span>Trạng thái đơn</span>
            <select
              id="filter-order-status"
              value={draftFilter.status}
              onChange={(e) => {
                setActiveTab('ALL');
                setGroup('');
                setDraftFilter({ ...draftFilter, status: e.target.value });
              }}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(STATUS_NAMES).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="qrep-field">
            <span>Thanh toán</span>
            <select
              id="filter-order-pay-method"
              value={draftFilter.paymentMethod}
              onChange={(e) => setDraftFilter({ ...draftFilter, paymentMethod: e.target.value })}
            >
              <option value="">Tất cả hình thức</option>
              {Object.entries(PAYMENT_METHOD).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="qrep-field">
            <span>TT Thanh toán</span>
            <select
              id="filter-order-pay-status"
              value={draftFilter.paymentStatus}
              onChange={(e) => setDraftFilter({ ...draftFilter, paymentStatus: e.target.value })}
            >
              <option value="">Tất cả</option>
              {Object.entries(PAYMENT_STATUS).map(([key, value]) => (
                <option key={key} value={key}>
                  {value.label}
                </option>
              ))}
            </select>
          </label>
          <label className="qrep-field qord-date-field">
            <span>Từ ngày</span>
            <input
              id="filter-order-from"
              type="date"
              value={draftFilter.from}
              onChange={(e) => setDraftFilter({ ...draftFilter, from: e.target.value })}
            />
          </label>
          <label className="qrep-field qord-date-field">
            <span>Đến ngày</span>
            <input
              id="filter-order-to"
              type="date"
              value={draftFilter.to}
              onChange={(e) => setDraftFilter({ ...draftFilter, to: e.target.value })}
            />
          </label>
          <label className="qrep-field">
            <span>Sắp xếp</span>
            <select
              id="filter-order-sort"
              value={draftFilter.sort}
              onChange={(e) => setDraftFilter({ ...draftFilter, sort: e.target.value })}
            >
              <option value="createdAt">Đặt gần nhất</option>
              <option value="dueAt">Hạn thanh toán gần nhất</option>
            </select>
          </label>
          <div className="qrep-filter-btns">
            <button type="submit" className="primary admin-btn">
              Lọc đơn
            </button>
            <button type="button" className="secondary admin-btn" onClick={resetFilter}>
              Đặt lại
            </button>
          </div>
        </div>
      </form>

      {/* Tầng 3: Bảng đơn hàng 100% width — 7 cột gọn, 0 gãy dòng */}
      <section className="qdash-card">
        <div className="qdash-card-head">
          <div>
            <h2>Danh sách đơn hàng</h2>
            <p>Nhấp vào mã đơn hoặc nút Chi tiết để xử lý quy trình và in hóa đơn</p>
          </div>
          {data && <span className="qrep-total-chip">Tổng {data.totalElements} đơn hàng</span>}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <Loading label="Đang tải danh sách đơn hàng…" />
        ) : data?.content?.length ? (
          <>
            <div className="qdash-table-wrap">
              <table className="qdash-table qord-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Khách hàng</th>
                    <th>Ngày đặt</th>
                    <th style={{ textAlign: 'right' }}>Tổng tiền</th>
                    <th>Thanh toán</th>
                    <th>Trạng thái</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {data.content.map((order) => {
                    const showDue =
                      order.paymentDueAt &&
                      order.paymentStatus === 'UNPAID' &&
                      order.status !== 'CANCELLED' &&
                      order.status !== 'COMPLETED';
                    return (
                      <tr key={order.id}>
                        <td className="qord-nowrap">
                          <button
                            type="button"
                            className="qord-code-link"
                            onClick={() => setSelectedId(order.id)}
                          >
                            {order.code}
                          </button>
                        </td>
                        <td>
                          <div className="qdash-stock-name">{order.customerName}</div>
                          <div className="qdash-stock-var">
                            {order.phone} · {order.email}
                          </div>
                        </td>
                        <td className="qord-nowrap">{formatDateTime(order.createdAt)}</td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <strong>{money(order.totalAmount)}</strong>
                        </td>
                        <td>
                          <div className="qord-pay-cell">
                            <span className={`qord-method-pill method-${(order.paymentMethod || '').toLowerCase()}`}>
                              {PAYMENT_METHOD_SHORT[order.paymentMethod] || order.paymentMethod}
                            </span>
                            <StatusBadge kind="payment" code={order.paymentStatus} />
                          </div>
                          {showDue && (
                            <div className={`qord-due-note${order.dueState === 'OVERDUE' ? ' is-overdue' : ''}`}>
                              {order.dueState === 'OVERDUE' ? 'Quá hạn: ' : 'Hạn TT: '}
                              {formatDateTime(order.paymentDueAt)}
                            </div>
                          )}
                        </td>
                        <td className="qord-nowrap">
                          <StatusBadge code={order.status} />
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="qdash-mini-btn"
                            onClick={() => setSelectedId(order.id)}
                            title="Xem chi tiết đơn hàng"
                          >
                            Chi tiết →
                          </button>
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
                Tổng cộng <b>{data.totalElements}</b> đơn hàng
              </span>
            </div>
          </>
        ) : (
          <div className="qdash-empty-box">Không có đơn hàng nào khớp với bộ lọc hiện tại.</div>
        )}
      </section>
    </div>
  );
}

function OrderNotes({ order, onAdded }) {
  const [note, setNote] = useState('');
  const action = useAction();
  const submit = async (event) => {
    event.preventDefault();
    if (!note.trim()) return;
    const result = await action.run(() => api.admin.addOrderNote(order.id, note.trim()), 'Đã thêm ghi chú nội bộ.');
    if (result.ok) {
      setNote('');
      onAdded();
    }
  };
  return (
    <section className="admin-panel">
      <h3>Ghi chú nội bộ dành cho nhân viên</h3>
      {(order.notes || []).map((item) => (
        <div className="admin-history-row" key={item.id}>
          <span>{item.content}</span>
          <small>
            {formatDateTime(item.at)} · Nhân viên: {item.adminName}
          </small>
        </div>
      ))}
      <Feedback error={action.error} success={action.success} />
      <form className="admin-inline-form" onSubmit={submit}>
        <input
          aria-label="Ghi chú nội bộ"
          maxLength="1000"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Thêm ghi chú nội bộ (chỉ admin nhìn thấy)…"
        />
        <button className="primary admin-btn" disabled={action.busy || !note.trim()}>
          Thêm ghi chú
        </button>
      </form>
    </section>
  );
}
