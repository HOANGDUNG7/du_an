import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api/index.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useAsync } from '../../lib/useAsync.js';
import { isValidVnPhone, normalizeText, VN_PHONE_ERROR } from '../../lib/format.js';
import { VN_PROVINCES, formatFullAddress, getDistricts, getWards } from '../../data/vnLocations.js';
import { EmptyState, ErrorState, Field, Loading } from '../ui/common.jsx';

export const EMPTY_ADDRESS = {
  fullName: '',
  phone: '',
  province: '',
  district: '',
  ward: '',
  addressLine: '',
  isDefault: false,
};

const addressApi = () => api.addresses || api.me?.addresses;

/**
 * Ô nhập địa giới hành chính lai (Hybrid Combobox):
 * Cho phép người dùng GÕ TRỰC TIẾP (tìm không dấu hoặc nhập tự do) HOẶC CHỌN từ danh sách chuẩn hóa.
 */
export function LocationComboField({
  id,
  label,
  value = '',
  options = [],
  placeholder = '',
  autoComplete,
  error,
  hint,
  onChange,
  onSelectOption,
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef(null);

  const filtered = useMemo(() => {
    const q = normalizeText(value);
    if (!q) return options;
    return options.filter((opt) => normalizeText(opt).includes(q));
  }, [options, value]);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const choose = (opt) => {
    if (onSelectOption) onSelectOption(opt);
    else onChange(opt);
    setOpen(false);
    setActiveIndex(-1);
  };

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setOpen(true);
      setActiveIndex(0);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) => (filtered.length ? (idx <= 0 ? filtered.length - 1 : idx - 1) : -1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      choose(filtered[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const listId = `${id}-listbox`;

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint}>
      <div className="location-combo" ref={wrapRef}>
        <div className="location-combo-input-wrap">
          <input
            id={id}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listId}
            autoComplete={autoComplete || 'off'}
            placeholder={placeholder}
            value={value}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onChange(e.target.value);
              setOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={onKeyDown}
          />
          {value && (
            <button
              type="button"
              className="location-combo-clear"
              aria-label={`Xóa ${label}`}
              tabIndex={-1}
              onClick={() => {
                if (onSelectOption) onSelectOption('');
                else onChange('');
                setOpen(true);
              }}
            >
              ×
            </button>
          )}
          <button
            type="button"
            className="location-combo-toggle"
            aria-label={`Mở danh sách ${label}`}
            tabIndex={-1}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? '▴' : '▾'}
          </button>
        </div>

        {open && (
          <ul id={listId} role="listbox" className="location-combo-menu">
            {filtered.length > 0 ? (
              filtered.map((opt, idx) => (
                <li
                  key={opt}
                  role="option"
                  aria-selected={normalizeText(opt) === normalizeText(value)}
                  className={`location-combo-option${idx === activeIndex ? ' active' : ''}${
                    normalizeText(opt) === normalizeText(value) ? ' selected' : ''
                  }`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(opt);
                  }}
                >
                  <span>{opt}</span>
                  {normalizeText(opt) === normalizeText(value) && <em aria-hidden="true">✓</em>}
                </li>
              ))
            ) : (
              <li className="location-combo-empty">
                {options.length
                  ? `Không có mục trùng sẵn — bạn có thể giữ nguyên "${value}" để nhập trực tiếp.`
                  : 'Nhập trực tiếp hoặc chọn cấp hành chính phía trên để xem gợi ý.'}
              </li>
            )}
          </ul>
        )}
      </div>
    </Field>
  );
}

