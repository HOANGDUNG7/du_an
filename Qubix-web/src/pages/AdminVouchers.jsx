import { useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { formatDateTime, money } from '../lib/format.js';
import { ErrorState, Field, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { DataTable, Feedback, PageHeading, useAction } from './AdminShared.jsx';

const STATE_LABELS = {
  ACTIVE: { label: 'Đang áp dụng', cls: 'status-active' },
  SCHEDULED: { label: 'Chờ mở', cls: 'status-hidden' },
  EXHAUSTED: { label: 'Hết lượt', cls: 'status-discontinued' },
  EXPIRED: { label: 'Hết hạn', cls: 'status-discontinued' },
  INACTIVE: { label: 'Tạm ngưng', cls: 'status-hidden' },
};

const EMPTY_FORM = {
  code: '',
  name: '',
  description: '',
  discountType: 'PERCENT',
  discountValue: '10',
  maxDiscountAmount: '500000',
  minOrderAmount: '0',
  usageLimit: '',
  perUserLimit: '1',
  startsAt: '',
  endsAt: '',
  active: true,
};

function toInputDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIsoOrNull(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export default function AdminVouchers() {
  const [q, setQ] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [editing, setEditing] = useState(null); // null = list, 'new' = create, object = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const action = useAction();

  const { data, loading, error, reload } = useAsync(
    () => api.admin.vouchers({ q: q.trim() || undefined, state: stateFilter || undefined }),
    [q, stateFilter]
  );

  const openCreate = () => {
    setForm({ ...EMPTY_FORM });
    action.setError('');
    action.setSuccess('');
    setEditing('new');
  };

  const openEdit = (v) => {
    setForm({
      code: v.code || '',
      name: v.name || '',
      description: v.description || '',
      discountType: v.discountType || 'PERCENT',
      discountValue: String(v.discountValue ?? ''),
      maxDiscountAmount: v.maxDiscountAmount != null ? String(v.maxDiscountAmount) : '',
      minOrderAmount: String(v.minOrderAmount ?? 0),
      usageLimit: v.usageLimit != null ? String(v.usageLimit) : '',
      perUserLimit: String(v.perUserLimit ?? 1),
      startsAt: toInputDateTime(v.startsAt),
      endsAt: toInputDateTime(v.endsAt),
      active: Boolean(v.active),
    });
    action.setError('');
    action.setSuccess('');
    setEditing(v);
  };

  const set = (key) => (e) => setForm((cur) => ({ ...cur, [key]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      discountType: form.discountType,
      discountValue: Number(form.discountValue) || 0,
      maxDiscountAmount:
        form.discountType === 'PERCENT' && form.maxDiscountAmount !== ''
          ? Number(form.maxDiscountAmount)
          : null,
      minOrderAmount: Math.max(0, Number(form.minOrderAmount) || 0),
      usageLimit: form.usageLimit !== '' ? Number(form.usageLimit) : null,
      perUserLimit: Math.max(1, Number(form.perUserLimit) || 1),
      startsAt: toIsoOrNull(form.startsAt),
      endsAt: toIsoOrNull(form.endsAt),
      active: Boolean(form.active),
    };
    const isNew = editing === 'new';
    const res = await action.run(
      () => (isNew ? api.admin.createVoucher(payload) : api.admin.updateVoucher(editing.id, payload)),
      isNew ? 'Đã tạo mã giảm giá.' : 'Đã cập nhật mã giảm giá.'
    );
    if (res.ok) {
      setEditing(null);
      reload();
    }
  };

  const toggleActive = async (v) => {
    const res = await action.run(
      () => api.admin.setVoucherActive(v.id, !v.active),
      v.active ? 'Đã tạm ngưng mã giảm giá.' : 'Đã kích hoạt lại mã giảm giá.'
    );
    if (res.ok) reload();
  };

  const remove = async (v) => {
    if (!window.confirm(`Xóa vĩnh viễn mã giảm giá ${v.code}?`)) return;
    const res = await action.run(() => api.admin.deleteVoucher(v.id), 'Đã xóa mã giảm giá.');
    if (res.ok) reload();
  };

  if (editing) {
    const isNew = editing === 'new';
    return (
      <div className="oc-page-form">
        <div className="oc-form-header">
          <div className="oc-form-header-left">
            <h1>{isNew ? 'Tạo mã giảm giá mới' : `Chỉnh sửa mã ${editing.code}`}</h1>
            <div className="oc-form-breadcrumb">
              <button type="button" onClick={() => setEditing(null)}>Mã giảm giá</button>
              <span>/</span>
              <span>{isNew ? 'Thêm mới' : editing.code}</span>
            </div>
          </div>
          <div className="oc-form-toolbar">
            <button type="button" className="secondary admin-btn" onClick={() => setEditing(null)}>
              <Icon name="reply" size={14} /> Quay lại
            </button>
            <button type="submit" form="voucher-form" className="primary admin-btn" disabled={action.busy}>
              <Icon name="save" size={14} /> {action.busy ? 'Đang lưu…' : 'Lưu mã giảm giá'}
            </button>
          </div>
        </div>

        <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

        <div className="oc-card">
          <div className="oc-card-body">
            <form id="voucher-form" className="oc-form-horizontal" onSubmit={save}>
              <fieldset className="oc-fieldset">
                <legend>Thông tin mã giảm giá</legend>
                <Field label="Mã voucher *" htmlFor="vc-code" hint="Chỉ gồm chữ không dấu, số, dấu - hoặc _. Tự động in hoa.">
                  <input
                    id="vc-code"
                    required
                    maxLength="40"
                    placeholder="VD: QUBIX10, SALE200K"
                    value={form.code}
                    onChange={set('code')}
                  />
                </Field>
                <Field label="Tên chương trình *" htmlFor="vc-name">
                  <input id="vc-name" required maxLength="120" placeholder="Giảm 10% tối đa 500K" value={form.name} onChange={set('name')} />
                </Field>
                <Field label="Mô tả ngắn" htmlFor="vc-desc">
                  <input id="vc-desc" maxLength="500" placeholder="Áp dụng cho laptop và phụ kiện..." value={form.description} onChange={set('description')} />
                </Field>
              </fieldset>

              <fieldset className="oc-fieldset">
                <legend>Cấu hình mức giảm &amp; Giới hạn lượt dùng</legend>
                <Field label="Loại giảm giá" htmlFor="vc-type">
                  <select id="vc-type" value={form.discountType} onChange={set('discountType')}>
                    <option value="PERCENT">Giảm theo phần trăm (%)</option>
                    <option value="FIXED">Giảm trực tiếp tiền mặt (VNĐ)</option>
                  </select>
                </Field>
                <Field label={form.discountType === 'PERCENT' ? 'Phần trăm giảm (%) *' : 'Số tiền giảm (VNĐ) *'} htmlFor="vc-val">
                  <input
                    id="vc-val"
                    type="number"
                    min="1"
                    max={form.discountType === 'PERCENT' ? '100' : undefined}
                    required
                    value={form.discountValue}
                    onChange={set('discountValue')}
                  />
                </Field>
                {form.discountType === 'PERCENT' && (
                  <Field label="Trần giảm tối đa (VNĐ)" htmlFor="vc-cap" hint="Để trống nếu không giới hạn mức giảm tối đa.">
                    <input id="vc-cap" type="number" min="1" step="10000" value={form.maxDiscountAmount} onChange={set('maxDiscountAmount')} />
                  </Field>
                )}
                <Field label="Giá trị đơn tối thiểu (VNĐ)" htmlFor="vc-min">
                  <input id="vc-min" type="number" min="0" step="10000" required value={form.minOrderAmount} onChange={set('minOrderAmount')} />
                </Field>
                <Field label="Tổng số lượt dùng tối đa" htmlFor="vc-limit" hint="Để trống nếu không giới hạn tổng lượt dùng.">
                  <input id="vc-limit" type="number" min="1" value={form.usageLimit} onChange={set('usageLimit')} />
                </Field>
                <Field label="Giới hạn lượt / tài khoản *" htmlFor="vc-user-limit">
                  <input id="vc-user-limit" type="number" min="1" required value={form.perUserLimit} onChange={set('perUserLimit')} />
                </Field>
                <Field label="Thời gian bắt đầu" htmlFor="vc-start">
                  <input id="vc-start" type="datetime-local" value={form.startsAt} onChange={set('startsAt')} />
                </Field>
                <Field label="Thời gian kết thúc" htmlFor="vc-end">
                  <input id="vc-end" type="datetime-local" value={form.endsAt} onChange={set('endsAt')} />
                </Field>
                <Field label="Trạng thái" htmlFor="vc-active">
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 500 }}>
                    <input
                      id="vc-active"
                      type="checkbox"
                      checked={form.active}
                      onChange={(e) => setForm((cur) => ({ ...cur, active: e.target.checked }))}
                    />
                    Kích hoạt mã giảm giá ngay
                  </label>
                </Field>
              </fieldset>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const rows = (data || []).map((v) => {
    const st = STATE_LABELS[v.state] || STATE_LABELS.ACTIVE;
    const discountLabel =
      v.discountType === 'PERCENT'
        ? `${v.discountValue}%${v.maxDiscountAmount ? ` (tối đa ${money(v.maxDiscountAmount)})` : ''}`
        : money(v.discountValue);
    return {
      key: v.id,
      cells: [
        <code style={{ fontWeight: 700, color: '#d70018' }}>{v.code}</code>,
        <div>
          <b>{v.name}</b>
          {v.description && <div className="admin-muted" style={{ margin: '2px 0 0', fontSize: '12px' }}>{v.description}</div>}
        </div>,
        <b>{discountLabel}</b>,
        money(v.minOrderAmount),
        <span>
          <b>{v.usedCount}</b> / {v.usageLimit ?? '∞'}
          <div className="admin-muted" style={{ margin: 0, fontSize: '11px' }}>{v.perUserLimit} lượt/tài khoản</div>
        </span>,
        <span style={{ fontSize: '12px' }}>
          {v.startsAt ? formatDateTime(v.startsAt) : 'Ngay lập tức'} → {v.endsAt ? formatDateTime(v.endsAt) : 'Không giới hạn'}
        </span>,
        <span className={`admin-status ${st.cls}`}>{st.label}</span>,
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button type="button" className="admin-action" onClick={() => openEdit(v)}>Sửa</button>
          <button type="button" className="admin-action" onClick={() => toggleActive(v)}>
            {v.active ? 'Tạm ngưng' : 'Kích hoạt'}
          </button>
          {v.usedCount === 0 && (
            <button type="button" className="admin-action danger" onClick={() => remove(v)}>Xóa</button>
          )}
        </div>,
      ],
    };
  });

  return (
    <>
      <PageHeading
        eyebrow="BÁN HÀNG & KHUYẾN MÃI"
        title="Quản lý mã giảm giá"
        description="Thiết lập mã giảm theo % (có trần tối đa) hoặc tiền mặt, điều kiện đơn tối thiểu, giới hạn lượt dùng và tự động hoàn lượt khi hủy đơn."
      >
        <button type="button" className="primary admin-btn" onClick={openCreate}>
          <Icon name="plus" size={14} /> Tạo mã giảm giá
        </button>
      </PageHeading>

      <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

      <div className="oc-card" style={{ marginBottom: '16px' }}>
        <div className="oc-card-body" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="search"
            placeholder="Tìm theo mã hoặc tên chương trình…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ flex: '1 1 240px', maxWidth: '360px' }}
          />
          <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} style={{ width: 'auto', minWidth: '180px' }}>
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang áp dụng</option>
            <option value="SCHEDULED">Chờ mở</option>
            <option value="EXHAUSTED">Hết lượt</option>
            <option value="EXPIRED">Hết hạn</option>
            <option value="INACTIVE">Tạm ngưng</option>
          </select>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading label="Đang tải danh sách mã giảm giá…" />
      ) : (
        <DataTable
          title={`Danh sách mã giảm giá (${rows.length})`}
          columns={['Mã', 'Chương trình', 'Mức giảm', 'Đơn tối thiểu', 'Lượt dùng', 'Hiệu lực', 'Trạng thái', 'Thao tác']}
          rows={rows}
          empty="Chưa có mã giảm giá nào. Nhấn Tạo mã giảm giá để thêm mới."
        />
      )}
    </>
  );
}
