import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { money } from '../lib/format.js';
import { useAsync } from '../lib/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import { ErrorState, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback } from './AdminShared.jsx';

export default function AdminHomeProductGroups({
  initialEditGroupId = null,
  initialCreate = false,
  onClearInitialEdit,
  onDone,
  onChanged,
}) {
  const toast = useToast();
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(() => (initialCreate ? { title: '', source: 'MANUAL', categoryId: '', products: [] } : null));
  const [feedback, setFeedback] = useState({ error: '', success: '' });
  const [busy, setBusy] = useState(false);
  const { data: groups, loading, error, reload } = useAsync(
    () => api.admin.homeProductGroups.list(),
    [reloadKey]
  );

  useEffect(() => {
    if (initialCreate) {
      setEditing({ title: '', source: 'MANUAL', categoryId: '', products: [] });
      return;
    }
    if (initialEditGroupId != null && groups?.length) {
      const target = groups.find((g) => Number(g.id) === Number(initialEditGroupId));
      if (target) {
        setEditing({ ...target, products: [...(target.products || [])] });
      }
      onClearInitialEdit?.();
    }
  }, [initialCreate, initialEditGroupId, groups, onClearInitialEdit]);

  const closeForm = () => {
    setEditing(null);
    onClearInitialEdit?.();
    onDone?.();
  };

  const refresh = () => {
    setReloadKey((key) => key + 1);
    onChanged?.();
  };

  const save = async (group) => {
    setBusy(true);
    setFeedback({ error: '', success: '' });
    try {
      if (group.id) {
        await api.admin.homeProductGroups.update(group.id, {
          title: group.title,
          source: group.source,
          categoryId: group.categoryId ? Number(group.categoryId) : null,
          productIds: group.source === 'MANUAL' ? group.products.map((product) => product.id) : [],
        });
      } else {
        await api.admin.homeProductGroups.create({
          title: group.title,
          source: group.source,
          categoryId: group.categoryId ? Number(group.categoryId) : null,
          productIds: group.source === 'MANUAL' ? group.products.map((product) => product.id) : [],
        });
      }
      refresh();
      toast(`Đã lưu nhóm “${group.title}” và hiển thị trên trang chủ.`, 'success');
      closeForm();
    } catch (e) {
      setFeedback({ error: e.message || 'Không lưu được nhóm sản phẩm.', success: '' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (group) => {
    if (!window.confirm(`Xóa nhóm “${group.title}” khỏi trang chủ?`)) return;
    setFeedback({ error: '', success: '' });
    try {
      await api.admin.homeProductGroups.remove(group.id);
      setFeedback({ error: '', success: `Đã xóa nhóm “${group.title}”.` });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không xóa được nhóm sản phẩm.', success: '' });
    }
  };

  if (editing) {
    return (
      <>
        <Feedback error={feedback.error} success={feedback.success} onDismiss={() => setFeedback({ error: '', success: '' })} />
        <ProductGroupForm group={editing} busy={busy} onClose={closeForm} onSave={save} />
      </>
    );
  }
  if (initialEditGroupId != null && loading && !groups) {
    return <Loading label="Đang tải nhóm sản phẩm…" />;
  }

  return (
    <section className="admin-home-product-groups">
      <div className="admin-home-layout-heading">
        <div>
          <h2>Nhóm sản phẩm trang chủ</h2>
          <p className="admin-muted">Chọn sản phẩm hiển thị trên trang chủ theo từng danh mục hoặc tạo khung riêng và sắp xếp ở tab Bố cục trang chủ.</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="primary admin-btn" onClick={() => setEditing({ title: '', source: 'MANUAL', categoryId: '', products: [] })}>
            ＋ Tạo nhóm sản phẩm
          </button>
          {onDone && (
            <button type="button" className="secondary admin-btn" onClick={onDone}>
              <Icon name="reply" size={15} /> Quay lại
            </button>
          )}
        </div>
      </div>

      <Feedback error={feedback.error} success={feedback.success} onDismiss={() => setFeedback({ error: '', success: '' })} />
      {error ? <ErrorState error={error} onRetry={reload} /> : loading && !groups ? <Loading /> : (
        <div className="admin-home-product-group-list">
          {(groups || []).map((group) => (
            <article key={group.id} className={`admin-panel admin-home-product-group${group.active ? '' : ' inactive'}`}>
              <div className="admin-home-product-group-heading">
                <div>
                  <h3>{group.source === 'MANUAL' && group.categoryId ? group.categoryName : group.title}</h3>
                  <p className="admin-muted">
                    {group.source === 'MANUAL' && group.categoryId
                      ? `Khung ${group.categoryName} · ${group.products.length} sản phẩm`
                      : group.source === 'CATEGORY'
                      ? `Chưa chọn sản phẩm · mở chỉnh sửa để chọn`
                      : `${group.products.length} sản phẩm đã chọn`}
                    {!(group.source === 'MANUAL' && group.categoryId) && group.source !== 'CATEGORY' && (
                      <> · {group.zone === 'CONTENT_TOP' ? 'Vùng trên' : 'Vùng dưới'} · {group.active ? 'Đang hiển thị' : 'Đang ẩn'}</>
                    )}
                  </p>
                </div>
                <div className="admin-row-actions">
                  <button type="button" className="admin-action oc-edit" onClick={() => setEditing({ ...group, products: [...group.products] })}>
                    <Icon name="edit" size={13} /> Chỉnh sửa
                  </button>
                  <button type="button" className="admin-action danger" onClick={() => remove(group)}>
                    <Icon name="trash" size={13} /> Xóa nhóm
                  </button>
                </div>
              </div>
              <div className="admin-home-product-group-products">
                {group.products.slice(0, 6).map((product) => (
                  <span key={product.id} className="admin-home-product-chip">{product.name}</span>
                ))}
                {group.products.length > 6 && <span className="admin-home-product-chip">+{group.products.length - 6} sản phẩm</span>}
                {!group.products.length && (
                  <span className="admin-muted">
                    {group.source === 'CATEGORY' ? 'Danh mục chưa có sản phẩm đang hiển thị.' : 'Chưa chọn sản phẩm.'}
                  </span>
                )}
              </div>
            </article>
          ))}
          {!groups?.length && <div className="admin-panel admin-empty">Chưa có nhóm. Tạo nhóm mới rồi chọn sản phẩm để xuất hiện trên trang chủ.</div>}
        </div>
      )}
    </section>
  );
}

function ProductGroupForm({ group, busy, onClose, onSave }) {
  const [title, setTitle] = useState(group.title);
  const source = 'MANUAL';
  const [categoryId, setCategoryId] = useState(
    group.source === 'MANUAL' && group.categoryId ? String(group.categoryId) : ''
  );
  const [products, setProducts] = useState(group.products);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const { data, loading, error } = useAsync(
    () => search
      ? api.admin.products({ q: search, page: 0, size: 12, status: 'ACTIVE' })
      : Promise.resolve({ content: [] }),
    [search]
  );
  const { data: categoryTree, loading: categoriesLoading, error: categoriesError } = useAsync(
    () => api.admin.categories(),
    []
  );
  const frameCategories = (categoryTree || []).filter((category) => category.status === 'ACTIVE');
  const selectedFrameCategory = frameCategories.find((category) => String(category.id) === categoryId);
  const selectedIds = useMemo(() => new Set(products.map((product) => product.id)), [products]);

  const addProduct = (product) => {
    setProducts((current) => current.some((item) => item.id === product.id)
      ? current
      : [...current, {
        id: product.id,
        name: product.name,
        categoryName: product.categoryName,
        thumbnailUrl: product.thumbnailUrl,
        minPrice: product.minPrice,
      }]);
  };

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= products.length) return;
    setProducts((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1 id="home-product-group-title">{group.id ? 'Chỉnh sửa nhóm sản phẩm' : 'Tạo nhóm sản phẩm'}</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Nhóm sản phẩm</button>
            <span>/</span>
            <span>{group.id ? 'Chỉnh sửa' : 'Thêm mới'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button
            type="button"
            className="primary admin-btn"
            disabled={busy || (!selectedFrameCategory && !title.trim()) || !products.length}
            onClick={() => onSave({ ...group, title: selectedFrameCategory ? selectedFrameCategory.name : title.trim(), source, categoryId, products })}
          >
            <Icon name="save" size={15} /> {busy ? 'Đang lưu…' : 'Lưu nhóm'}
          </button>
          <button type="button" className="secondary admin-btn" disabled={busy} onClick={onClose}>
            <Icon name="reply" size={15} /> Quay lại
          </button>
        </div>
      </div>

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            {group.id ? 'Chỉnh sửa nhóm sản phẩm' : 'Tạo nhóm sản phẩm'}
          </span>
        </div>
        <div className="oc-card-body">
          <div className="oc-form-horizontal">
            <div className="oc-form-row">
              <label className="oc-form-row-label" htmlFor="oc-group-cat">Khung danh mục đích</label>
              <div>
                <select id="oc-group-cat" style={{ width: '100%', minHeight: '36px', padding: '6px 11px', border: '1px solid #ced4da', borderRadius: '4px' }} value={categoryId} disabled={busy || categoriesLoading} onChange={(event) => {
                  const nextCategoryId = event.target.value;
                  const nextCategory = frameCategories.find((category) => String(category.id) === nextCategoryId);
                  setCategoryId(nextCategoryId);
                  if (nextCategory) setTitle(nextCategory.name);
                }}>
                  <option value="">Tạo khung riêng, không gắn danh mục</option>
                  {frameCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
                {categoriesError && <ErrorState error={categoriesError} />}
                {selectedFrameCategory && (
                  <small className="hint" style={{ display: 'block', marginTop: '5px', color: '#6c757d' }}>
                    Các sản phẩm đã chọn sẽ hiển thị trong khung {selectedFrameCategory.name} trên trang chủ.
                  </small>
                )}
              </div>
            </div>
            {!selectedFrameCategory && (
              <div className="oc-form-row">
                <label className="oc-form-row-label" htmlFor="oc-group-title">Tên nhóm hiển thị *</label>
                <div>
                  <input id="oc-group-title" required maxLength="120" style={{ width: '100%', minHeight: '36px', padding: '6px 11px', border: '1px solid #ced4da', borderRadius: '4px' }} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ví dụ: Bàn phím được yêu thích" />
                </div>
              </div>
            )}
          </div>

          {!products.length && <p className="admin-alert" role="alert" style={{ marginTop: '12px' }}>Vui lòng chọn ít nhất một sản phẩm để nhóm có thể hiển thị trên trang chủ.</p>}
          <div className="admin-home-group-picker">
            <h3>Thêm sản phẩm vào nhóm</h3>
            <form className="admin-featured-search" onSubmit={(event) => {
              event.preventDefault();
              setSearch(query.trim());
            }}>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm sản phẩm đang bán..." aria-label="Tìm sản phẩm cho nhóm" />
              <button type="submit" className="primary admin-btn" disabled={busy}>Tìm</button>
            </form>
            {error && <ErrorState error={error} />}
            {loading && search && <Loading />}
            {!loading && search && (
              <div className="admin-home-group-results">
                {(data?.content || []).filter((product) => !selectedIds.has(product.id)).map((product) => (
                  <article key={product.id} className="admin-featured-product">
                    <ProductOption product={product} />
                    <button type="button" className="admin-action oc-edit" disabled={busy} onClick={() => addProduct(product)}>＋ Thêm</button>
                  </article>
                ))}
                {!data?.content?.some((product) => !selectedIds.has(product.id)) && <p className="admin-muted">Không còn sản phẩm phù hợp chưa được chọn.</p>}
              </div>
            )}
          </div>

          <div className="admin-home-group-selected">
            <div className="admin-section-heading">
              <div>
                <h3>Sản phẩm trong nhóm</h3>
                <p className="admin-muted">Thứ tự này quyết định thứ tự sản phẩm trong ô trên trang chủ.</p>
              </div>
            </div>
            {products.map((product, index) => (
              <article key={product.id} className="admin-featured-product">
                <span className="admin-featured-rank">{index + 1}</span>
                <ProductOption product={product} />
                <div className="admin-row-actions">
                  <button type="button" className="admin-action" aria-label="Đưa sản phẩm lên" disabled={busy || index === 0} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" className="admin-action" aria-label="Đưa sản phẩm xuống" disabled={busy || index === products.length - 1} onClick={() => move(index, 1)}>↓</button>
                  <button type="button" className="admin-action danger" disabled={busy} onClick={() => setProducts((current) => current.filter((item) => item.id !== product.id))}>Bỏ</button>
                </div>
              </article>
            ))}
            {!products.length && <p className="admin-muted">Nhóm đang trống. Tìm và thêm sản phẩm ở phía trên.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductOption({ product }) {
  return (
    <div className="admin-featured-preview">
      {product.thumbnailUrl ? <img src={product.thumbnailUrl} alt="" /> : <span aria-hidden="true">Ảnh chưa có</span>}
      <div>
        <b>{product.name}</b>
        <small>{product.categoryName || 'Sản phẩm'} · {product.minPrice == null ? 'Chưa có giá' : money(product.minPrice)}</small>
      </div>
    </div>
  );
}