export function AddressForm({ value, onChange, errors = {} }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const districtOptions = useMemo(() => getDistricts(value.province), [value.province]);
  const wardOptions = useMemo(() => getWards(value.province, value.district), [value.province, value.district]);

  return (
    <div className="form-grid">
      <Field label="Họ tên người nhận" htmlFor="a-name" error={errors.fullName}>
        <input id="a-name" autoComplete="name" placeholder="Nguyễn Văn A" value={value.fullName || ''} onChange={set('fullName')} />
      </Field>
      <Field label="Số điện thoại" htmlFor="a-phone" error={errors.phone}>
        <input id="a-phone" inputMode="tel" autoComplete="tel" placeholder="0901234567" value={value.phone || ''} onChange={set('phone')} />
      </Field>

      <LocationComboField
        id="a-province"
        label="Tỉnh/Thành phố"
        placeholder="Chọn hoặc nhập Tỉnh/Thành phố…"
        value={value.province || ''}
        options={VN_PROVINCES}
        error={errors.province}
        onChange={(province) => onChange({ ...value, province })}
        onSelectOption={(province) => {
          const changed = normalizeText(province) !== normalizeText(value.province);
          onChange({
            ...value,
            province,
            district: changed ? '' : value.district || '',
            ward: changed ? '' : value.ward || '',
          });
        }}
      />

      <LocationComboField
        id="a-district"
        label="Quận/Huyện"
        placeholder="Chọn hoặc nhập Quận/Huyện…"
        value={value.district || ''}
        options={districtOptions}
        error={errors.district}
        onChange={(district) => onChange({ ...value, district })}
        onSelectOption={(district) => {
          const changed = normalizeText(district) !== normalizeText(value.district);
          onChange({
            ...value,
            district,
            ward: changed ? '' : value.ward || '',
          });
        }}
      />

      <LocationComboField
        id="a-ward"
        label="Phường/Xã"
        placeholder="Chọn hoặc nhập Phường/Xã…"
        value={value.ward || ''}
        options={wardOptions}
        error={errors.ward}
        onChange={(ward) => onChange({ ...value, ward })}
        onSelectOption={(ward) => onChange({ ...value, ward })}
      />

      <Field label="Địa chỉ chi tiết (số nhà, tên đường)" htmlFor="a-line" error={errors.addressLine}>
        <input
          id="a-line"
          autoComplete="street-address"
          placeholder="Số nhà, tòa nhà, tên đường…"
          value={value.addressLine || ''}
          onChange={set('addressLine')}
        />
      </Field>
    </div>
  );
}

/**
 * Module Địa chỉ (Tách riêng khỏi Hồ sơ cá nhân) — CRUD riêng:
 * Thêm / Sửa / Xoá / Đặt mặc định.
 */
