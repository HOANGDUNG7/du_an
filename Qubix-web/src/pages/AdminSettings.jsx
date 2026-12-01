import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { ErrorState, Field, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback, PageHeading, useAction } from './AdminShared.jsx';

const VIETQR_BANK_CODES = [
  ['MB', 'MB — MB Bank (Quân Đội)'],
  ['VCB', 'VCB — Vietcombank'],
  ['TCB', 'TCB — Techcombank'],
  ['ACB', 'ACB — Ngân hàng Á Châu'],
  ['BIDV', 'BIDV — Đầu tư & Phát triển'],
  ['VPB', 'VPB — VPBank'],
  ['CTG', 'CTG — VietinBank'],
  ['TPB', 'TPB — TPBank'],
  ['VIB', 'VIB — Quốc Tế'],
  ['STB', 'STB — Sacombank'],
  ['MSB', 'MSB — Hàng Hải'],
  ['OCB', 'OCB — Phương Đông'],
  ['HDB', 'HDB — HDBank'],
  ['SHB', 'SHB — Sài Gòn - Hà Nội'],
];

const EMPTY_SETTINGS = {
  name: '',
  logoUrl: '',
  hotline: '',
  email: '',
  address: '',
  bankCode: 'MB',
  bankName: '',
  accountNumber: '',
  accountName: '',
  shippingFee: '30000',
  freeShippingThreshold: '500000',
  bankTransferDeadlineHours: '24',
};

