import React, { useEffect, useState } from 'react';
import { api } from '../../api/index.js';
import { buildVietQrUrl, formatDateTime, money, PAYMENT_METHOD } from '../../lib/format.js';
import { formatFullAddress } from '../../data/vnLocations.js';

function getRemainingSeconds(deadline) {
  if (!deadline) return null;
  const ms = new Date(deadline).getTime() - Date.now();
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor(ms / 1000));
}

function formatCountdown(totalSeconds) {
  if (totalSeconds == null) return '';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * Khối thanh toán Chuyển khoản nhanh VietQR 24/7 dạng 2 cột:
 * - Cột trái: Ảnh mã VietQR động (fallback sạch khi mất mạng) + hướng dẫn + đếm ngược + trạng thái chờ.
 * - Cột phải: Thông tin tài khoản kèm nút Sao chép từng dòng (+ tóm tắt đơn nếu bật showOrderSummary).
 * - Tự động polling GET /api/orders/{code}/payment-status mỗi 4 giây và tự dọn dẹp khi kết thúc/unmount.
 */
export default function VietQrPaymentPanel({
  order,
  bank,
  showOrderSummary = true,
  pollIntervalMs = 4000,
  onStatusChange,
}) {
  const [copiedKey, setCopiedKey] = useState('');
  const [qrFailed, setQrFailed] = useState(false);
  const [remaining, setRemaining] = useState(() => getRemainingSeconds(order?.paymentDeadline));

  const orderCode = order?.code;
  const isUnpaidTransfer =
    order?.paymentMethod === 'BANK_TRANSFER' &&
    order?.paymentStatus === 'UNPAID' &&
    order?.status !== 'CANCELLED';

  const expired = remaining !== null && remaining <= 0;
  const shouldPoll = Boolean(isUnpaidTransfer && !expired && orderCode && api.orders?.paymentStatus);

  // Cập nhật đồng hồ đếm ngược từng giây theo paymentDeadline
  useEffect(() => {
    setRemaining(getRemainingSeconds(order?.paymentDeadline));
    if (!order?.paymentDeadline || !isUnpaidTransfer) return undefined;
    const timer = setInterval(() => {
      const sec = getRemainingSeconds(order.paymentDeadline);
      setRemaining(sec);
      if (sec !== null && sec <= 0) {
        clearInterval(timer);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [order?.paymentDeadline, isUnpaidTransfer]);

  // Reset lỗi QR khi thông tin ngân hàng / mã đơn thay đổi
  const qrUrl = buildVietQrUrl(bank, order?.totalAmount, orderCode);
  useEffect(() => {
    setQrFailed(false);
  }, [qrUrl]);

  // Auto-polling trạng thái thanh toán mỗi 4 giây, dừng ngay khi PAID / CANCELLED / hết hạn / unmount
  useEffect(() => {
    if (!shouldPoll) return undefined;
    let active = true;
    let inFlight = false;

    const tick = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const res = await api.orders.paymentStatus(orderCode);
        if (!active || !res) return;
        if (res.paymentStatus !== order.paymentStatus || res.status !== order.status) {
          onStatusChange?.(res);
        }
      } catch {
        /* giữ nhịp polling nhẹ nhàng, không làm phiền khách khi mạng chập chờn */
      } finally {
        inFlight = false;
      }
    };

    const intervalId = setInterval(tick, pollIntervalMs);
    return () => {
      active = false;
      clearInterval(intervalId);
    };
  }, [shouldPoll, orderCode, order?.paymentStatus, order?.status, pollIntervalMs, onStatusChange]);

  const copyText = (key, text) => {
    if (text == null || text === '') return;
    navigator.clipboard?.writeText(String(text));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? '' : cur)), 2000);
  };

  const bankRows = bank
    ? [
        { key: 'bank', label: 'Ngân hàng', value: bank.bankName },
        { key: 'acc', label: 'Số tài khoản', value: bank.accountNumber, copyValue: bank.accountNumber, mono: true, accent: 'blue' },
        { key: 'name', label: 'Chủ tài khoản', value: bank.accountName, copyValue: bank.accountName },
        { key: 'amt', label: 'Số tiền', value: money(order?.totalAmount), copyValue: String(order?.totalAmount ?? ''), accent: 'red' },
        { key: 'code', label: 'Nội dung CK', value: orderCode, copyValue: orderCode, mono: true, highlight: true },
      ]
    : [];

  return (
    <div className="vietqr-grid">
      {/* Cột trái: Mã VietQR + Đếm ngược + Trạng thái chờ trực tiếp */}
      <div className="vietqr-col vietqr-left">
        <div className="vietqr-card-head">
          <span className="vietqr-badge-247">VietQR 24/7</span>
          <strong>Quét mã để thanh toán nhanh</strong>
        </div>

        {qrUrl && !qrFailed ? (
          <div className="vietqr-img-box">
            <img
              src={qrUrl}
              alt={`Mã VietQR thanh toán đơn hàng ${orderCode}`}
              className="vietqr-img"
              onError={() => setQrFailed(true)}
            />
          </div>
        ) : (
          <div className="vietqr-fallback" role="note">
            <strong>Không tải được ảnh mã QR</strong>
            <p>
              Vui lòng chuyển khoản thủ công theo đúng thông tin tài khoản, số tiền và nội dung ở cột bên phải.
            </p>
          </div>
        )}

        <p className="vietqr-guide">
          Mở ứng dụng Ngân hàng hoặc ví MoMo để quét mã (số tiền và nội dung đã được điền sẵn).
        </p>

        {remaining !== null && (
          <div className={`vietqr-countdown${expired ? ' is-expired' : remaining < 300 ? ' is-urgent' : ''}`}>
            <span>{expired ? 'Đã hết hạn thanh toán' : 'Thời gian thanh toán còn lại'}</span>
            <strong>{expired ? '00:00' : formatCountdown(remaining)}</strong>
            {order?.paymentDeadline && !expired && (
              <small>Hạn chót: {formatDateTime(order.paymentDeadline)}</small>
            )}
          </div>
        )}

        {expired ? (
          <div className="vietqr-status-bar is-expired" role="status">
            <span>Đơn hàng đã quá hạn thanh toán và sẽ tự động hủy nếu chưa nhận được tiền.</span>
          </div>
        ) : (
          <div className="vietqr-status-bar" role="status" aria-live="polite">
            <span className="vietqr-spinner" aria-hidden="true" />
            <span>Đang chờ hệ thống xác nhận thanh toán...</span>
          </div>
        )}
      </div>

      {/* Cột phải: Chuyển khoản thủ công + Tóm tắt đơn */}
      <div className="vietqr-col vietqr-right">
        <div className="vietqr-section">
          <h3>Thông tin chuyển khoản thủ công</h3>
          {bankRows.length ? (
            <div className="vietqr-rows">
              {bankRows.map((row) => (
                <div className="vietqr-row" key={row.key}>
                  <span className="vietqr-row-label">{row.label}</span>
                  <div className="vietqr-row-value">
                    <b
                      className={[
                        row.mono ? 'is-mono' : '',
                        row.accent === 'blue' ? 'is-blue' : '',
                        row.accent === 'red' ? 'is-red' : '',
                        row.highlight ? 'is-highlight' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      {row.value}
                    </b>
                    {row.copyValue && (
                      <button
                        type="button"
                        className={`vietqr-copy-btn${copiedKey === row.key ? ' is-copied' : ''}`}
                        onClick={() => copyText(row.key, row.copyValue)}
                      >
                        {copiedKey === row.key ? 'Đã sao chép ✓' : 'Sao chép'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="vietqr-empty-bank">
              Cửa hàng chưa cấu hình tài khoản ngân hàng. Vui lòng liên hệ hotline hỗ trợ.
            </p>
          )}
        </div>

        {showOrderSummary && order && (
          <div className="vietqr-section vietqr-summary">
            <h3>Tóm tắt đơn hàng</h3>
            <dl className="kv" style={{ margin: 0 }}>
              <dt>Phương thức</dt>
              <dd>{PAYMENT_METHOD[order.paymentMethod] || order.paymentMethod}</dd>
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
                <b style={{ color: '#d70018', fontSize: '15px' }}>{money(order.totalAmount)}</b>
              </dd>
              {order.shippingAddress && (
                <>
                  <dt>Giao tới</dt>
                  <dd>
                    <b>{order.shippingAddress.fullName}</b> ({order.shippingAddress.phone})
                    <br />
                    <span style={{ color: '#475569', fontSize: '12.5px' }}>
                      {formatFullAddress(order.shippingAddress)}
                    </span>
                  </dd>
                </>
              )}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
