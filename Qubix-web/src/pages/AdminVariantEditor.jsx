import { Fragment, useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { money } from '../lib/format.js';
import { generateQubixSku, validateVariantFields } from '../lib/catalogStandards.js';
import { Field } from '../components/ui/common.jsx';
import { STATUS_LABEL } from './adminProductUtils.js';

const valueLabel = (attributes, ids = []) =>
  attributes.flatMap((attribute) => (attribute.values || [])
    .filter((value) => ids.includes(value.id))
    .map((value) => `${attribute.name}: ${value.value}`))
    .join(' · ') || 'Mặc định';

const displayTypeOf = (attribute) => (attribute.displayType || (attribute.code === 'color' ? 'COLOR' : 'TEXT')).toUpperCase();
const comboKey = (ids = []) => [...ids].map(Number).sort((a, b) => a - b).join(',');

export function VariantFields({
  value,
  onChange,
  initialStock = false,
  idPrefix = 'variant',
  formId,
  attributes = [],
  onGenerateSku = null,
}) {
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });
  const validation = validateVariantFields(value);
  const showSkuError = Boolean(validation.sku && value.sku !== undefined && String(value.sku).trim() !== '');
  const showPriceError = Boolean(validation.price && value.price !== undefined && value.price !== '');
  const showPromoError = Boolean(validation.promoPrice);

  return (
    <div className="admin-form-grid">
      <Field label="Mã SKU *" htmlFor={`${idPrefix}-sku`}>
        <div className="admin-sku-input-group">
          <input
            form={formId}
            id={`${idPrefix}-sku`}
            required
            maxLength="50"
            placeholder="QBX-LAP-LEN-LOQ15-BLK"
            aria-invalid={showSkuError || undefined}
            className={showSkuError ? 'admin-input-invalid' : ''}
            value={value.sku || ''}
            onChange={set('sku')}
          />
          {onGenerateSku && (
            <button
              type="button"
              className="secondary admin-sku-gen-btn"
              onClick={onGenerateSku}
              title="Tự động tạo mã SKU chuẩn QBX"
            >
              Tạo SKU QBX
            </button>
          )}
        </div>
        {showSkuError && <small className="admin-field-error" role="alert">{validation.sku}</small>}
      </Field>
      {attributes.map((attribute) => (
        <Field key={attribute.id} label={attribute.name} htmlFor={`${idPrefix}-attribute-${attribute.id}`}>
          <select
            form={formId}
            id={`${idPrefix}-attribute-${attribute.id}`}
            value={(value.attributeValueIds || []).find((id) => attribute.values?.some((item) => item.id === Number(id))) || ''}
            onChange={(event) => {
              const ids = (value.attributeValueIds || []).filter((id) => !attribute.values?.some((item) => item.id === Number(id)));
              if (event.target.value) ids.push(Number(event.target.value));
              onChange({ ...value, attributeValueIds: ids });
            }}
          >
            <option value="">Không dùng thuộc tính này</option>
            {(attribute.values || []).filter((item) => item.active !== false).map((item) => (
              <option key={item.id} value={item.id}>{item.value}</option>
            ))}
          </select>
        </Field>
      ))}
      <Field label="Giá niêm yết (₫) *" htmlFor={`${idPrefix}-price`}>
        <input
          form={formId}
          id={`${idPrefix}-price`}
          type="number"
          min="1"
          step="1"
          required
          placeholder="21990000"
          aria-invalid={showPriceError || undefined}
          className={showPriceError ? 'admin-input-invalid' : ''}
          value={value.price ?? ''}
          onChange={set('price')}
        />
        {showPriceError && <small className="admin-field-error" role="alert">{validation.price}</small>}
      </Field>
      <Field label="Giá khuyến mãi (₫)" htmlFor={`${idPrefix}-promo`}>
        <input
          form={formId}
          id={`${idPrefix}-promo`}
          type="number"
          min="0"
          step="1"
          placeholder="Để trống nếu không giảm"
          aria-invalid={showPromoError || undefined}
          className={showPromoError ? 'admin-input-invalid' : ''}
          value={value.promoPrice ?? ''}
          onChange={set('promoPrice')}
        />
        {showPromoError && <small className="admin-field-error" role="alert">{validation.promoPrice}</small>}
      </Field>
      {initialStock && (
        <Field label="Số lượng ban đầu" htmlFor={`${idPrefix}-stock`}>
          <input form={formId} id={`${idPrefix}-stock`} type="number" min="0" step="1" placeholder="0" value={value.stock ?? 0} onChange={set('stock')} />
          <small className="hint">Để 0 nếu chưa nhập hàng.</small>
        </Field>
      )}
    </div>
  );
}

