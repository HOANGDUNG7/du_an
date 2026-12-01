import React, { useCallback, useEffect, useState } from 'react';
import '../styles/flow.css';
import { api } from '../api/index.js';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { PAYMENT_METHOD, formatDateTime, money } from '../lib/format.js';
import { printOrderInvoice } from '../lib/invoice.js';
import { formatFullAddress } from '../data/vnLocations.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import Icon from '../components/ui/Icon.jsx';
import VietQrPaymentPanel from '../components/payment/VietQrPaymentPanel.jsx';
import { ErrorState, Loading, LoginPrompt, StatusBadge } from '../components/ui/common.jsx';

export default function OrderSuccess() {
  const { code } = useParams();
  const { state } = useLocation();
  const { user, ready } = useAuth();
  const { config } = useCatalog();
  const [vnpayBusy, setVnpayBusy] = useState(false);
  const [polledState, setPolledState] = useState(null);

  const { data, loading, error, reload } = useAsync(
    () => (user ? api.orders.get(code) : Promise.resolve(null)),
    [code, user?.id]
  );

  // Reset trạng thái polling khi chuyển sang mã đơn khác
  useEffect(() => {
    setPolledState(null);
  }, [code]);

  const handlePaymentStatusChange = useCallback(
    (snapshot) => {
      setPolledState(snapshot);
      reload();
    },
    [reload]
  );

  if (!ready) return <Loading />;
  if (!user) {
    return (
      <main className="ck-page">
        <div className="ck-container">
          <div className="ck-card">
            <LoginPrompt redirect={`/dat-hang-thanh-cong/${code}`} />
          </div>
        </div>
      </main>
    );
  }
  if (loading && !state?.order) return <Loading />;
  if (error && !state?.order) {
    return (
      <main className="ck-page">
        <div className="ck-container">
          <div className="ck-card">
            <ErrorState error={error} onRetry={reload} />
          </div>
        </div>
      </main>
    );
  }

  const baseOrder = data || state?.order;
  if (!baseOrder) return <Loading />;

  const order = polledState
    ? {
        ...baseOrder,
        status: polledState.status ?? baseOrder.status,
        paymentStatus: polledState.paymentStatus ?? baseOrder.paymentStatus,
        paymentDeadline: polledState.paymentDeadline ?? baseOrder.paymentDeadline,
        paidAt: polledState.paidAt ?? baseOrder.paidAt,
      }
    : baseOrder;

  const isCancelled = order.status === 'CANCELLED';
  const isPaid = order.paymentStatus === 'PAID';
  const isVietQrPending =
    order.paymentMethod === 'BANK_TRANSFER' && order.paymentStatus === 'UNPAID' && !isCancelled;
  const isVnpayPending =
    order.paymentMethod === 'VNPAY' && order.paymentStatus === 'UNPAID' && !isCancelled;

  const payWithVnpay = async () => {
    if (!api.payments?.vnpay?.create) return;
    setVnpayBusy(true);
    try {
      const res = await api.payments.vnpay.create(order.code);
      if (res?.paymentUrl) window.location.assign(res.paymentUrl);
    } catch {
      setVnpayBusy(false);
    }
  };

  let heading = 'Đặt hàng thành công';
  let subtitle = (
    <>
      Mã đơn hàng của bạn là <b style={{ color: '#d70018', fontSize: '15px' }}>{order.code}</b>. Chúng tôi sẽ xác nhận đơn sớm nhất.
    </>
  );
  let markClass = 'success-mark';
  let markSymbol = '✓';

  if (isCancelled) {
    heading = 'Đơn hàng đã hủy';
    subtitle = (
      <>
        Đơn hàng <b>{order.code}</b> đã được hủy{order.cancelReason ? ` (${order.cancelReason})` : ''}.
      </>
    );
    markClass = 'success-mark is-cancelled';
    markSymbol = '×';
  } else if (isVietQrPending) {
    heading = 'Chờ thanh toán chuyển khoản VietQR';
    subtitle = (
      <>
        Đơn hàng <b style={{ color: '#d70018', fontSize: '15px' }}>{order.code}</b> đã được tạo. Quét mã VietQR bên dưới để hoàn tất thanh toán.
      </>
    );
    markClass = 'success-mark is-pending';
    markSymbol = '⏱';
  } else if (isVnpayPending) {
    heading = 'Chờ thanh toán qua cổng VNPay';
    subtitle = (
      <>
        Đơn hàng <b style={{ color: '#d70018', fontSize: '15px' }}>{order.code}</b> chưa hoàn tất thanh toán trực tuyến. Bạn có thể nhấn nút bên dưới để thanh toán lại.
      </>
    );
    markClass = 'success-mark is-pending';
    markSymbol = '⏱';
  } else if (isPaid && order.paymentMethod !== 'COD') {
    heading = 'Thanh toán thành công';
    subtitle = (
      <>
        Hệ thống đã xác nhận thanh toán cho đơn hàng <b style={{ color: '#059669', fontSize: '15px' }}>{order.code}</b>
        {order.paidAt ? <> lúc <b>{formatDateTime(order.paidAt)}</b></> : ''}.
      </>
    );
  }

  return (
    <main className="ck-page">
      <div className="ck-container" style={{ maxWidth: isVietQrPending ? '980px' : '760px' }}>
        <div
          className={`ck-card${isVietQrPending ? ' vietqr-order-card' : ''}`}
          style={{ padding: isVietQrPending ? '20px 24px' : '28px 26px', textAlign: 'center' }}
        >
          <div className={markClass} aria-hidden="true">
            {markSymbol}
          </div>
          <h1
            style={{
              fontSize: isVietQrPending ? '22px' : '25px',
              margin: isVietQrPending ? '8px 0 6px' : '12px 0 8px',
              color: '#0f172a',
            }}
          >
            {heading}
          </h1>
          <p style={{ margin: isVietQrPending ? '0 0 10px' : '0 0 14px', color: '#475569', fontSize: '13.5px' }}>{subtitle}</p>
          <div className="success-badges">
            <StatusBadge code={order.status} />
            {isVietQrPending ? (
              <span className="badge badge-info">Chờ thanh toán</span>
            ) : (
              <StatusBadge kind="payment" code={order.paymentStatus} />
            )}
          </div>

          {isVietQrPending ? (
            <VietQrPaymentPanel
              order={order}
              bank={config?.bank}
              showOrderSummary
              onStatusChange={handlePaymentStatusChange}
            />
          ) : (
            <div
              style={{
                textAlign: 'left',
                background: '#f9fafb',
                border: '1px solid #e5e7eb',
                borderRadius: '10px',
                padding: '16px 20px',
                margin: '18px 0 22px',
              }}
            >
              <dl className="kv" style={{ margin: 0 }}>
                <dt>Thanh toán</dt>
                <dd>{PAYMENT_METHOD[order.paymentMethod] || order.paymentMethod}</dd>
                {order.paidAt && (
                  <>
                    <dt>Thời điểm thanh toán</dt>
                    <dd style={{ color: '#059669', fontWeight: 600 }}>{formatDateTime(order.paidAt)}</dd>
                  </>
                )}
                {order.subtotal != null && (
                  <>
                    <dt>Tạm tính</dt>
                    <dd>{money(order.subtotal)}</dd>
                  </>
                )}
                {order.discountAmount > 0 && (
                  <>
                    <dt>Mã giảm giá</dt>
                    <dd style={{ color: '#059669', fontWeight: 600 }}>
                      {order.voucherCode} (-{money(order.discountAmount)})
                    </dd>
                  </>
                )}
                <dt>Phí vận chuyển</dt>
                <dd>{order.shippingFee === 0 ? 'Miễn phí' : money(order.shippingFee)}</dd>
                <dt>Tổng thanh toán</dt>
                <dd>
                  <b style={{ color: '#d70018', fontSize: '16px' }}>{money(order.totalAmount)}</b>
                </dd>
                {order.shippingAddress && (
                  <>
                    <dt>Giao tới</dt>
                    <dd>
                      <b>{order.shippingAddress.fullName}</b> ({order.shippingAddress.phone})
                      <br />
                      <span style={{ color: '#4b5563', fontSize: '13px' }}>
                        {formatFullAddress(order.shippingAddress)}
                      </span>
                    </dd>
                  </>
                )}
              </dl>
            </div>
          )}

          <div className="btn-row center" style={{ gap: '12px', flexWrap: 'wrap', marginTop: isVietQrPending ? '14px' : '20px' }}>
            {isVnpayPending && (
              <button type="button" className="primary" disabled={vnpayBusy} onClick={payWithVnpay}>
                {vnpayBusy ? 'Đang kết nối VNPay…' : 'Thanh toán ngay qua VNPay'}
              </button>
            )}
            <Link className={isVnpayPending ? 'secondary' : 'primary'} to={`/tai-khoan/don-hang/${encodeURIComponent(order.code)}`}>
              Xem chi tiết đơn hàng
            </Link>
            {!isCancelled && !isVietQrPending && (
              <button
                type="button"
                className="secondary"
                onClick={() => printOrderInvoice(order, config)}
              >
                In hóa đơn
              </button>
            )}
            <Link className="secondary" to="/san-pham">
              <Icon name="arrowRight" size={14} style={{ marginRight: 4, verticalAlign: -2 }} />
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
