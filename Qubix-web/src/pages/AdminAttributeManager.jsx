import { useState } from 'react';
import { api } from '../api/index.js';

const DISPLAY_TYPES = [
  { value: 'TEXT', label: 'Nút chữ' },
  { value: 'COLOR', label: 'Màu sắc' },
  { value: 'IMAGE', label: 'Ảnh đại diện' },
];

const codeFromName = (name, displayType = 'TEXT') => {
  const raw = name
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
  if (raw === 'mau_sac' || raw === 'mau' || (String(displayType).toUpperCase() === 'COLOR' && !raw)) return 'color';
  if (raw === 'cau_hinh') return 'configuration';
  return raw;
};
const displayTypeOf = (attribute) => (attribute.displayType || (attribute.code === 'color' ? 'COLOR' : 'TEXT')).toUpperCase();

export default function AttributeManager({ product, onUpdated }) {
  const [newAttributeName, setNewAttributeName] = useState('');
  const [newDisplayType, setNewDisplayType] = useState('TEXT');
  const [newValues, setNewValues] = useState({});
  const [newColorHex, setNewColorHex] = useState('#eceff3');
  const [attributeEdits, setAttributeEdits] = useState({});
  const [valueEdits, setValueEdits] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const run = async (action, successMessage) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await action();
      onUpdated(updated);
      setMessage(successMessage);
      return updated;
    } catch (err) {
      const fieldDetails = [...new Set(Object.values(err.fieldErrors || {}))];
      setError(fieldDetails.length
        ? `${err.message || 'Không thể cập nhật thuộc tính.'} ${fieldDetails.join(' ')}`
        : err.message || 'Không thể cập nhật thuộc tính.');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const addAttribute = async () => {
    const name = newAttributeName.trim();
    const code = codeFromName(name, newDisplayType);
    if (!name || !code) {
      setError('Vui lòng nhập tên nhóm thuộc tính hợp lệ.');
      return;
    }
    const updated = await run(
      () => api.admin.addProductAttribute(product.id, {
        code,
        name,
        displayType: newDisplayType,
        sortOrder: product.attributes?.length || 0,
      }),
      `Đã thêm nhóm thuộc tính ${name}.`
    );
    if (updated) setNewAttributeName('');
  };

  const saveAttribute = (attribute) => {
    const draft = attributeEdits[attribute.id] || attribute;
    run(
      () => api.admin.updateProductAttribute(product.id, attribute.code, {
        code: attribute.code,
        name: draft.name.trim(),
        sortOrder: attribute.sortOrder,
        displayType: displayTypeOf(draft),
      }),
      'Đã cập nhật nhóm thuộc tính.'
    ).then((updated) => {
      if (updated) setAttributeEdits((current) => {
        const next = { ...current };
        delete next[attribute.id];
        return next;
      });
    });
  };

  const deleteAttribute = (attribute) => {
    if (!window.confirm(`Xóa nhóm “${attribute.name}”? Nhóm đang được SKU sử dụng sẽ không thể xóa.`)) return;
    run(() => api.admin.deleteProductAttribute(product.id, attribute.code), 'Đã xóa nhóm thuộc tính.');
  };

  const reorderAttributes = (fromIndex, toIndex) => {
    const attributes = [...(product.attributes || [])];
    if (toIndex < 0 || toIndex >= attributes.length || fromIndex === toIndex) return;
    const [moved] = attributes.splice(fromIndex, 1);
    attributes.splice(toIndex, 0, moved);
    run(
      () => api.admin.reorderProductAttributes(product.id, attributes.map((attribute) => attribute.id)),
      'Đã cập nhật thứ tự nhóm thuộc tính.'
    );
  };

  const addValue = (attribute) => {
    const value = (newValues[attribute.code] || '').trim();
    if (!value) {
      setError('Vui lòng nhập giá trị thuộc tính.');
      return;
    }
    run(
      () => api.admin.addAttributeValue(product.id, attribute.code, {
        value,
        colorHex: displayTypeOf(attribute) === 'COLOR' ? newColorHex : null,
        active: true,
        sortOrder: attribute.values?.length || 0,
      }),
      `Đã thêm giá trị cho ${attribute.name}.`
    ).then((updated) => {
      if (updated) setNewValues((current) => ({ ...current, [attribute.code]: '' }));
    });
  };

  const saveValue = (attribute, value) => {
    const draft = valueEdits[value.id] || value;
    run(
      () => api.admin.updateAttributeValue(product.id, attribute.code, value.id, {
        value: draft.value.trim(),
        colorHex: displayTypeOf(attribute) === 'COLOR' ? draft.colorHex : null,
        active: draft.active !== false,
        sortOrder: draft.sortOrder,
      }),
      'Đã cập nhật giá trị thuộc tính.'
    ).then((updated) => {
      if (updated) setValueEdits((current) => {
        const next = { ...current };
        delete next[value.id];
        return next;
      });
    });
  };

  const deleteValue = (attribute, value) => {
    if (!window.confirm(`Xóa giá trị “${value.value}”? SKU đang sử dụng giá trị này sẽ được bảo vệ.`)) return;
    run(
      () => api.admin.deleteAttributeValue(product.id, attribute.code, value.id),
      'Đã xóa giá trị thuộc tính.'
    );
  };

  const reorderValues = (attribute, fromIndex, toIndex) => {
    const values = [...attribute.values];
    if (toIndex < 0 || toIndex >= values.length || fromIndex === toIndex) return;
    const [moved] = values.splice(fromIndex, 1);
    values.splice(toIndex, 0, moved);
    run(
      () => api.admin.reorderAttributeValues(product.id, attribute.code, values.map((value) => value.id)),
      'Đã cập nhật thứ tự giá trị.'
    );
  };

  const uploadValueImage = (value, file) => {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    run(
      () => api.admin.addAttributeValueImage(product.id, value.id, body),
      `Đã tải ảnh cho ${value.value}.`
    );
  };

  const removeValueImage = (value, image) => {
    if (!window.confirm(`Gỡ ảnh khỏi giá trị “${value.value}”?`)) return;
    run(
      () => api.admin.deleteAttributeValueImage(product.id, value.id, image.id),
      'Đã gỡ ảnh thuộc tính.'
    );
  };

  const reorderValueImage = (value, index, offset) => {
    const images = [...(value.images || [])];
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    [images[index], images[nextIndex]] = [images[nextIndex], images[index]];
    run(
      () => api.admin.reorderAttributeValueImages(product.id, value.id, images.map((image) => image.id)),
      'Đã cập nhật thứ tự ảnh.'
    );
  };

  return (
    <section className="admin-form-section">
      <h3>3. Thuộc tính bán hàng</h3>
      <p className="admin-muted">
        Tạo các nhóm thuộc tính phù hợp với sản phẩm. Mỗi giá trị được quản lý độc lập và có thể dùng trong nhiều SKU.
      </p>
      {error && <p className="admin-alert" role="alert">{error}</p>}
      {message && <p className="admin-success" role="status">{message}</p>}

      <div className="admin-attribute-groups">
        {(product.attributes || []).map((attribute, attributeIndex) => {
          const groupDraft = attributeEdits[attribute.id] || attribute;
          const supportsImages = ['COLOR', 'IMAGE'].includes(displayTypeOf(attribute));
          return (
            <section className="admin-attribute-group" key={attribute.id} aria-labelledby={`attribute-${attribute.id}-title`}>
              <div className="admin-attribute-group-heading">
                <div className="admin-attribute-group-order">
                  <button type="button" aria-label={`Di chuyển ${attribute.name} lên`} disabled={busy || attributeIndex === 0} onClick={() => reorderAttributes(attributeIndex, attributeIndex - 1)}>↑</button>
                  <button type="button" aria-label={`Di chuyển ${attribute.name} xuống`} disabled={busy || attributeIndex === product.attributes.length - 1} onClick={() => reorderAttributes(attributeIndex, attributeIndex + 1)}>↓</button>
                </div>
                <input
                  id={`attribute-${attribute.id}-title`}
                  aria-label={`Tên nhóm ${attribute.name}`}
                  maxLength="100"
                  value={groupDraft.name}
                  disabled={busy}
                  onChange={(event) => setAttributeEdits((current) => ({
                    ...current,
                    [attribute.id]: { ...groupDraft, name: event.target.value },
                  }))}
                />
                <select
                  aria-label={`Kiểu hiển thị ${attribute.name}`}
                  value={displayTypeOf(groupDraft)}
                  disabled={busy}
                  onChange={(event) => setAttributeEdits((current) => ({
                    ...current,
                    [attribute.id]: { ...groupDraft, displayType: event.target.value },
                  }))}
                >
                  {DISPLAY_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
                <div className="admin-row-actions">
                  <button type="button" className="admin-action" disabled={busy || !groupDraft.name?.trim()} onClick={() => saveAttribute(attribute)}>Lưu nhóm</button>
                  <button type="button" className="admin-action danger" disabled={busy} onClick={() => deleteAttribute(attribute)}>Xóa nhóm</button>
                </div>
              </div>

              {attribute.values?.length ? (
                <div className="admin-attribute-values">
                  {attribute.values.map((value, index) => {
                    const draft = valueEdits[value.id] || value;
                    return (
                      <article className="admin-attribute-value" key={value.id}>
                        <div className="admin-attribute-move">
                          <button type="button" aria-label={`Di chuyển ${value.value} lên`} disabled={busy || index === 0} onClick={() => reorderValues(attribute, index, index - 1)}>↑</button>
                          <button type="button" aria-label={`Di chuyển ${value.value} xuống`} disabled={busy || index === attribute.values.length - 1} onClick={() => reorderValues(attribute, index, index + 1)}>↓</button>
                        </div>
                        {displayTypeOf(attribute) === 'COLOR' && (
                          <input
                            type="color"
                            aria-label={`Mã màu ${value.value}`}
                            value={/^#[0-9a-f]{6}$/i.test(draft.colorHex || '') ? draft.colorHex : '#eceff3'}
                            disabled={busy}
                            onChange={(event) => setValueEdits((current) => ({
                              ...current,
                              [value.id]: { ...draft, colorHex: event.target.value },
                            }))}
                          />
                        )}
                        <input
                          aria-label={`${attribute.name} ${value.value}`}
                          maxLength="120"
                          value={draft.value}
                          disabled={busy}
                          onChange={(event) => setValueEdits((current) => ({
                            ...current,
                            [value.id]: { ...draft, value: event.target.value },
                          }))}
                        />
                        <label className="admin-checkbox-field">
                          <input
                            type="checkbox"
                            checked={draft.active !== false}
                            disabled={busy}
                            onChange={(event) => setValueEdits((current) => ({
                              ...current,
                              [value.id]: { ...draft, active: event.target.checked },
                            }))}
                          />
                          Hoạt động
                        </label>
                        {supportsImages && (
                          <div className="admin-attribute-gallery">
                            {(value.images || []).map((image, imageIndex) => (
                              <figure key={image.id} className="admin-attribute-gallery-item">
                                <img src={image.url} alt={image.alt || value.value} />
                                <figcaption>{imageIndex === 0 ? 'Ảnh đại diện' : `Ảnh ${imageIndex + 1}`}</figcaption>
                                <div className="admin-attribute-image-move">
                                  <button type="button" aria-label={`Đưa ảnh ${imageIndex + 1} ${value.value} lên`} disabled={busy || imageIndex === 0} onClick={() => reorderValueImage(value, imageIndex, -1)}>↑</button>
                                  <button type="button" aria-label={`Đưa ảnh ${imageIndex + 1} ${value.value} xuống`} disabled={busy || imageIndex === value.images.length - 1} onClick={() => reorderValueImage(value, imageIndex, 1)}>↓</button>
                                </div>
                                <button type="button" className="admin-action danger" aria-label={`Gỡ ảnh ${value.value}`} disabled={busy} onClick={() => removeValueImage(value, image)}>×</button>
                              </figure>
                            ))}
                            <label className="secondary admin-btn">
                              + Ảnh đại diện / ảnh phụ
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                aria-label={`Thêm ảnh ${value.value}`}
                                disabled={busy || (value.images || []).length >= 8}
                                onChange={(event) => {
                                  uploadValueImage(value, event.target.files?.[0]);
                                  event.target.value = '';
                                }}
                                hidden
                              />
                            </label>
                          </div>
                        )}
                        <div className="admin-row-actions">
                          <button type="button" className="admin-action" disabled={busy || !draft.value.trim()} onClick={() => saveValue(attribute, value)}>Lưu</button>
                          <button type="button" className="admin-action danger" disabled={busy} onClick={() => deleteValue(attribute, value)}>Xóa</button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="admin-attribute-empty">Chưa có giá trị. Thêm giá trị để sử dụng khi tạo SKU.</p>
              )}

              <div className="admin-attribute-add">
                {displayTypeOf(attribute) === 'COLOR' && (
                  <input type="color" aria-label={`Mã màu mới ${attribute.name}`} value={newColorHex} disabled={busy} onChange={(event) => setNewColorHex(event.target.value)} />
                )}
                <input
                  aria-label={`Giá trị mới ${attribute.name}`}
                  placeholder={`Thêm giá trị cho ${attribute.name}`}
                  maxLength="120"
                  value={newValues[attribute.code] || ''}
                  disabled={busy}
                  onChange={(event) => setNewValues((current) => ({ ...current, [attribute.code]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addValue(attribute);
                    }
                  }}
                />
                <button type="button" className="secondary admin-btn" disabled={busy || !(newValues[attribute.code] || '').trim()} onClick={() => addValue(attribute)}>+ Thêm giá trị</button>
              </div>
            </section>
          );
        })}
      </div>

      <div className="admin-attribute-create">
        <input
          aria-label="Tên nhóm thuộc tính mới"
          placeholder="Ví dụ: Dung lượng, Chất liệu, Kích thước"
          maxLength="100"
          value={newAttributeName}
          disabled={busy}
          onChange={(event) => setNewAttributeName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addAttribute();
            }
          }}
        />
        <select aria-label="Kiểu hiển thị nhóm mới" value={newDisplayType} disabled={busy} onChange={(event) => setNewDisplayType(event.target.value)}>
          {DISPLAY_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
        <button type="button" className="secondary admin-btn" disabled={busy || !newAttributeName.trim()} onClick={addAttribute}>+ Thêm nhóm thuộc tính</button>
      </div>
    </section>
  );
}