export function AddressBook() {
  const { user } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => addressApi().list(), []);
  const [editing, setEditing] = useState(null); // null | 'new' | address
  const [form, setForm] = useState(EMPTY_ADDRESS);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const open = (a) => {
    setEditing(a || 'new');
    setForm(
      a
        ? { ...EMPTY_ADDRESS, ...a }
        : {
            ...EMPTY_ADDRESS,
            fullName: user?.fullName || '',
            phone: user?.phone || '',
            isDefault: !(data && data.length),
          }
    );
    setErrors({});
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const client = addressApi();
      const payload = {
        ...form,
        fullName: (form.fullName || '').trim(),
        phone: (form.phone || '').trim(),
        province: (form.province || '').trim(),
        district: (form.district || '').trim(),
        ward: (form.ward || '').trim(),
        addressLine: (form.addressLine || '').trim(),
      };
      if (!isValidVnPhone(payload.phone)) {
        setErrors({ phone: VN_PHONE_ERROR });
        toast(VN_PHONE_ERROR, 'error');
        return;
      }
      if (editing === 'new') await client.create(payload);
      else await client.update(editing.id, payload);
      toast('Đã lưu địa chỉ nhận hàng');
      setEditing(null);
      reload();
    } catch (err) {
      setErrors(err.fieldErrors || {});
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (a) => {
    if (!window.confirm('Xóa địa chỉ này? Các đơn đã đặt không bị ảnh hưởng.')) return;
    try {
      await addressApi().remove(a.id);
      toast('Đã xóa địa chỉ');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const makeDefault = async (a) => {
    try {
      const client = addressApi();
      if (client.setDefault) {
        try {
          await client.setDefault(a.id);
        } catch {
          await client.update(a.id, { ...a, isDefault: true });
        }
      } else {
        await client.update(a.id, { ...a, isDefault: true });
      }
      toast('Đã đặt làm địa chỉ mặc định');
      reload();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const addresses = data || [];

  return (
    <section className="panel-card">
      <div className="panel-head">
        <div>
          <h2>Sổ địa chỉ nhận hàng</h2>
          <p className="hint" style={{ marginTop: '4px' }}>
            Quản lý riêng địa chỉ nhận hàng (Tỉnh/Thành – Quận/Huyện – Phường/Xã) để tự động chọn khi thanh toán.
          </p>
        </div>
        {!editing && (
          <button type="button" className="primary" onClick={() => open(null)}>
            + Thêm địa chỉ mới
          </button>
        )}
      </div>

      {editing && (
        <form onSubmit={submit} noValidate className="inline-form address-edit-card">
          <h3>{editing === 'new' ? 'Thêm địa chỉ nhận hàng mới' : 'Cập nhật địa chỉ nhận hàng'}</h3>
          <AddressForm value={form} onChange={setForm} errors={errors} />
          <label className="check-line">
            <input
              type="checkbox"
              checked={!!form.isDefault}
              onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            />
            Đặt làm địa chỉ nhận hàng mặc định
          </label>
          <div className="btn-row" style={{ marginTop: '12px' }}>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu địa chỉ'}
            </button>
            <button type="button" className="secondary" onClick={() => setEditing(null)} disabled={busy}>
              Hủy
            </button>
          </div>
        </form>
      )}

      {!editing && !addresses.length && (
        <EmptyState
          title="Bạn chưa lưu địa chỉ nhận hàng nào"
          action={
            <button type="button" className="primary" onClick={() => open(null)}>
              + Thêm địa chỉ đầu tiên
            </button>
          }
        >
          Thêm sẵn địa chỉ để tự động điền thông tin mỗi khi đặt mua sản phẩm.
        </EmptyState>
      )}

      {!editing &&
        addresses.map((a) => (
          <div className="address-row" key={a.id}>
            <div>
              <b>{a.fullName}</b> · <span>{a.phone}</span>{' '}
              {a.isDefault && <em className="tag">Mặc định</em>}
              <p>{formatFullAddress(a)}</p>
            </div>
            <div className="row-actions">
              {!a.isDefault && (
                <button type="button" className="link-button" onClick={() => makeDefault(a)}>
                  Đặt mặc định
                </button>
              )}
              <button type="button" className="link-button" onClick={() => open(a)}>
                Chỉnh sửa
              </button>
              <button type="button" className="link-button danger" onClick={() => remove(a)}>
                Xóa
              </button>
            </div>
          </div>
        ))}
    </section>
  );
}

/**
 * Component dùng lại khi Checkout: chọn địa chỉ đã lưu hoặc nhập địa chỉ mới.
 */
export function CheckoutAddressSelector({
  saved = [],
  addressId,
  onSelectAddressId,
  form,
  onChangeForm,
  save,
  onChangeSave,
  errors = {},
}) {
  return (
    <section className="panel-card">
      <h2>1. Địa chỉ nhận hàng</h2>
      {saved.map((a) => (
        <label key={a.id} className={`choice${addressId === a.id ? ' on' : ''}`}>
          <input
            type="radio"
            name="address"
            checked={addressId === a.id}
            onChange={() => onSelectAddressId(a.id)}
          />
          <span>
            <b>{a.fullName}</b> · {a.phone} {a.isDefault && <em className="tag">Mặc định</em>}
            <br />
            <small>{formatFullAddress(a)}</small>
          </span>
        </label>
      ))}
      {saved.length > 0 && (
        <label className={`choice${addressId === null ? ' on' : ''}`}>
          <input
            type="radio"
            name="address"
            checked={addressId === null}
            onChange={() => onSelectAddressId(null)}
          />
          <span>
            <b>Dùng địa chỉ khác</b>
          </span>
        </label>
      )}
      {addressId === null && (
        <>
          <AddressForm value={form} onChange={onChangeForm} errors={errors} />
          <label className="check-line">
            <input type="checkbox" checked={save} onChange={(e) => onChangeSave(e.target.checked)} /> Lưu vào sổ địa chỉ
          </label>
        </>
      )}
    </section>
  );
}