function VariantRow({
  variant,
  attributes,
  draft,
  onDraftChange,
  busy,
  onAction,
  onInventoryChanged,
  formId,
  skuContext,
}) {
  const [open, setOpen] = useState(false);
  const [stockDelta, setStockDelta] = useState('');
  const [stockReason, setStockReason] = useState('RESTOCK');
  const [stockDescription, setStockDescription] = useState('');
  const [stockError, setStockError] = useState('');
  const label = valueLabel(attributes, variant.attributeValueIds || []);
  const colorAttribute = attributes.find((attribute) => displayTypeOf(attribute) === 'COLOR');
  const colorValue = colorAttribute?.values?.find((item) => variant.attributeValueIds?.includes(item.id));
  const previewImage = variant.imageOverrideUrl || variant.imageUrl || colorValue?.images?.[0]?.url;
  const adjustStock = async (event) => {
    event.preventDefault();
    const delta = Number(stockDelta);
    if (!Number.isInteger(delta) || delta === 0) {
      setStockError('Nhập số lượng thay đổi khác 0.');
      return;
    }
    if ((stockReason === 'RESTOCK' && delta < 0) || (stockReason === 'DAMAGED' && delta > 0)) {
      setStockError('Số lượng tăng dùng lý do nhập hàng; số lượng giảm dùng lý do hàng hỏng hoặc khác.');
      return;
    }
    setStockError('');
    const saved = await onAction(
      () => api.admin.adjustStock(variant.id, { delta, reason: stockReason, description: stockDescription.trim() }),
      `Đã điều chỉnh tồn kho ${variant.sku}.`
    );
    if (saved) {
      setStockDelta('');
      setStockDescription('');
      onInventoryChanged();
    }
  };

  return (
    <Fragment key={variant.id}>
      <tr>
        <td>
          {previewImage ? <img className="admin-variant-table-image" src={previewImage} alt="" /> : (
            <span className="admin-color-dot" style={{ backgroundColor: colorValue?.colorHex || '#eceff3' }} />
          )}
        </td>
        <td><code>{variant.sku}</code></td>
        <td>{label}</td>
        <td>{money(variant.price)}</td>
        <td>{variant.promoPrice ? money(variant.promoPrice) : '—'}</td>
        <td>{variant.stock}</td>
        <td><span className={`admin-status status-${variant.status?.toLowerCase()}`}>{STATUS_LABEL[variant.status] || variant.status}</span></td>
        <td>
          <button type="button" className="admin-action" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
            {open ? 'Thu gọn' : 'Chỉnh sửa'}
          </button>
        </td>
      </tr>
      {open && (
        <tr className="admin-variant-expanded">
          <td colSpan="8">
            <div className="admin-variant-detail">
              <VariantFields
                value={{ ...variant, ...draft }}
                onChange={onDraftChange}
                idPrefix={`variant-${variant.id}`}
                formId={formId}
                attributes={attributes}
                onGenerateSku={skuContext ? () => {
                  const merged = { ...variant, ...draft };
                  const variantLabel = valueLabel(attributes, merged.attributeValueIds || []);
                  const generated = generateQubixSku({ ...skuContext, variantLabel });
                  onDraftChange({ ...merged, sku: generated });
                } : null}
              />
              <div className="admin-variant-image-override">
                <div>
                  <b>Ảnh riêng cho SKU (không bắt buộc)</b>
                  <small>Nếu không có ảnh riêng, phiên bản sẽ dùng ảnh của giá trị thuộc tính ảnh/màu.</small>
                </div>
                {variant.imageOverrideUrl && <img src={variant.imageOverrideUrl} alt={`Ảnh riêng ${variant.sku}`} />}
                <label className="secondary admin-btn">
                  {variant.imageOverrideUrl ? 'Thay ảnh riêng' : 'Tải ảnh riêng'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label={`Tải ảnh riêng SKU ${variant.sku}`}
                    disabled={busy}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        const body = new FormData();
                        body.append('file', file);
                        onAction(() => api.admin.addVariantImage(variant.id, body), `Đã cập nhật ảnh riêng ${variant.sku}.`);
                      }
                      event.target.value = '';
                    }}
                    hidden
                  />
                </label>
                {variant.imageOverrideUrl && (
                  <button
                    type="button"
                    className="admin-action danger"
                    disabled={busy}
                    onClick={() => window.confirm(`Gỡ ảnh riêng của SKU ${variant.sku}?`) &&
                      onAction(() => api.admin.deleteVariantImage(variant.id), `Đã gỡ ảnh riêng ${variant.sku}.`)}
                  >
                    Gỡ ảnh riêng
                  </button>
                )}
              </div>
              <form className="admin-stock-adjust" onSubmit={adjustStock}>
                <h4>
                  <span>Điều chỉnh nhanh tồn kho</span>
                  <span style={{ color: 'var(--admin-orange)', fontWeight: 600 }}>Tồn hiện có: {variant.stock}</span>
                </h4>
                {stockError && <p className="admin-alert" role="alert">{stockError}</p>}
                <div className="admin-stock-grid">
                  <Field label="Số lượng (+/-)" htmlFor={`variant-${variant.id}-delta`}>
                    <input id={`variant-${variant.id}-delta`} type="number" step="1" required placeholder="+10 hoặc -5" value={stockDelta} onChange={(event) => setStockDelta(event.target.value)} />
                  </Field>
                  <Field label="Lý do" htmlFor={`variant-${variant.id}-reason`}>
                    <select id={`variant-${variant.id}-reason`} value={stockReason} onChange={(event) => setStockReason(event.target.value)}>
                      <option value="RESTOCK">Nhập hàng (+)</option>
                      <option value="DAMAGED">Hàng lỗi / hỏng (-)</option>
                      <option value="OTHER">Lý do khác</option>
                    </select>
                  </Field>
                  <Field label="Ghi chú điều chỉnh" htmlFor={`variant-${variant.id}-reason-note`}>
                    <input
                      id={`variant-${variant.id}-reason-note`}
                      required={stockReason === 'OTHER'}
                      maxLength="400"
                      placeholder="Ghi chú nội bộ…"
                      value={stockDescription}
                      onChange={(event) => setStockDescription(event.target.value)}
                    />
                  </Field>
                  <button type="submit" className="secondary admin-btn" disabled={busy}>Lưu tồn kho</button>
                </div>
              </form>
              <div className="admin-row-actions" style={{ marginTop: '16px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="admin-action"
                  disabled={busy}
                  onClick={() => onAction(
                    () => api.admin.setVariantStatus(
                      variant.id,
                      variant.status === 'ACTIVE' ? 'HIDDEN' : variant.status === 'HIDDEN' ? 'ACTIVE' : 'HIDDEN'
                    ),
                    'Đã cập nhật trạng thái phiên bản.'
                  )}
                >
                  {variant.status === 'ACTIVE' ? 'Ẩn phiên bản' : variant.status === 'HIDDEN' ? 'Bật phiên bản' : 'Khôi phục'}
                </button>
                <button
                  type="button"
                  className="admin-action danger"
                  disabled={busy}
                  onClick={() => window.confirm(`Xóa phiên bản SKU ${variant.sku}? Nếu đã phát sinh đơn hàng, hệ thống sẽ từ chối.`) &&
                    onAction(() => api.admin.deleteVariant(variant.id), 'Đã xóa phiên bản.')}
                >
                  Xóa phiên bản
                </button>
              </div>
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}

export function VariantTable({
  variants,
  attributes,
  drafts,
  onDraftChange,
  busy,
  onAction,
  onInventoryChanged,
  formId,
  skuContext = null,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [valueFilters, setValueFilters] = useState({});
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return variants.filter((variant) => {
      if (statusFilter && variant.status !== statusFilter) return false;
      if (needle && !`${variant.sku} ${valueLabel(attributes, variant.attributeValueIds || [])}`.toLowerCase().includes(needle)) return false;
      return Object.entries(valueFilters).every(([attributeId, valueId]) => (
        !valueId || (variant.attributeValueIds || []).includes(Number(valueId))
      ));
    });
  }, [variants, attributes, query, statusFilter, valueFilters]);

  return (
    <>
      <div className="admin-variant-filters">
        <input aria-label="Tìm SKU" placeholder="Tìm theo SKU hoặc thuộc tính…" value={query} onChange={(event) => setQuery(event.target.value)} />
        {attributes.map((attribute) => (
          <select
            key={attribute.id}
            aria-label={`Lọc theo ${attribute.name}`}
            value={valueFilters[attribute.id] || ''}
            onChange={(event) => setValueFilters((current) => ({ ...current, [attribute.id]: event.target.value }))}
          >
            <option value="">Tất cả {attribute.name.toLowerCase()}</option>
            {(attribute.values || []).map((value) => <option key={value.id} value={value.id}>{value.value}</option>)}
          </select>
        ))}
        <select aria-label="Lọc trạng thái SKU" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Mọi trạng thái</option>
          <option value="ACTIVE">Đang bán</option>
          <option value="HIDDEN">Đang ẩn</option>
          <option value="DISCONTINUED">Ngừng kinh doanh</option>
        </select>
      </div>
      {filtered.length ? (
        <div className="admin-variant-table-wrap">
          <table className="admin-variant-table">
            <thead>
              <tr>
                <th>Ảnh</th>
                <th>Mã SKU</th>
                <th>Thuộc tính phiên bản</th>
                <th>Giá niêm yết</th>
                <th>Giá khuyến mãi</th>
                <th>Tồn kho</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((variant) => (
                <VariantRow
                  key={variant.id}
                  variant={variant}
                  attributes={attributes}
                  draft={drafts[variant.id] || variant}
                  onDraftChange={(value) => onDraftChange(variant.id, value)}
                  busy={busy}
                  onAction={onAction}
                  onInventoryChanged={onInventoryChanged}
                  formId={formId}
                  skuContext={skuContext}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="admin-attribute-empty">{variants.length ? 'Không có SKU khớp bộ lọc.' : 'Chưa có SKU nào cho sản phẩm này.'}</p>
      )}
    </>
  );
}

export function VariantComposer({ product, busy, onCreate, skuContext = null }) {
  const attributes = product.attributes || [];
  const [selectedValues, setSelectedValues] = useState({});
  const [drafts, setDrafts] = useState(null);
  const [error, setError] = useState('');
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const eligibleAttributes = attributes.filter((attribute) => (attribute.values || []).some((value) => value.active !== false));

  const generate = () => {
    setError('');
    setSubmittedOnce(false);
    const groups = eligibleAttributes
      .map((attribute) => (selectedValues[attribute.id] || []).map(Number))
      .filter((group) => group.length);
    if (eligibleAttributes.length && !groups.length) {
      setError('Chọn ít nhất một giá trị thuộc tính để tạo tổ hợp.');
      setDrafts(null);
      return;
    }
    let combinations = groups.reduce((result, group) =>
      result.flatMap((partial) => group.map((id) => [...partial, id])), [[]]);
    if (!groups.length) combinations = [[]];

    const existing = new Set((product.variants || []).map((variant) => comboKey(variant.attributeValueIds || [])));
    const seen = new Set();
    combinations = combinations.filter((ids) => {
      const key = comboKey(ids);
      if (existing.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!combinations.length) {
      setDrafts([]);
      setError('Không có tổ hợp mới. Các tổ hợp đã tồn tại được bỏ qua.');
      return;
    }
    setDrafts(combinations.map((attributeValueIds) => ({
      sku: '',
      attributeValueIds,
      name: valueLabel(attributes, attributeValueIds),
      price: '',
      promoPrice: '',
      stock: 0,
    })));
  };

  const updateDraft = (index, key, value) => {
    setDrafts((current) => current.map((draft, itemIndex) => itemIndex === index ? { ...draft, [key]: value } : draft));
  };

  const fillSkuForIndex = (index) => {
    setDrafts((current) => {
      if (!current) return current;
      const used = new Set(current.map((d, idx) => (idx === index ? '' : String(d.sku || '').trim().toUpperCase())));
      return current.map((draft, idx) => {
        if (idx !== index) return draft;
        const base = generateQubixSku({
          ...(skuContext || { productName: product?.name || '' }),
          variantLabel: valueLabel(attributes, draft.attributeValueIds),
        });
        let candidate = base;
        let suffix = 2;
        while (used.has(candidate)) {
          candidate = `${base.slice(0, 47)}-${suffix++}`;
        }
        return { ...draft, sku: candidate };
      });
    });
  };

  const fillEmptySkus = () => {
    setDrafts((current) => {
      if (!current) return current;
      const used = new Set(current.map((d) => String(d.sku || '').trim().toUpperCase()).filter(Boolean));
      return current.map((draft) => {
        if (String(draft.sku || '').trim()) return draft;
        const base = generateQubixSku({
          ...(skuContext || { productName: product?.name || '' }),
          variantLabel: valueLabel(attributes, draft.attributeValueIds),
        });
        let candidate = base;
        let suffix = 2;
        while (used.has(candidate)) {
          candidate = `${base.slice(0, 47)}-${suffix++}`;
        }
        used.add(candidate);
        return { ...draft, sku: candidate };
      });
    });
  };

  const hasInvalidDraft = useMemo(() => {
    if (!drafts?.length) return false;
    return drafts.some((draft) => {
      const v = validateVariantFields(draft);
      const stock = Number(draft.stock);
      return !v.isValid || !Number.isInteger(stock) || stock < 0;
    });
  }, [drafts]);

  const submit = async () => {
    setError('');
    setSubmittedOnce(true);
    if (!drafts?.length) {
      setError('Hãy tạo và kiểm tra ít nhất một tổ hợp trước khi xác nhận.');
      return;
    }
    const skuSet = new Set();
    for (const draft of drafts) {
      const check = validateVariantFields(draft);
      const stock = Number(draft.stock);
      if (check.sku) {
        setError(check.sku);
        return;
      }
      if (check.price) {
        setError(`SKU ${check.normalizedSku}: ${check.price}`);
        return;
      }
      if (check.promoPrice) {
        setError(`SKU ${check.normalizedSku}: ${check.promoPrice}`);
        return;
      }
      if (!Number.isInteger(stock) || stock < 0) {
        setError(`Tồn kho của SKU ${check.normalizedSku} phải là số nguyên không âm.`);
        return;
      }
      if (skuSet.has(check.normalizedSku)) {
        setError(`Mã SKU ${check.normalizedSku} bị trùng trong danh sách.`);
        return;
      }
      skuSet.add(check.normalizedSku);
    }
    const created = await onCreate(drafts.map((draft) => ({
      sku: draft.sku.trim().toUpperCase(),
      attributeValueIds: draft.attributeValueIds,
      price: Number(draft.price),
      promoPrice: draft.promoPrice === '' ? null : Number(draft.promoPrice),
      stock: Number(draft.stock) || 0,
    })));
    if (created) {
      setDrafts(null);
      setSubmittedOnce(false);
    }
  };

  return (
    <section className="admin-variant-composer" aria-labelledby="variant-composer-title">
      <h4 id="variant-composer-title">Tạo tổ hợp phiên bản</h4>
      <p className="admin-muted">Chọn các giá trị muốn kinh doanh. Hệ thống tạo tổ hợp gợi ý; bạn có thể bỏ từng tổ hợp trước khi xác nhận.</p>
      {eligibleAttributes.length ? (
        <div className="admin-variant-selection-groups">
          {eligibleAttributes.map((attribute) => (
            <fieldset key={attribute.id}>
              <legend>{attribute.name}</legend>
              {(attribute.values || []).filter((value) => value.active !== false).map((value) => {
                const checked = (selectedValues[attribute.id] || []).includes(value.id);
                return (
                  <label key={value.id} className="admin-variant-value-option">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={busy}
                      onChange={(event) => setSelectedValues((current) => {
                        const values = new Set(current[attribute.id] || []);
                        if (event.target.checked) values.add(value.id);
                        else values.delete(value.id);
                        return { ...current, [attribute.id]: [...values] };
                      })}
                    />
                    {displayTypeOf(attribute) === 'COLOR' && <i style={{ backgroundColor: value.colorHex || '#eceff3' }} />}
                    {value.value}
                  </label>
                );
              })}
            </fieldset>
          ))}
        </div>
      ) : (
        <p className="admin-attribute-empty">Chưa có nhóm thuộc tính đang hoạt động. Bạn có thể tạo SKU mặc định cho sản phẩm này.</p>
      )}
      {error && <p className="admin-alert" role="alert">{error}</p>}
      <button type="button" className="secondary admin-btn" disabled={busy} onClick={generate}>Tạo tổ hợp</button>

      {drafts?.length > 0 && (
        <div className="admin-variant-preview">
          <div className="admin-variant-preview-head">
            <h5>{drafts.length} tổ hợp mới cần kiểm tra</h5>
            <button
              type="button"
              className="secondary admin-sku-gen-btn"
              onClick={fillEmptySkus}
              disabled={busy}
            >
              Sinh SKU QBX cho dòng trống
            </button>
          </div>
          {drafts.map((draft, index) => {
            const check = validateVariantFields(draft);
            const showSkuErr = Boolean(check.sku && (submittedOnce || String(draft.sku || '').trim() !== ''));
            const showPriceErr = Boolean(check.price && (submittedOnce || draft.price !== ''));
            const showPromoErr = Boolean(check.promoPrice);
            return (
            <div className="admin-variant-preview-item" key={comboKey(draft.attributeValueIds)}>
              <div className="admin-variant-preview-row">
                <strong>{valueLabel(attributes, draft.attributeValueIds)}</strong>
                <label>
                  <span>Mã SKU *</span>
                  <div className="admin-sku-input-group">
                    <input
                      maxLength="50"
                      placeholder="QBX-..."
                      aria-invalid={showSkuErr || undefined}
                      className={showSkuErr ? 'admin-input-invalid' : ''}
                      value={draft.sku}
                      onChange={(event) => updateDraft(index, 'sku', event.target.value)}
                    />
                    <button
                      type="button"
                      className="secondary admin-sku-gen-btn"
                      onClick={() => fillSkuForIndex(index)}
                      title="Tạo mã SKU chuẩn QBX cho dòng này"
                    >
                      Tạo SKU QBX
                    </button>
                  </div>
                </label>
                <label>
                  <span>Giá niêm yết *</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    aria-invalid={showPriceErr || undefined}
                    className={showPriceErr ? 'admin-input-invalid' : ''}
                    value={draft.price}
                    onChange={(event) => updateDraft(index, 'price', event.target.value)}
                  />
                </label>
                <label>
                  <span>Giá khuyến mãi</span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-invalid={showPromoErr || undefined}
                    className={showPromoErr ? 'admin-input-invalid' : ''}
                    value={draft.promoPrice}
                    onChange={(event) => updateDraft(index, 'promoPrice', event.target.value)}
                  />
                </label>
                <label>
                  <span>Tồn kho</span>
                  <input type="number" min="0" step="1" value={draft.stock} onChange={(event) => updateDraft(index, 'stock', event.target.value)} />
                </label>
                <button type="button" className="admin-action danger" aria-label={`Bỏ tổ hợp ${valueLabel(attributes, draft.attributeValueIds)}`} onClick={() => setDrafts((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Bỏ</button>
              </div>
              {(showSkuErr || showPriceErr || showPromoErr) && (
                <div className="admin-variant-row-errors" role="alert">
                  {showSkuErr && <small className="admin-field-error">{check.sku}</small>}
                  {showPriceErr && <small className="admin-field-error">{check.price}</small>}
                  {showPromoErr && <small className="admin-field-error">{check.promoPrice}</small>}
                </div>
              )}
            </div>
            );
          })}
          <button
            type="button"
            className="primary admin-btn"
            disabled={busy || !drafts.length || (submittedOnce && hasInvalidDraft)}
            onClick={submit}
          >
            {busy ? 'Đang tạo SKU…' : `Xác nhận tạo ${drafts.length} SKU`}
          </button>
        </div>
      )}
    </section>
  );
}
