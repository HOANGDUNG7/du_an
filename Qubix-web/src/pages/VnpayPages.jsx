import React, { useEffect, useMemo, useState } from 'react';
import '../styles/flow.css';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/index.js';
import { money } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Loading, LoginPrompt } from '../components/ui/common.jsx';

export function VnpaySandboxPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [bankCode, setBankCode] = useState('NCB');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const rawTxnRef = params.get('vnp_TxnRef') || '';
  const orderCode = rawTxnRef.includes('_') ? rawTxnRef.split('_')[0] : rawTxnRef;
  const amount = Math.round(Number(params.get('vnp_Amount') || 0) / 100);
  const secureHash = params.get('vnp_SecureHash') || '';

  if (!ready) return <Loading />;
  if (!user) {
    return (
      <main className="ck-page">
        <div className="ck-container" style={{ maxWidth: '640px' }}>
          <div className="ck-card">
            <LoginPrompt redirect={`/thanh-toan/vnpay-sandbox?${params.toString()}`} />
          </div>
        </div>
      </main>
    );
  }

  const runSimulation = async (responseCode) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.payments.vnpay.simulate(orderCode, { responseCode, bankCode });
      const url = new URL(res.returnUrl, window.location.origin);
      navigate(`${url.pathname}${url.search}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Không thể giả lập phản hồi VNPay.');
      setBusy(false);
    }
  };

  return (
    <main className="ck-page">
      <div className="ck-container" style={{ maxWidth: '620px' }}>
        <div className="ck-card" style={{ padding: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: '#005baa', textTransform: 'uppercase' }}>
                VNPAY SANDBOX SIMULATOR · HMAC-SHA512
              </span>
              <h1 style={{ fontSize: '22px', margin: '4px 0 0', color: '#0f172a' }}>Cổng thanh toán VNPay (Demo)</h1>
            </div>
            <span style={{ background: '#eff6ff', color: '#1d4ed8', fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '999px' }}>
              Chế độ nội bộ an toàn
            </span>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 16px', marginBottom: '18px' }}>
            <dl className="kv" style={{ margin: 0 }}>
              <dt>Đơn hàng</dt>
              <dd><b>{orderCode || '—'}</b></dd>
              <dt>Số tiền thanh toán</dt>
              <dd><b style={{ color: '#d70018', fontSize: '16px' }}>{money(amount)}</b></dd>
              <dt>Chữ ký gửi đi</dt>
              <dd>
                <code style={{ fontSize: '11px', wordBreak: 'break-all' }}>
                  {secureHash ? `${secureHash.slice(0, 32)}…` : 'Chưa có'}
                </code>
              </dd>
            </dl>
          </div>

          <div style={{ marginBottom: '18px' }}>
            <label htmlFor="vnp-bank" style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              Ngân hàng thử nghiệm
            </label>
            <select id="vnp-bank" value={bankCode} onChange={(e) => setBankCode(e.target.value)} style={{ width: '100%' }}>
              <option value="NCB">NCB — Ngân hàng Quốc Dân (Sandbox mặc định)</option>
              <option value="VIETCOMBANK">Vietcombank</option>
              <option value="TECHCOMBANK">Techcombank</option>
              <option value="MBBANK">MB Bank</option>
            </select>
          </div>

          {error && <div className="notice error-notice" role="alert" style={{ marginBottom: '14px' }}>{error}</div>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              type="button"
              className="primary"
              disabled={busy || !orderCode}
              onClick={() => runSimulation('00')}
              style={{ width: '100%', padding: '12px' }}
            >
              {busy ? 'Đang ký HMAC-SHA512 & chuyển về cửa hàng…' : '✓ Xác nhận thanh toán thành công (Mã 00)'}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy || !orderCode}
              onClick={() => runSimulation('24')}
              style={{ width: '100%', padding: '10px' }}
            >
              Hủy giao dịch (Mã 24 — Khách hàng hủy)
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy || !orderCode}
              onClick={() => runSimulation('51')}
              style={{ width: '100%', padding: '10px', color: '#b91c1c' }}
            >
              Giả lập lỗi thẻ không đủ số dư (Mã 51)
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export function VnpayReturnPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  const [retryBusy, setRetryBusy] = useState(false);

  const queryObject = useMemo(() => Object.fromEntries(params.entries()), [params]);

  useEffect(() => {
    let live = true;
    api.payments.vnpay
      .verifyReturn(queryObject)
      .then((data) => live && setState({ loading: false, data, error: '' }))
      .catch((err) => live && setState({ loading: false, data: null, error: err.message || 'Không xác thực được giao dịch VNPay.' }));
    return () => {
      live = false;
    };
  }, [queryObject]);

  if (state.loading) return <Loading label="Đang xác thực chữ ký HMAC-SHA512 từ VNPay…" />;

  const res = state.data;
  const ok = Boolean(res?.validSignature && res?.success);

  const retryPayment = async () => {
    if (!res?.orderCode) return;
    setRetryBusy(true);
    try {
      const created = await api.payments.vnpay.create(res.orderCode);
      if (created.mode === 'SIMULATED') {
        const u = new URL(created.paymentUrl, window.location.origin);
        navigate(`${u.pathname}${u.search}`);
      } else {
        window.location.assign(created.paymentUrl);
      }
    } catch {
      setRetryBusy(false);
    }
  };

  return (
    <main className="ck-page">
      <div className="ck-container" style={{ maxWidth: '640px' }}>
        <div className="ck-card" style={{ padding: '32px 28px', textAlign: 'center' }}>
          <div
            className="success-mark"
            aria-hidden="true"
            style={ok ? undefined : { background: '#fee2e2', color: '#dc2626' }}
          >
            {ok ? '✓' : '!'}
          </div>
          <h1 style={{ fontSize: '24px', margin: '14px 0 8px', color: '#111827' }}>
            {ok ? 'Thanh toán VNPay thành công' : 'Thanh toán VNPay chưa hoàn tất'}
          </h1>
          <p style={{ margin: '0 0 18px', color: '#4b5563', fontSize: '14px' }}>
            {state.error || res?.message}
          </p>

          {res && (
            <div style={{ textAlign: 'left', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 18px', marginBottom: '20px' }}>
              <dl className="kv" style={{ margin: 0 }}>
                <dt>Mã đơn hàng</dt>
                <dd><b>{res.orderCode || '—'}</b></dd>
                <dt>Số tiền</dt>
                <dd><b>{money(res.amount)}</b></dd>
                {res.transactionNo && (
                  <>
                    <dt>Mã giao dịch VNPay</dt>
                    <dd><code>{res.transactionNo}</code></dd>
                  </>
                )}
                {res.bankCode && (
                  <>
                    <dt>Ngân hàng</dt>
                    <dd>{res.bankCode}</dd>
                  </>
                )}
                <dt>Xác thực chữ ký</dt>
                <dd style={{ color: res.validSignature ? '#059669' : '#dc2626', fontWeight: 600 }}>
                  {res.validSignature ? 'Hợp lệ (HMAC-SHA512)' : 'Không hợp lệ'}
                </dd>
              </dl>
            </div>
          )}

          <div className="btn-row center" style={{ gap: '12px', flexWrap: 'wrap' }}>
            {!ok && res?.orderCode && (
              <button type="button" className="primary" disabled={retryBusy} onClick={retryPayment}>
                {retryBusy ? 'Đang chuyển cổng…' : 'Thanh toán lại qua VNPay'}
              </button>
            )}
            {res?.orderCode && (
              <Link className={ok ? 'primary' : 'secondary'} to={`/tai-khoan/don-hang/${encodeURIComponent(res.orderCode)}`}>
                Xem chi tiết đơn hàng
              </Link>
            )}
            <Link className="secondary" to="/san-pham">
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
