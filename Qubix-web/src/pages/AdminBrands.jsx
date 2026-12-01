import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';

import { ErrorState, Field, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { CATALOG_NAMES, DataTable, Feedback, FilterCard, FilterField, PageHeading, useAction } from './AdminShared.jsx';

const EMPTY_BRAND_FILTER = { q: '', status: '' };

export default function Brands() {
  const [draftFilter, setDraftFilter] = useState(EMPTY_BRAND_FILTER);
  const [appliedFilter, setAppliedFilter] = useState(EMPTY_BRAND_FILTER);
  const [filterOpen, setFilterOpen] = useState(false);
  const { data, loading, error, reload } = useAsync(
    () => api.admin.brands({ q: appliedFilter.q.trim() || undefined }),
    [appliedFilter.q]
  );
  const [editing, setEditing] = useState(null);
  const action = useAction();

  const filteredBrands = useMemo(() => {
    const list = data || [];
    if (!appliedFilter.status) return list;
    return list.filter((b) => b.status === appliedFilter.status);
  }, [data, appliedFilter.status]);

  const applyFilter = () => setAppliedFilter({ ...draftFilter });
  const resetFilter = () => {
    setDraftFilter(EMPTY_BRAND_FILTER);
    setAppliedFilter(EMPTY_BRAND_FILTER);
  };

  const save = async (body) => {
    const response = await action.run(
      () => (editing.id ? api.admin.updateBrand(editing.id, body) : api.admin.createBrand(body)),
      'Đã lưu thông tin thương hiệu.'
    );
    if (response.ok) {
      setEditing(null);
      reload();
    }
  };

  const mutate = async (brand, method, success) => {
    const result = await action.run(() => method(brand.id), success);
    if (result.ok) reload();
  };

  if (editing) {
    return (
      <>
        <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />
        <BrandForm
          value={editing}
          busy={action.busy}
          onClose={() => setEditing(null)}
          onSave={save}
          onUploaded={reload}
        />
      </>
    );
  }

  return (
    <>
      <PageHeading
        eyebrow="DANH MỤC CỬA HÀNG"
        title="Thương hiệu đối tác"
        description="Quản lý đối tác phân phối, logo hiển thị và số lượng sản phẩm liên kết."
        onToggleFilter={() => setFilterOpen((v) => !v)}
        filterOpen={filterOpen}
      >
        <button className="primary admin-btn" type="button" onClick={() => setEditing({ name: '', description: '' })}>
          <Icon name="plus" size={16} /> Thêm thương hiệu
        </button>
      </PageHeading>

      <Feedback error={action.error || error?.message} success={action.success} />

      <div className="oc-list-layout">
        <div className="oc-list-main">
          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading ? (
            <Loading label="Đang tải danh sách thương hiệu…" />
          ) : (
            <DataTable
              title="Danh sách thương hiệu"
              columns={['Logo', 'Thương hiệu', 'Mô tả', 'Số sản phẩm', 'Trạng thái', 'Thao tác']}
              rows={filteredBrands.map((brand) => ({
                key: brand.id,
                cells: [
                  brand.logoUrl ? (
                    <img className="admin-brand-logo" src={brand.logoUrl} alt="" />
                  ) : (
                    <span className="admin-brand-logo admin-brand-placeholder">{brand.name.slice(0, 1)}</span>
                  ),
                  <b>{brand.name}</b>,
                  <span className="admin-muted">{brand.description || '—'}</span>,
                  <span className="admin-pill-badge">{brand.productCount} sản phẩm</span>,
                  <span className={`admin-status status-${brand.status?.toLowerCase()}`}>
                    {CATALOG_NAMES[brand.status] || brand.status}
                  </span>,
                  <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                    <button className="admin-action oc-edit" type="button" onClick={() => setEditing(brand)}>
                      <Icon name="edit" size={13} /> Sửa
                    </button>
                    <button
                      className="admin-action"
                      type="button"
                      onClick={() =>
                        mutate(
                          brand,
                          (id) => api.admin.setBrandStatus(id, brand.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE'),
                          'Đã cập nhật trạng thái thương hiệu.'
                        )
                      }
                    >
                      {brand.status === 'ACTIVE' ? 'Ẩn' : 'Hiện'}
                    </button>
                    <button
                      className="admin-action danger"
                      type="button"
                      onClick={() => window.confirm(`Xóa thương hiệu ${brand.name}?`) && mutate(brand, api.admin.deleteBrand, 'Đã xóa thương hiệu.')}
                    >
                      <Icon name="trash" size={13} /> Xóa
                    </button>
                  </div>,
                ],
              }))}
              footer={
                <span className="oc-table-summary">
                  Tổng cộng <b>{filteredBrands.length}</b> thương hiệu
                </span>
              }
            />
          )}
        </div>

        <FilterCard open={filterOpen} onSubmit={applyFilter} onReset={resetFilter}>
          <FilterField label="Tên thương hiệu" htmlFor="filter-brand-q">
            <input
              id="filter-brand-q"
              placeholder="Tìm thương hiệu theo tên…"
              value={draftFilter.q}
              onChange={(e) => setDraftFilter({ ...draftFilter, q: e.target.value })}
            />
          </FilterField>
          <FilterField label="Trạng thái" htmlFor="filter-brand-status">
            <select
              id="filter-brand-status"
              value={draftFilter.status}
              onChange={(e) => setDraftFilter({ ...draftFilter, status: e.target.value })}
            >
              <option value="">— Tất cả trạng thái —</option>
              <option value="ACTIVE">Đang hiển thị</option>
              <option value="HIDDEN">Đang ẩn</option>
            </select>
          </FilterField>
        </FilterCard>
      </div>
    </>
  );
}

function BrandForm({ value, busy, onClose, onSave, onUploaded }) {
  const [name, setName] = useState(value.name || '');
  const [description, setDescription] = useState(value.description || '');
  const [logoUrl, setLogoUrl] = useState(value.logoUrl || '');
  const [logoBusy, setLogoBusy] = useState(false);
  const [error, setError] = useState('');

  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoBusy(true);
    setError('');
    const body = new FormData();
    body.append('file', file);
    try {
      const updated = await api.admin.addBrandLogo(value.id, body);
      setLogoUrl(updated?.logoUrl || '');
      onUploaded();
    } catch (e) {
      setError(e.message);
    } finally {
      setLogoBusy(false);
      event.target.value = '';
    }
  };

  const removeLogo = async () => {
    if (!window.confirm('Gỡ logo của thương hiệu này?')) return;
    setLogoBusy(true);
    setError('');
    try {
      await api.admin.deleteBrandLogo(value.id);
      setLogoUrl('');
      onUploaded();
    } catch (e) {
      setError(e.message);
    } finally {
      setLogoBusy(false);
    }
  };

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1>Thương hiệu đối tác</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Thương hiệu</button>
            <span>/</span>
            <span>{value.id ? 'Sửa thông tin thương hiệu' : 'Thêm thương hiệu mới'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button type="submit" form="oc-brand-form" className="primary admin-btn" disabled={busy}>
            <Icon name="save" size={15} /> {busy ? 'Đang lưu…' : 'Lưu'}
          </button>
          <button type="button" className="secondary admin-btn" onClick={onClose} disabled={busy}>
            <Icon name="reply" size={15} /> Quay lại
          </button>
        </div>
      </div>

      {error && <div className="admin-alert">{error}</div>}

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            {value.id ? 'Sửa thông tin thương hiệu' : 'Thêm thương hiệu mới'}
          </span>
        </div>
        <div className="oc-card-body">
          <form
            id="oc-brand-form"
            className="oc-form-horizontal"
            onSubmit={(e) => {
              e.preventDefault();
              onSave({ name: name.trim(), description: description.trim() });
            }}
          >
            <Field label="Tên thương hiệu *" htmlFor="brand-name">
              <input
                id="brand-name"
                required
                maxLength="100"
                placeholder="Ví dụ: Logitech"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label="Mô tả thương hiệu" htmlFor="brand-description">
              <textarea
                id="brand-description"
                rows="4"
                maxLength="2000"
                placeholder="Mô tả xuất xứ, thương hiệu…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            {value.id && (
              <Field label="Logo thương hiệu" htmlFor="brand-logo" hint="Định dạng JPG, PNG, WEBP tối đa 20 MB.">
                {logoUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                    <img className="admin-brand-logo" src={logoUrl} alt="Logo thương hiệu" />
                    <button type="button" className="admin-action danger" disabled={logoBusy} onClick={removeLogo}>
                      <Icon name="trash" size={13} /> Gỡ logo
                    </button>
                  </div>
                )}
                <input id="brand-logo" type="file" accept="image/jpeg,image/png,image/webp" disabled={logoBusy} onChange={upload} />
              </Field>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