export default function Settings() {
  const { data, loading, error, reload } = useAsync(() => api.admin.settings(), []);
  const { reloadConfig } = useCatalog();
  const [form, setForm] = useState(EMPTY_SETTINGS);
  const [logoBusy, setLogoBusy] = useState(false);
  const action = useAction();

  useEffect(() => {
    if (data) {
      setForm({
        name: data.name || '',
        logoUrl: data.logoUrl || '',
        hotline: data.hotline || '',
        email: data.email || '',
        address: data.address || '',
        bankCode: data.bankCode || 'MB',
        bankName: data.bankName || '',
        accountNumber: data.accountNumber || '',
        accountName: data.accountName || '',
        shippingFee: data.shippingFee != null ? String(data.shippingFee) : '30000',
        freeShippingThreshold: data.freeShippingThreshold != null ? String(data.freeShippingThreshold) : '500000',
        bankTransferDeadlineHours: data.bankTransferDeadlineHours != null ? String(data.bankTransferDeadlineHours) : '24',
      });
    }
  }, [data]);

  const set = (key) => (e) => setForm((cur) => ({ ...cur, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const res = await action.run(
      () =>
        api.admin.updateSettings({
          name: form.name.trim(),
          hotline: form.hotline.trim(),
          email: form.email.trim(),
          address: form.address.trim(),
          bankCode: (form.bankCode || 'MB').trim().toUpperCase(),
          bankName: form.bankName.trim(),
          accountNumber: form.accountNumber.trim(),
          accountName: form.accountName.trim(),
          shippingFee: Math.max(0, Number(form.shippingFee) || 0),
          freeShippingThreshold: Math.max(0, Number(form.freeShippingThreshold) || 0),
          bankTransferDeadlineHours: Math.max(1, Number(form.bankTransferDeadlineHours) || 24),
        }),
      'Đã lưu cài đặt cửa hàng.'
    );
    if (res.ok) {
      reload();
      reloadConfig?.();
    }
  };

  const uploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoBusy(true);
    action.setError('');
    action.setSuccess('');
    try {
      const body = new FormData();
      body.append('file', file);
      const updated = await api.admin.uploadStoreLogo(body);
      setForm((cur) => ({ ...cur, logoUrl: updated?.logoUrl || '' }));
      action.setSuccess('Đã cập nhật logo cửa hàng.');
      reload();
      reloadConfig?.();
    } catch (err) {
      action.setError(err.message || 'Không tải được logo.');
    } finally {
      setLogoBusy(false);
      e.target.value = '';
    }
  };

  const removeLogo = async () => {
    if (!window.confirm('Gỡ logo hiện tại của cửa hàng?')) return;
    setLogoBusy(true);
    try {
      await api.admin.removeStoreLogo();
      setForm((cur) => ({ ...cur, logoUrl: '' }));
      action.setSuccess('Đã gỡ logo cửa hàng.');
      reload();
      reloadConfig?.();
    } catch (err) {
      action.setError(err.message || 'Không gỡ được logo.');
    } finally {
      setLogoBusy(false);
    }
  };

  if (loading && !data) return <Loading label="Đang tải cài đặt cửa hàng…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div className="oc-page-form">
      <PageHeading
        eyebrow="HỆ THỐNG"
        title="Cài đặt cửa hàng"
        description="Cấu hình tên cửa hàng, logo, thông tin liên hệ và tài khoản ngân hàng hiển thị cho khách khi thanh toán chuyển khoản."
      >
        <button type="submit" form="oc-settings-form" className="primary admin-btn" disabled={action.busy}>
          <Icon name="save" size={15} /> {action.busy ? 'Đang lưu…' : 'Lưu cài đặt'}
        </button>
      </PageHeading>

      <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            Chỉnh sửa cài đặt cửa hàng
          </span>
        </div>
        <div className="oc-card-body">
          <form id="oc-settings-form" className="oc-form-horizontal" onSubmit={save}>
            <fieldset className="oc-fieldset">
              <legend>Nhận diện &amp; Thông tin liên hệ</legend>
              <Field label="Tên cửa hàng *" htmlFor="st-name">
                <input id="st-name" required maxLength="100" value={form.name} onChange={set('name')} placeholder="Qubix" />
              </Field>
              <Field label="Hotline hỗ trợ" htmlFor="st-hotline">
                <input id="st-hotline" maxLength="40" value={form.hotline} onChange={set('hotline')} placeholder="1900 636 888" />
              </Field>
              <Field label="Email chăm sóc khách hàng" htmlFor="st-email">
                <input id="st-email" type="email" maxLength="120" value={form.email} onChange={set('email')} placeholder="cskh@qubix.vn" />
              </Field>
              <Field label="Địa chỉ cửa hàng / Showroom" htmlFor="st-address">
                <input id="st-address" maxLength="300" value={form.address} onChange={set('address')} placeholder="123 Lê Lợi, Quận 1, TP. Hồ Chí Minh" />
              </Field>
              <Field label="Logo cửa hàng" htmlFor="st-logo" hint="Định dạng JPG, PNG hoặc WEBP, tối đa 20 MB.">
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
                  {form.logoUrl ? (
                    <img
                      src={form.logoUrl}
                      alt="Logo cửa hàng"
                      style={{ height: '48px', maxWidth: '180px', objectFit: 'contain', padding: '6px 10px', border: '1px solid #dee2e6', background: '#fff' }}
                    />
                  ) : (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                      <img
                        src="/qubix-logo.png"
                        alt="Logo Qubix mặc định"
                        style={{ height: '42px', width: '42px', objectFit: 'contain', padding: '4px', border: '1px solid #dee2e6', borderRadius: '6px', background: '#fff' }}
                      />
                      <span className="admin-muted" style={{ margin: 0 }}>Đang dùng logo Qubix mặc định</span>
                    </span>
                  )}
                  <input id="st-logo" type="file" accept="image/jpeg,image/png,image/webp" disabled={logoBusy} onChange={uploadLogo} style={{ width: 'auto', flex: '0 1 260px' }} />
                  {form.logoUrl && (
                    <button type="button" className="admin-action danger" disabled={logoBusy} onClick={removeLogo}>
                      <Icon name="trash" size={13} /> Gỡ logo
                    </button>
                  )}
                </div>
              </Field>
            </fieldset>

            <fieldset className="oc-fieldset">
              <legend>Tài khoản ngân hàng nhận chuyển khoản VietQR</legend>
              <p className="admin-muted" style={{ margin: '0 0 12px' }}>
                Hiển thị mã QR động (VietQR 24/7) và thông tin chuyển khoản trên trang Chờ thanh toán và Chi tiết đơn hàng.
              </p>
              <Field
                label="Mã ngân hàng VietQR (bankCode)"
                htmlFor="st-bank-code"
                hint="Mã chuẩn Napas/VietQR (VD: MB, VCB, TCB, ACB, BIDV, VPB) dùng để sinh ảnh QR tự động."
              >
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    id="st-bank-code"
                    list="vietqr-bank-code-list"
                    maxLength="20"
                    value={form.bankCode}
                    onChange={(e) => setForm((cur) => ({ ...cur, bankCode: e.target.value.toUpperCase() }))}
                    placeholder="MB"
                    style={{ textTransform: 'uppercase', maxWidth: '180px' }}
                  />
                  <datalist id="vietqr-bank-code-list">
                    {VIETQR_BANK_CODES.map(([code, label]) => (
                      <option key={code} value={code}>{label}</option>
                    ))}
                  </datalist>
                </div>
              </Field>
              <Field label="Tên ngân hàng" htmlFor="st-bank">
                <input id="st-bank" maxLength="100" value={form.bankName} onChange={set('bankName')} placeholder="MB Bank" />
              </Field>
              <Field label="Số tài khoản" htmlFor="st-acc-no">
                <input id="st-acc-no" maxLength="40" value={form.accountNumber} onChange={set('accountNumber')} placeholder="0071001234567" />
              </Field>
              <Field label="Chủ tài khoản" htmlFor="st-acc-name">
                <input id="st-acc-name" maxLength="100" value={form.accountName} onChange={set('accountName')} placeholder="CONG TY TNHH QUBIX" />
              </Field>
            </fieldset>

            <fieldset className="oc-fieldset">
              <legend>Chính sách vận chuyển &amp; Hạn thanh toán</legend>
              <p className="admin-muted" style={{ margin: '0 0 12px' }}>
                Đồng bộ trực tiếp với màn hình Giỏ hàng, Thanh toán và logic tính tiền trên máy chủ Spring Boot.
              </p>
              <Field label="Phí vận chuyển tiêu chuẩn (VNĐ)" htmlFor="st-ship-fee">
                <input
                  id="st-ship-fee"
                  type="number"
                  min="0"
                  step="1000"
                  required
                  value={form.shippingFee}
                  onChange={set('shippingFee')}
                />
              </Field>
              <Field
                label="Ngưỡng miễn phí vận chuyển (VNĐ)"
                htmlFor="st-free-ship"
                hint="Đặt 0 để miễn phí vận chuyển cho mọi đơn hàng."
              >
                <input
                  id="st-free-ship"
                  type="number"
                  min="0"
                  step="10000"
                  required
                  value={form.freeShippingThreshold}
                  onChange={set('freeShippingThreshold')}
                />
              </Field>
              <Field label="Hạn thanh toán chuyển khoản (giờ)" htmlFor="st-bank-deadline">
                <input
                  id="st-bank-deadline"
                  type="number"
                  min="1"
                  max="168"
                  required
                  value={form.bankTransferDeadlineHours}
                  onChange={set('bankTransferDeadlineHours')}
                />
              </Field>
            </fieldset>
          </form>
        </div>
      </div>
    </div>
  );
}
