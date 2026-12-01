import React, { useEffect, useRef, useState } from 'react';
import '../styles/flow.css';
import { api } from '../api/index.js';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAsync } from '../lib/useAsync.js';
import { isValidVnPhone, money, VN_PHONE_ERROR } from '../lib/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useCart } from '../context/CartContext.jsx';
import { useCatalog } from '../context/CatalogContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProductArt from '../components/art/ProductArt.jsx';
import Icon from '../components/ui/Icon.jsx';
import { EmptyState, Field, Loading } from '../components/ui/common.jsx';
import { AddressForm, CheckoutAddressSelector, EMPTY_ADDRESS } from '../components/address/AddressBook.jsx';
import { shippingFor } from './Cart.jsx';

export { AddressForm };

const REASONS = {
  OUT_OF_STOCK: 'đã hết hàng',
  EXCEEDS_STOCK: 'không đủ số lượng',
  UNAVAILABLE: 'không còn được bán',
};

function normalizeAddressErrors(fieldErrors = {}) {
  const out = {};
  Object.entries(fieldErrors || {}).forEach(([k, v]) => {
    const clean = k.startsWith('shippingAddress.') ? k.slice('shippingAddress.'.length) : k;
    out[clean] = v;
  });
  return out;
}

export default function Checkout() {
  const { user, ready } = useAuth();
  const { selectedLines, selectedSubtotal, refresh } = useCart();
  const { config } = useCatalog();
  const toast = useToast();
  const navigate = useNavigate();
  const addressClient = api.addresses || api.me?.addresses;
  const addresses = useAsync(() => (user && addressClient ? addressClient.list() : Promise.resolve([])), [user?.id]);

  const [addressId, setAddressId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_ADDRESS });
  const [save, setSave] = useState(true);
  const [payment, setPayment] = useState('COD');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [issues, setIssues] = useState([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState(null);
  const [voucherError, setVoucherError] = useState('');
  const [voucherBusy, setVoucherBusy] = useState(false);
  const availableVouchers = useAsync(
    () => (user && api.vouchers?.available ? api.vouchers.available().catch(() => []) : Promise.resolve([])),
    [user?.id]
  );
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef('');

  const itemsSignature = selectedLines.map((l) => `${l.variantId}:${l.quantity}`).join('|');
  useEffect(() => {
    idempotencyKeyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }, [itemsSignature, payment, addressId, appliedVoucher?.code]);

  // Nếu giỏ hàng thay đổi khi đã áp mã, tính lại mức giảm từ backend để không lệch điều kiện tối thiểu.
  useEffect(() => {
    if (!appliedVoucher?.code || !api.vouchers?.preview || selectedSubtotal <= 0) return;
    let live = true;
    api.vouchers
      .preview(appliedVoucher.code, selectedSubtotal)
      .then((res) => {
        if (live) {
          setAppliedVoucher(res);
          setVoucherError('');
        }
      })
      .catch((err) => {
        if (live) {
          setAppliedVoucher(null);
          setVoucherError(err.message || 'Mã giảm giá không còn phù hợp với giỏ hàng hiện tại.');
        }
      });
    return () => {
      live = false;
    };
  }, [selectedSubtotal]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!addresses.data) return;
    const def = addresses.data.find((a) => a.isDefault) || addresses.data[0];
    if (def) setAddressId(def.id);
    else setForm((f) => ({ ...f, fullName: user?.fullName || '', phone: user?.phone || '' }));
  }, [addresses.data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/dang-nhap?redirect=${encodeURIComponent('/thanh-toan')}`} />;
  if (addresses.loading) return <Loading />;
  if (!selectedLines.length) {
    return (
      <main className="ck-page">
        <div className="ck-container">
          <div className="ck-card">
            <EmptyState title="Chưa có sản phẩm để thanh toán" action={<Link className="primary" to="/gio-hang">Quay lại giỏ hàng</Link>}>
              Hãy chọn sản phẩm trong giỏ hàng trước khi thanh toán.
            </EmptyState>
          </div>
        </div>
      </main>
    );
  }

  const saved = addresses.data || [];
  const totalQty = selectedLines.reduce((sum, l) => sum + (l.quantity || 0), 0);
  const listSubtotal = selectedLines.reduce(
    (sum, l) => sum + ((l.listPrice && l.listPrice > l.unitPrice ? l.listPrice : l.unitPrice) * l.quantity),
    0
  );
  const savings = Math.max(0, listSubtotal - selectedSubtotal);
  const voucherDiscount = appliedVoucher?.discountAmount || 0;
  const netSubtotal = Math.max(0, selectedSubtotal - voucherDiscount);
  const shipping = shippingFor(netSubtotal, config);
  const total = netSubtotal + shipping;
  const freeShippingThreshold = Number(config?.freeShippingThreshold) || 0;

  const applyVoucher = async (rawCode) => {
    const code = (rawCode ?? voucherInput).trim().toUpperCase();
    if (!code) {
      setVoucherError('Vui lòng nhập mã giảm giá.');
      return;
    }
    if (!api.vouchers?.preview) return;
    setVoucherBusy(true);
    setVoucherError('');
    try {
      const res = await api.vouchers.preview(code, selectedSubtotal);
      setAppliedVoucher(res);
      setVoucherInput(res.code);
      toast(`Đã áp dụng mã ${res.code} (-${money(res.discountAmount)})`);
    } catch (err) {
      setAppliedVoucher(null);
      setVoucherError(err.message || 'Mã giảm giá không hợp lệ.');
    } finally {
      setVoucherBusy(false);
    }
  };

  const removeVoucher = () => {
    setAppliedVoucher(null);
    setVoucherInput('');
    setVoucherError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setErrors({});
    setIssues([]);
    setMessage('');
    const chosen = addressId ? saved.find((a) => a.id === addressId) || form : form;
    const shippingAddress = {
      fullName: (chosen.fullName || '').trim(),
      phone: (chosen.phone || '').trim(),
      province: (chosen.province || '').trim(),
      district: (chosen.district || '').trim(),
      ward: (chosen.ward || '').trim(),
      addressLine: (chosen.addressLine || '').trim(),
    };
    if (!isValidVnPhone(shippingAddress.phone)) {
      setErrors({ phone: VN_PHONE_ERROR });
      setMessage(
        addressId
          ? `Địa chỉ đã chọn có số điện thoại chưa hợp lệ (${shippingAddress.phone || 'trống'}). ${VN_PHONE_ERROR}`
          : VN_PHONE_ERROR
      );
      submittingRef.current = false;
      return;
    }
    setBusy(true);
    try {
      const order = await api.orders.create(
        {
          items: selectedLines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
          shippingAddress,
          paymentMethod: payment,
          note: note.trim(),
          ...(appliedVoucher?.code ? { voucherCode: appliedVoucher.code } : {}),
        },
        { idempotencyKey: idempotencyKeyRef.current }
      );
      if (!addressId && save && addressClient) await addressClient.create(shippingAddress).catch(() => null);
      await refresh();
      if (payment === 'VNPAY' && api.payments?.vnpay?.create) {
        try {
          const pay = await api.payments.vnpay.create(order.code);
          if (pay?.mode === 'SIMULATED') {
            const url = new URL(pay.paymentUrl, window.location.origin);
            navigate(`${url.pathname}${url.search}`, { replace: true });
            return;
          }
          if (pay?.paymentUrl) {
            window.location.assign(pay.paymentUrl);
            return;
          }
        } catch {
          toast('Đơn hàng đã tạo, vui lòng nhấn thanh toán VNPay ở trang chi tiết đơn.', 'error');
        }
      }
      navigate(`/dat-hang-thanh-cong/${encodeURIComponent(order.code)}`, { replace: true, state: { order } });
    } catch (err) {
      if (err.status === 409 && err.details?.items) {
        setIssues(err.details.items);
        setMessage('Một số sản phẩm không còn đủ hàng. Giỏ hàng đã được cập nhật, vui lòng kiểm tra lại.');
        await refresh();
      } else if (err.status === 422 || err.status === 400) {
        setErrors(normalizeAddressErrors(err.fieldErrors));
        setMessage(err.message);
      } else {
        setMessage(err.message || 'Chưa đặt được hàng. Vui lòng thử lại.');
        toast(err.message || 'Chưa đặt được hàng.', 'error');
      }
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  const nameOf = (id) => selectedLines.find((l) => l.variantId === id)?.productName || `Sản phẩm #${id}`;

  return (
    <main className="ck-page">
      <div className="ck-container">
        {/* Top bar */}
        <div className="ck-topbar">
          <div className="ck-topbar-nav">
            <Link to="/gio-hang" className="ck-topbar-back">
              <Icon name="chevronLeft" size={16} />
              Quay lại giỏ hàng
            </Link>
            <span>/</span>
            <span>Thông tin thanh toán</span>
          </div>
          {freeShippingThreshold > 0 && (
            <div className="ck-free-ship-pill">
              <b>Miễn phí vận chuyển</b> với đơn hàng từ {money(freeShippingThreshold)}
            </div>
          )}
        </div>

        <form className="ck-grid" onSubmit={submit} noValidate>
          {/* Left Column */}
          <div className="ck-col-main">
            {message && (
              <div className="notice error-notice" role="alert" style={{ margin: 0 }}>
                {message}
                {issues.length > 0 && (
                  <ul>
                    {issues.map((i) => (
                      <li key={i.variantId}>
                        {nameOf(i.variantId)} {REASONS[i.reason] || 'không hợp lệ'}
                        {i.available > 0 ? ` (còn ${i.available})` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* 1. Danh sách sản phẩm */}
            <section className="ck-card">
              <h2 className="ck-card-title">Danh sách sản phẩm</h2>
              <div className="ck-product-list">
                {selectedLines.map((l) => (
                  <div key={l.variantId} className="ck-product-row">
                    <div className="ck-item-thumb">
                      <ProductArt categorySlug={l.categorySlug} imageUrl={l.imageUrl} color={l.colorHex} alt="" />
                    </div>
                    <div className="ck-item-info">
                      <strong style={{ display: 'block', fontSize: '14px', color: '#111827' }}>{l.productName}</strong>
                      <p className="ck-item-meta">
                        {l.variantName}
                        {l.colorName && l.colorName !== l.variantName ? ` · ${l.colorName}` : ''}
                      </p>
                    </div>
                    <span className="ck-product-qty">Số lượng: <b>{l.quantity}</b></span>
                    <div className="ck-price-stack">
                      <b className="ck-price-red">{money(l.unitPrice * l.quantity)}</b>
                      {l.listPrice && l.listPrice > l.unitPrice ? (
                        <del className="ck-price-del">{money(l.listPrice * l.quantity)}</del>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 2. Thông tin khách hàng */}
            <section className="ck-card">
              <h2 className="ck-card-title">Thông tin khách hàng</h2>
              <div className="ck-customer-grid">
                <div>
                  <p className="ck-customer-name">{user.fullName || 'Khách hàng'}</p>
                  <p className="ck-customer-sub">{user.phone || 'Chưa cập nhật số điện thoại'}</p>
                </div>
                <div>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#4b5563' }}>Email nhận thông báo đơn hàng</span>
                  <div className="ck-customer-email-box">{user.email}</div>
                </div>
              </div>
            </section>

            {/* 3. Thông tin nhận hàng & Ghi chú */}
            <section className="ck-card ck-address-card">
              <CheckoutAddressSelector
                saved={saved}
                addressId={addressId}
                onSelectAddressId={setAddressId}
                form={form}
                onChangeForm={setForm}
                save={save}
                onChangeSave={setSave}
                errors={errors}
              />
              <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
                <Field label="Ghi chú (nếu có)" htmlFor="note">
                  <textarea
                    id="note"
                    rows="3"
                    maxLength="300"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Nhập ghi chú giao hàng (ví dụ: giao giờ hành chính)…"
                  />
                </Field>
              </div>
              <p className="hint" style={{ margin: '6px 0 0' }}>
                Mẹo: Bạn có thể quản lý sẵn <Link to="/tai-khoan/dia-chi" style={{ color: '#1d4ed8', fontWeight: 600 }}>Sổ địa chỉ</Link> trong tài khoản để đặt hàng nhanh hơn.
              </p>
            </section>
          </div>

          {/* Right Sticky Column */}
          <aside className="ck-col-side" aria-label="Thông tin đơn hàng">
            {/* Card 1: Thông tin đơn hàng */}
            <div className="ck-card">
              <h2 className="ck-card-title">Thông tin đơn hàng</h2>
              <div className="ck-sum-row">
                <span>Số lượng sản phẩm</span>
                <b>{totalQty}</b>
              </div>
              <div className="ck-sum-row">
                <span>Tổng tiền hàng</span>
                <b>{money(listSubtotal)}</b>
              </div>
              <div className="ck-sum-row">
                <span>Phí vận chuyển</span>
                <b>{shipping === 0 ? 'Miễn phí' : money(shipping)}</b>
              </div>
              {savings > 0 && (
                <div className="ck-sum-row ck-sum-save">
                  <span>Giảm giá trực tiếp</span>
                  <b>- {money(savings)}</b>
                </div>
              )}
              {voucherDiscount > 0 && (
                <div className="ck-sum-row ck-sum-save">
                  <span>Mã giảm giá ({appliedVoucher.code})</span>
                  <b>- {money(voucherDiscount)}</b>
                </div>
              )}

              {/* Ô nhập & chọn nhanh mã giảm giá */}
              <div style={{ margin: '12px 0 8px', padding: '12px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>MÃ GIẢM GIÁ (VOUCHER)</span>
                  {appliedVoucher && (
                    <button
                      type="button"
                      onClick={removeVoucher}
                      style={{ background: 'none', border: 'none', color: '#dc2626', fontSize: '12px', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                    >
                      Bỏ mã
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    aria-label="Nhập mã giảm giá"
                    placeholder="Nhập mã (VD: QUBIX10)"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyVoucher();
                      }
                    }}
                    style={{ flex: 1, minWidth: 0, textTransform: 'uppercase', fontSize: '13px', padding: '8px 10px' }}
                  />
                  <button
                    type="button"
                    className="ck-buy-pill"
                    disabled={voucherBusy}
                    onClick={() => applyVoucher()}
                    style={{ whiteSpace: 'nowrap', padding: '8px 14px' }}
                  >
                    {voucherBusy ? 'Đang kiểm…' : 'Áp dụng'}
                  </button>
                </div>
                {voucherError && (
                  <p className="error" role="alert" style={{ margin: '6px 0 0', fontSize: '12px' }}>
                    {voucherError}
                  </p>
                )}
                {appliedVoucher && (
                  <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#059669', fontWeight: 600 }}>
                    ✓ {appliedVoucher.name} — Tiết kiệm {money(appliedVoucher.discountAmount)}
                  </p>
                )}
                {(availableVouchers.data || []).length > 0 && !appliedVoucher && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    {availableVouchers.data.slice(0, 4).map((v) => (
                      <button
                        key={v.code}
                        type="button"
                        onClick={() => applyVoucher(v.code)}
                        title={`${v.name} (Đơn tối thiểu ${money(v.minOrderAmount)})`}
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px dashed #d70018',
                          background: '#fff5f5',
                          color: '#d70018',
                          cursor: 'pointer',
                        }}
                      >
                        {v.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="ck-sum-divider" />

              <div className="ck-sum-total">
                <div className="ck-sum-total-label">
                  <strong>TỔNG TIỀN</strong>
                  <small>(Đã bao gồm VAT)</small>
                </div>
                <span className="ck-sum-total-val">{money(total)}</span>
              </div>

              {savings > 0 && (
                <div className="ck-sum-row ck-sum-save" style={{ paddingTop: 2 }}>
                  <span>Bạn đã tiết kiệm được</span>
                  <b>- {money(savings)}</b>
                </div>
              )}
            </div>

            {/* Card 2: Chọn phương thức thanh toán */}
            <div className="ck-card">
              <h2 className="ck-card-title">Chọn phương thức thanh toán</h2>
              <div className="ck-pay-list">
                <label className={`ck-pay-option${payment === 'COD' ? ' on' : ''}`}>
                  <div className="ck-pay-option-body">
                    <span className="ck-pay-icon">
                      <Icon name="truck" size={18} />
                    </span>
                    <div className="ck-pay-option-text">
                      <strong>Thanh toán khi nhận hàng (COD)</strong>
                      <small>Thanh toán tiền mặt trực tiếp cho đơn vị vận chuyển khi nhận hàng.</small>
                    </div>
                  </div>
                  <input type="radio" name="pay" checked={payment === 'COD'} onChange={() => setPayment('COD')} />
                </label>

                <label className={`ck-pay-option${payment === 'BANK_TRANSFER' ? ' on' : ''}`}>
                  <div className="ck-pay-option-body">
                    <span className="ck-pay-icon">
                      <Icon name="shield" size={18} />
                    </span>
                    <div className="ck-pay-option-text">
                      <strong>Chuyển khoản nhanh VietQR 24/7</strong>
                      <small>
                        Quét mã QR bằng App Ngân hàng hoặc ví MoMo (tự điền sẵn số tiền &amp; mã đơn).
                      </small>
                    </div>
                  </div>
                  <input type="radio" name="pay" checked={payment === 'BANK_TRANSFER'} onChange={() => setPayment('BANK_TRANSFER')} />
                </label>

                <label className={`ck-pay-option${payment === 'VNPAY' ? ' on' : ''}`}>
                  <div className="ck-pay-option-body">
                    <span className="ck-pay-icon">
                      <Icon name="lock" size={18} />
                    </span>
                    <div className="ck-pay-option-text">
                      <strong>Cổng thanh toán VNPay</strong>
                      <small>
                        Thanh toán trực tuyến qua thẻ ATM nội địa, Visa/Mastercard (xác thực giao dịch tức thì).
                      </small>
                    </div>
                  </div>
                  <input type="radio" name="pay" checked={payment === 'VNPAY'} onChange={() => setPayment('VNPAY')} />
                </label>
              </div>

              <button type="submit" className="ck-cta-red" disabled={busy}>
                <span>{busy ? 'ĐANG XỬ LÝ…' : 'THANH TOÁN'}</span>
              </button>
            </div>
          </aside>
        </form>
      </div>
    </main>
  );
}
