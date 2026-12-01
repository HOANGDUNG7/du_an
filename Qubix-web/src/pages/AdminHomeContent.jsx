import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { prepareUploadImage } from '../lib/imageUpload.js';
import { ErrorState, Field, Loading } from '../components/ui/common.jsx';
import CategoryStudioArt from '../components/art/CategoryStudioArt.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback } from './AdminShared.jsx';
import AdminHomeProductGroups from './AdminHomeProductGroups.jsx';
import AdminHomeLayout from './AdminHomeLayout.jsx';
import AdminHomeModules from './AdminHomeModules.jsx';

const EMPTY_SHORTCUT = {
  type: 'SHORTCUT',
  title: '',
  subtitle: '',
  description: '',
  imageUrl: '',
  targetUrl: '',
  artKind: '',
  backgroundColor: '',
  bannerWidth: '',
  bannerHeight: '',
  sortOrder: 0,
  active: true,
};

function normalizeTargetUrl(value) {
  const targetUrl = value.trim();
  if (!targetUrl || targetUrl.startsWith('/') || targetUrl.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(targetUrl)) {
    return targetUrl;
  }
  return `/${targetUrl}`;
}

export default function AdminHomeContent() {
  const [reloadKey, setReloadKey] = useState(0);
  // view: null (màn hình chính 1 bảng bố cục duy nhất)
  // | { kind: 'module', item }
  // | { kind: 'product-group', groupId?, create? }
  // | { kind: 'shortcuts' }
  const [view, setView] = useState(null);
  const [editingShortcut, setEditingShortcut] = useState(null);
  const [feedback, setFeedback] = useState({ error: '', success: '', fieldErrors: {} });
  const [busy, setBusy] = useState(false);

  const { data, loading, error } = useAsync(() => api.admin.homeContent.list(), [reloadKey]);
  const { data: groupsData } = useAsync(
    () => (api.admin.homeProductGroups?.list ? api.admin.homeProductGroups.list() : Promise.resolve([])),
    [reloadKey]
  );
  const { data: moduleInstancesData } = useAsync(
    () => (api.admin.homeModules?.list ? api.admin.homeModules.list() : Promise.resolve([])),
    [reloadKey]
  );

  const items = data || [];
  const shortcuts = items
    .filter((item) => item.type === 'SHORTCUT')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  const layoutCounts = {
    heroActive: items.filter((i) => i.type === 'HERO' && i.active).length,
    promoActive: items.filter((i) => i.type === 'PROMO' && i.active).length,
    shortcutActive: shortcuts.filter((i) => i.active).length,
    categoryGroupCount: (groupsData || []).filter((g) => g.source === 'MANUAL' && g.categoryId && g.products?.length > 0).length,
  };

  const refresh = () => setReloadKey((key) => key + 1);

  const toggleShortcutActive = async (item) => {
    setBusy(true);
    setFeedback({ error: '', success: '', fieldErrors: {} });
    try {
      await api.admin.homeContent.update(item.id, { ...item, active: !item.active });
      setFeedback({
        error: '',
        success: !item.active ? `Đã bật hiển thị “${item.title}”.` : `Đã ẩn “${item.title}”.`,
        fieldErrors: {},
      });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không thể cập nhật trạng thái.', success: '', fieldErrors: {} });
    } finally {
      setBusy(false);
    }
  };

  const saveShortcut = async (item, file) => {
    setBusy(true);
    setFeedback({ error: '', success: '', fieldErrors: {} });
    try {
      const saved = item.id
        ? await api.admin.homeContent.update(item.id, item)
        : await api.admin.homeContent.create(item);
      setEditingShortcut(saved);
      if (file) {
        const optimizedFile = await prepareUploadImage(file);
        const body = new FormData();
        body.append('file', optimizedFile);
        await api.admin.homeContent.uploadImage(saved.id, body);
      }
      setEditingShortcut(null);
      setFeedback({ error: '', success: 'Đã lưu ô danh mục.', fieldErrors: {} });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không lưu được ô danh mục.', success: '', fieldErrors: e.fieldErrors || {} });
      refresh();
    } finally {
      setBusy(false);
    }
  };

  const removeShortcut = async (item) => {
    if (!window.confirm(`Xóa ô danh mục “${item.title}” khỏi trang chủ?`)) return;
    setFeedback({ error: '', success: '', fieldErrors: {} });
    try {
      await api.admin.homeContent.remove(item.id);
      setFeedback({ error: '', success: 'Đã xóa ô danh mục.', fieldErrors: {} });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không xóa được ô danh mục.', success: '', fieldErrors: {} });
    }
  };

  // --- Chế độ chỉnh sửa 1 khối Banner / Slider ---
  if (view?.kind === 'module') {
    return (
      <AdminHomeModules
        bannerOnly
        autoAttach
        initialEditing={view.item}
        onChanged={refresh}
        onDone={() => {
          setView(null);
          refresh();
        }}
      />
    );
  }

  // --- Chế độ tạo / sửa 1 Nhóm sản phẩm ---
  if (view?.kind === 'product-group') {
    return (
      <AdminHomeProductGroups
        initialEditGroupId={view.groupId ?? null}
        initialCreate={Boolean(view.create)}
        onChanged={refresh}
        onDone={() => {
          setView(null);
          refresh();
        }}
      />
    );
  }

  // --- Chế độ chỉnh sửa Thanh danh mục nhanh (Ô danh mục) ---
  if (view?.kind === 'shortcuts') {
    if (editingShortcut) {
      return (
        <ShortcutForm
          item={editingShortcut}
          busy={busy}
          feedback={feedback}
          onClearFieldError={(field) => setFeedback((current) => {
            const fieldErrors = { ...current.fieldErrors };
            delete fieldErrors[field];
            return { ...current, error: '', fieldErrors };
          })}
          onClose={() => setEditingShortcut(null)}
          onSave={saveShortcut}
        />
      );
    }

    return (
      <div className="oc-page-form">
        <div className="oc-form-header">
          <div className="oc-form-header-left">
            <h1>Thanh danh mục nhanh</h1>
            <div className="oc-form-breadcrumb">
              <button type="button" onClick={() => setView(null)}>Nội dung trang chủ</button>
              <span>/</span>
              <span>Ô danh mục</span>
            </div>
          </div>
          <div className="oc-form-toolbar">
            <button
              type="button"
              className="primary admin-btn"
              onClick={() => setEditingShortcut({ ...EMPTY_SHORTCUT, sortOrder: shortcuts.length })}
            >
              ＋ Thêm ô danh mục
            </button>
            <button type="button" className="secondary admin-btn" onClick={() => setView(null)}>
              <Icon name="reply" size={15} /> Quay lại
            </button>
          </div>
        </div>

        <Feedback
          error={feedback.error}
          success={feedback.success}
          onDismiss={() => setFeedback((cur) => ({ ...cur, error: '', success: '' }))}
        />

        {error ? (
          <ErrorState error={error} onRetry={refresh} />
        ) : loading && !data ? (
          <Loading />
        ) : (
          <div className="oc-card">
            <div className="oc-card-header">
              <span className="oc-card-header-title">
                <Icon name="list" size={15} />
                Danh sách ô danh mục hiển thị trên trang chủ
              </span>
              <span className="admin-muted" style={{ margin: 0, fontSize: '12px' }}>
                {shortcuts.filter((i) => i.active).length}/{shortcuts.length} đang hiển thị
              </span>
            </div>
            <div className="oc-card-body" style={{ padding: '12px' }}>
              <div className="admin-table-wrap" style={{ border: 'none' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th style={{ width: '110px' }}>Hình ảnh</th>
                      <th>Tên &amp; Liên kết</th>
                      <th style={{ width: '80px', textAlign: 'center' }}>Thứ tự</th>
                      <th style={{ width: '120px', textAlign: 'center' }}>Hiển thị</th>
                      <th style={{ width: '150px', textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shortcuts.map((item) => (
                      <tr key={item.id} style={{ opacity: item.active ? 1 : 0.6 }}>
                        <td>
                          <div className="admin-home-content-preview" style={{ width: '92px', height: '56px', border: '1px solid #dee2e6', background: '#f7f7f7' }}>
                            {item.imageUrl ? (
                              <img src={item.imageUrl} alt="" style={{ objectFit: 'contain' }} />
                            ) : (
                              <CategoryStudioArt title={item.title} slug={item.targetUrl || ''} artKind={item.artKind || ''} />
                            )}
                          </div>
                        </td>
                        <td>
                          <strong style={{ display: 'block', color: '#333', fontSize: '13px' }}>{item.title}</strong>
                          <small className="admin-table-sub">
                            Liên kết: <code>{item.targetUrl || 'Chưa đặt'}</code>
                          </small>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: 700 }}>{item.sortOrder}</td>
                        <td style={{ textAlign: 'center' }}>
                          <label className="oc-switch" style={{ justifyContent: 'center' }}>
                            <input
                              type="checkbox"
                              checked={Boolean(item.active)}
                              disabled={busy}
                              onChange={() => toggleShortcutActive(item)}
                            />
                            <span>{item.active ? 'Bật' : 'Ẩn'}</span>
                          </label>
                        </td>
                        <td>
                          <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                            <button className="admin-action oc-edit" type="button" onClick={() => setEditingShortcut({ ...item })}>
                              <Icon name="edit" size={13} /> Sửa
                            </button>
                            <button className="admin-action danger" type="button" onClick={() => removeShortcut(item)}>
                              <Icon name="trash" size={13} /> Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!shortcuts.length && (
                      <tr>
                        <td className="admin-empty" colSpan="5">
                          Chưa có ô danh mục. Hệ thống sẽ tự động lấy danh sách danh mục gốc của cửa hàng.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- Màn hình chính duy nhất (0 tab): Bố cục & chỉnh sửa trực tiếp từng khối ---
  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">TRANG CỬA HÀNG</p>
          <h1>Nội dung trang chủ</h1>
          <p className="admin-muted">Sắp xếp thứ tự, bật/tắt và chỉnh sửa trực tiếp từng khối hiển thị trên trang chủ trên một màn hình duy nhất.</p>
        </div>
        <div className="admin-home-content-actions">
          <button
            type="button"
            className="primary admin-btn"
            onClick={() => setView({ kind: 'module', item: { type: 'BANNER_SLIDER', name: '', active: true, config: {} } })}
          >
            <Icon name="plus" size={14} /> Banner Slider
          </button>
          <button
            type="button"
            className="secondary admin-btn"
            onClick={() => setView({ kind: 'module', item: { type: 'PROMO_BANNER', name: '', active: true, config: {} } })}
          >
            <Icon name="plus" size={14} /> Banner quảng cáo
          </button>
          <button
            type="button"
            className="secondary admin-btn"
            onClick={() => setView({ kind: 'product-group', create: true })}
          >
            <Icon name="plus" size={14} /> Nhóm sản phẩm
          </button>
        </div>
      </div>

      <Feedback
        error={feedback.error}
        success={feedback.success}
        onDismiss={() => setFeedback((cur) => ({ ...cur, error: '', success: '' }))}
      />

      <AdminHomeLayout
        reloadKey={reloadKey}
        onOpenTab={(target) => {
          if (target === 'shortcuts') setView({ kind: 'shortcuts' });
          else if (target === 'campaigns') setView({ kind: 'module', item: { type: 'BANNER_SLIDER', name: '', active: true, config: {} } });
          else if (target === 'products') setView({ kind: 'product-group', create: false });
        }}
        onEditModule={(mod) => setView({ kind: 'module', item: mod })}
        onEditProductGroup={(groupId) => setView({ kind: 'product-group', groupId })}
        counts={layoutCounts}
        moduleInstances={moduleInstancesData || []}
        productGroups={groupsData || []}
      />
    </>
  );
}

function ShortcutForm({ item, busy, feedback, onClearFieldError, onClose, onSave }) {
  const [form, setForm] = useState({ ...EMPTY_SHORTCUT, ...item, type: 'SHORTCUT' });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    setForm((value) => ({ ...value, ...item, type: 'SHORTCUT' }));
    setLocalError('');
  }, [item.id]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const set = (key) => (event) => {
    setForm((value) => ({ ...value, [key]: event.target.value }));
    onClearFieldError(key);
  };

  const chooseImage = (event) => {
    const next = event.target.files?.[0] || null;
    setLocalError('');
    if (!next) {
      setFile(null);
      setPreview('');
      return;
    }
    if (next.size > 20 * 1024 * 1024) {
      setLocalError(`Ảnh "${next.name}" vượt quá giới hạn 20 MB. Vui lòng chọn ảnh nhẹ hơn.`);
      event.target.value = '';
      return;
    }
    const validType =
      ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(next.type) ||
      /\.(jpe?g|png|webp|avif)$/i.test(next.name);
    if (!validType) {
      setLocalError(`Tệp "${next.name}" không hợp lệ. Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.`);
      event.target.value = '';
      return;
    }
    setFile(next);
    setPreview(URL.createObjectURL(next));
  };

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1>Ô danh mục nhanh</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Thanh danh mục nhanh</button>
            <span>/</span>
            <span>{item.id ? 'Chỉnh sửa ô danh mục' : 'Thêm ô danh mục mới'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button type="submit" form="oc-home-content-form" className="primary admin-btn" disabled={busy}>
            <Icon name="save" size={15} /> {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
          <button type="button" className="secondary admin-btn" disabled={busy} onClick={onClose}>
            <Icon name="reply" size={15} /> Quay lại
          </button>
        </div>
      </div>

      {(localError || feedback.error) && <div className="admin-alert" role="alert">{localError || feedback.error}</div>}

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="edit" size={15} />
            {item.id ? 'Chỉnh sửa ô danh mục' : 'Thêm ô danh mục mới'}
          </span>
        </div>
        <div className="oc-card-body">
          <form
            id="oc-home-content-form"
            className="oc-form-horizontal"
            onSubmit={(event) => {
              event.preventDefault();
              onSave({
                ...form,
                type: 'SHORTCUT',
                sortOrder: Number(form.sortOrder) || 0,
                bannerWidth: null,
                bannerHeight: null,
                imageUrl: (form.imageUrl || '').trim() || null,
                targetUrl: normalizeTargetUrl(form.targetUrl || '') || null,
              }, file);
            }}
          >
            <Field label="Tên / tiêu đề *" htmlFor="home-content-title" error={feedback.fieldErrors?.title}>
              <input id="home-content-title" required maxLength="120" placeholder="Ví dụ: Laptop" value={form.title} onChange={set('title')} />
            </Field>
            <Field label="Liên kết đích" htmlFor="home-content-target" error={feedback.fieldErrors?.targetUrl}>
              <input id="home-content-target" maxLength="500" placeholder="/danh-muc/laptop" value={form.targetUrl || ''} onChange={set('targetUrl')} />
              <small className="hint">Có thể nhập danh-muc/slug; dấu / đầu đường dẫn sẽ được thêm tự động.</small>
            </Field>
            <Field label="Thứ tự hiển thị" htmlFor="home-content-order" error={feedback.fieldErrors?.sortOrder}>
              <input id="home-content-order" type="number" min="0" value={form.sortOrder} onChange={set('sortOrder')} />
            </Field>
            <Field label="Màu nền (tùy chọn)" htmlFor="home-content-background" error={feedback.fieldErrors?.backgroundColor}>
              <input id="home-content-background" type="text" maxLength="7" placeholder="Để trống = nền trong suốt chuẩn Apple Store" value={form.backgroundColor || ''} onChange={set('backgroundColor')} />
            </Field>
            <Field label="Hình ảnh riêng (không bắt buộc)" htmlFor="home-content-image" error={feedback.fieldErrors?.imageUrl}>
              <input id="home-content-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} />
              <small className="hint">Để trống hệ thống tự dùng bộ hình chuẩn của Qubix. Hỗ trợ JPG, PNG, WEBP tối đa 20 MB.</small>
              {(preview || form.imageUrl) && (
                <div style={{ marginTop: '10px' }}>
                  <img className="admin-home-content-form-preview" src={preview || form.imageUrl} alt="Xem trước" style={{ maxWidth: '220px', background: '#f7f7f7', padding: '8px', borderRadius: '8px' }} />
                  {form.imageUrl && !file && (
                    <button className="admin-action danger" type="button" style={{ marginTop: '8px' }} onClick={() => setForm((value) => ({ ...value, imageUrl: '' }))}>
                      <Icon name="trash" size={13} /> Dùng lại ảnh mặc định
                    </button>
                  )}
                </div>
              )}
            </Field>
            <div className="oc-form-row">
              <span className="oc-form-row-label">Trạng thái</span>
              <label className="admin-checkbox-field" style={{ minHeight: 'auto' }}>
                <input type="checkbox" checked={Boolean(form.active)} onChange={(event) => setForm((value) => ({ ...value, active: event.target.checked }))} />
                Hiển thị ô danh mục này trên trang chủ
              </label>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
