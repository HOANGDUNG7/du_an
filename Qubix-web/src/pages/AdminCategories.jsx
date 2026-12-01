import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { normalizeText } from '../lib/format.js';

import { ErrorState, Field, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { CATALOG_NAMES, DataTable, Feedback, PageHeading, useAction } from './AdminShared.jsx';

export default function Categories() {
  const { data, loading, error, reload } = useAsync(() => api.admin.categories(), []);
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState('');
  const action = useAction();

  const rows = useMemo(() => {
    const q = normalizeText(query);
    return (data || [])
      .flatMap((category) => [category, ...(category.children || [])])
      .filter((category) => !q || normalizeText(`${category.name} ${category.slug}`).includes(q));
  }, [data, query]);

  const save = async (body) => {
    const response = await action.run(
      () => (editing.id ? api.admin.updateCategory(editing.id, body) : api.admin.createCategory(body)),
      'Đã lưu thông tin danh mục.'
    );
    if (response.ok) {
      setEditing(null);
      reload();
    }
  };

  const toggle = async (category) => {
    const response = await action.run(
      () => api.admin.setCategoryStatus(category.id, category.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE'),
      'Đã cập nhật trạng thái danh mục.'
    );
    if (response.ok) reload();
  };

  const remove = async (category) => {
    if (!window.confirm(`Xóa danh mục “${category.name}”? Danh mục đang có sản phẩm chỉ có thể chuyển sang ẩn.`)) return;
    const result = await action.run(() => api.admin.deleteCategory(category.id), 'Đã xóa danh mục.');
    if (result.ok) reload();
  };

  if (editing) {
    return (
      <>
        <Feedback error={action.error} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />
        <CategoryForm
          value={editing}
          categories={data || []}
          busy={action.busy}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      </>
    );
  }

  return (
    <>
      <PageHeading eyebrow="DANH MỤC CỬA HÀNG" title="Danh mục sản phẩm" description="Cây danh mục 2 cấp hỗ trợ gom nhóm và phân luồng sản phẩm trên menu.">
        <button
          className="primary admin-btn"
          type="button"
          onClick={() => setEditing({ id: null, name: '', slug: '', description: '', parentId: '', sortOrder: 0 })}
        >
          <Icon name="plus" size={16} /> Thêm danh mục
        </button>
      </PageHeading>

      <div className="admin-toolbar">
        <label className="admin-search" style={{ maxWidth: '460px' }}>
          <Icon name="search" size={18} />
          <input placeholder="Tìm danh mục theo tên…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      <Feedback error={action.error || error?.message} success={action.success} />

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <Loading label="Đang tải danh mục…" />
      ) : (
        <DataTable
          title="Danh sách danh mục"
          columns={['Tên danh mục', 'Đường dẫn (Slug)', 'Số sản phẩm', 'Trạng thái', 'Thao tác']}
          rows={rows.map((category) => ({
            key: category.id,
            cells: [
              <span className={category.parentId ? 'admin-child-category' : 'admin-parent-category'}>
                {category.parentId ? '└ ' : '📁 '}
                {category.name}
              </span>,
              <code>{category.slug}</code>,
              <span className="admin-pill-badge">{category.productCount} sản phẩm</span>,
              <span className={`admin-status status-${category.status?.toLowerCase()}`}>
                {CATALOG_NAMES[category.status] || category.status}
              </span>,
              <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                <button
                  className="admin-action oc-edit"
                  type="button"
                  onClick={() => setEditing({ ...category, parentId: category.parentId ?? '' })}
                >
                  <Icon name="edit" size={13} /> Sửa
                </button>
                <button className="admin-action" type="button" onClick={() => toggle(category)}>
                  {category.status === 'ACTIVE' ? 'Ẩn' : 'Hiện'}
                </button>
                <button className="admin-action danger" type="button" onClick={() => remove(category)}>
                  <Icon name="trash" size={13} /> Xóa
                </button>
              </div>,
            ],
          }))}
        />
      )}
    </>
  );
}

function CategoryForm({ value, categories, busy, onClose, onSave }) {
  const [form, setForm] = useState({
    name: value.name || '',
    slug: value.slug || '',
    description: value.description || '',
    parentId: value.parentId || '',
    sortOrder: value.sortOrder ?? 0,
  });

  const roots = categories.filter((category) => !category.parentId && category.id !== value.id);

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1>Danh mục sản phẩm</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Danh mục</button>
            <span>/</span>
            <span>{value.id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button type="submit" form="oc-category-form" className="primary admin-btn" disabled={busy}>
            <Icon name="save" size={15} /> {busy ? 'Đang lưu…' : 'Lưu'}
          </button>
          <button type="button" className="secondary admin-btn" onClick={onClose} disabled={busy}>
            <Icon name="reply" size={15} /> Quay lại
          </button>
        </div>
      </div>

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            {value.id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
          </span>
        </div>
        <div className="oc-card-body">
          <form
            id="oc-category-form"
            className="oc-form-horizontal"
            onSubmit={(e) => {
              e.preventDefault();
              onSave({
                ...form,
                parentId: form.parentId ? Number(form.parentId) : null,
                sortOrder: Number(form.sortOrder) || 0,
              });
            }}
          >
            <Field label="Tên danh mục *" htmlFor="category-name">
              <input
                id="category-name"
                required
                maxLength="100"
                placeholder="Ví dụ: Chuột Gaming"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Slug (đường dẫn web)" htmlFor="category-slug" hint="Để trống nếu muốn hệ thống tự động sinh theo tên.">
              <input
                id="category-slug"
                maxLength="120"
                placeholder="chuot-gaming"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </Field>
            <Field label="Thuộc danh mục cha" htmlFor="category-parent">
              <select id="category-parent" value={form.parentId} onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">Danh mục gốc (Cấp cao nhất)</option>
                {roots.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mô tả" htmlFor="category-description">
              <textarea
                id="category-description"
                rows="4"
                maxLength="2000"
                placeholder="Giới thiệu sơ lược danh mục…"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <Field label="Thứ tự hiển thị" htmlFor="category-order">
              <input
                id="category-order"
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
              />
            </Field>
          </form>
        </div>
      </div>
    </div>
  );
}
