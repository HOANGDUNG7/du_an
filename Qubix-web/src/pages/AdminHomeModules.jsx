import { useEffect, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { useToast } from '../context/ToastContext.jsx';
import { prepareUploadImage } from '../lib/imageUpload.js';
import { ErrorState, Field, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback } from './AdminShared.jsx';

export const MODULE_TYPES = [
  ['BANNER_SLIDER', 'Banner trình chiếu (Slider nhiều trang)'],
  ['PROMO_BANNER', 'Banner quảng cáo (Tĩnh theo hàng)'],
  ['PRODUCT_SHOWCASE', 'Khối trưng bày sản phẩm'],
  ['CATEGORY_SHORTCUTS', 'Lối tắt danh mục'],
  ['RICH_TEXT', 'Khối nội dung / Thông báo'],
];

export const MODULE_TYPE_LABEL = Object.fromEntries(MODULE_TYPES);

const EMPTY_MODULE = {
  type: 'BANNER_SLIDER',
  name: '',
  active: true,
  config: {},
};

export default function AdminHomeModules({
  onChanged,
  onOpenLayout,
  onDone,
  bannerOnly = false,
  autoAttach = false,
  initialEditing = null,
  onClearInitialEditing,
}) {
  const toast = useToast();
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(() => (initialEditing ? { ...initialEditing, config: { ...(initialEditing.config || {}) } } : null));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ error: '', success: '' });

  useEffect(() => {
    if (initialEditing) {
      setEditing({ ...initialEditing, config: { ...(initialEditing.config || {}) } });
    }
  }, [initialEditing]);

  const closeEditor = () => {
    setEditing(null);
    onClearInitialEditing?.();
    onDone?.();
  };

  const { data: modules, loading, error, reload } = useAsync(
    () => (api.admin.homeModules?.list ? api.admin.homeModules.list() : Promise.resolve([])),
    [reloadKey]
  );
  const { data: contentItems } = useAsync(
    () => (api.admin.homeContent?.list ? api.admin.homeContent.list() : Promise.resolve([])),
    [reloadKey]
  );
  const { data: productGroups } = useAsync(
    () => (api.admin.homeProductGroups?.list ? api.admin.homeProductGroups.list() : Promise.resolve([])),
    [reloadKey]
  );
  const { data: layoutData } = useAsync(
    () => (api.admin.homeLayout?.list ? api.admin.homeLayout.list() : Promise.resolve([])),
    [reloadKey]
  );
  const placedKeys = new Set((layoutData || []).map((m) => m.key));

  const attachToLayout = async (mod) => {
    setBusy(true);
    setFeedback({ error: '', success: '' });
    try {
      const current = (layoutData || []).filter((m) => m.key !== 'FEATURED_SETUPS');
      if (current.some((m) => m.key === mod.key)) {
        setFeedback({ error: '', success: `Module “${mod.name}” đã nằm trong Bố cục trang chủ.` });
        return;
      }
      // Automatically turn off the corresponding built-in default placeholder so banners/shortcuts don't render twice
      const updated = current.map((m) => {
        if (mod.type === 'BANNER_SLIDER' && m.key === 'HERO_BANNERS') return { ...m, active: false };
        if (mod.type === 'PROMO_BANNER' && m.key === 'PROMO_POSTS') return { ...m, active: false };
        if (mod.type === 'CATEGORY_SHORTCUTS' && m.key === 'CATEGORY_SHORTCUTS') return { ...m, active: false };
        return m;
      });
      const topItems = updated.filter((m) => m.zone === 'CONTENT_TOP').sort((a, b) => a.sortOrder - b.sortOrder);
      const bottomItems = updated.filter((m) => m.zone === 'CONTENT_BOTTOM').sort((a, b) => a.sortOrder - b.sortOrder);
      const nextTop = mod.type === 'BANNER_SLIDER'
        ? [{ key: mod.key, zone: 'CONTENT_TOP', sortOrder: 0, active: true }, ...topItems]
        : [...topItems, { key: mod.key, zone: 'CONTENT_TOP', sortOrder: topItems.length, active: true }];
      const payload = [
        ...nextTop.map((m, idx) => ({ key: m.key, zone: 'CONTENT_TOP', sortOrder: idx, active: Boolean(m.active) })),
        ...bottomItems.map((m, idx) => ({ key: m.key, zone: 'CONTENT_BOTTOM', sortOrder: idx, active: Boolean(m.active) })),
      ];
      await api.admin.homeLayout.save(payload);
      setFeedback({
        error: '',
        success: mod.type === 'BANNER_SLIDER'
          ? `Đã gắn “${mod.name}” lên đầu trang chủ (và tự động ẩn Banner mặc định cũ). Hãy tải lại trang chủ để xem!`
          : `Đã gắn “${mod.name}” vào Vùng trên của Bố cục trang chủ. Hãy tải lại trang chủ để xem!`,
      });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không gắn được module vào bố cục.', success: '' });
    } finally {
      setBusy(false);
    }
  };

  const refresh = () => {
    setReloadKey((k) => k + 1);
    onChanged?.();
  };

  const save = async (payload, slideUrlUpdates = {}) => {
    setBusy(true);
    setFeedback({ error: '', success: '' });
    try {
      // Save any inline targetUrl edits on banner slide items
      const urlEntries = Object.entries(slideUrlUpdates);
      for (const [idStr, rawUrl] of urlEntries) {
        const itemObj = (contentItems || []).find((c) => Number(c.id) === Number(idStr));
        if (!itemObj) continue;
        const trimmed = String(rawUrl || '').trim();
        const normalizedUrl = !trimmed || trimmed.startsWith('/') || trimmed.startsWith('#') || /^[a-z][a-z\d+.-]*:/i.test(trimmed)
          ? trimmed
          : `/${trimmed}`;
        if (normalizedUrl !== (itemObj.targetUrl || '')) {
          await api.admin.homeContent.update(itemObj.id, { ...itemObj, targetUrl: normalizedUrl || null });
        }
      }

      if (payload.id) {
        await api.admin.homeModules.update(payload.id, {
          type: payload.type,
          name: payload.name,
          config: payload.config,
          active: payload.active,
        });
      } else {
        const created = await api.admin.homeModules.create({
          type: payload.type,
          name: payload.name,
          config: payload.config,
          active: payload.active,
        });
        if (autoAttach && created?.key && api.admin.homeLayout?.save) {
          const freshLayout = api.admin.homeLayout?.list
            ? await api.admin.homeLayout.list().catch(() => layoutData || [])
            : layoutData || [];
          const current = (freshLayout || []).filter((m) => m.key !== 'FEATURED_SETUPS');
          if (!current.some((m) => m.key === created.key)) {
            const top = current.filter((m) => m.zone === 'CONTENT_TOP').sort((a, b) => a.sortOrder - b.sortOrder);
            const bottom = current.filter((m) => m.zone !== 'CONTENT_TOP').sort((a, b) => a.sortOrder - b.sortOrder);
            const flat = [...top, ...bottom].filter((m) => {
              if (payload.type === 'BANNER_SLIDER' && m.key === 'HERO_BANNERS') return false;
              if (payload.type === 'PROMO_BANNER' && m.key === 'PROMO_POSTS') return false;
              return true;
            });
            const newEntry = { key: created.key, zone: 'CONTENT_TOP', sortOrder: 0, active: true };
            const benefitsIdx = flat.findIndex((m) => m.key === 'BENEFITS');
            const nextList = payload.type === 'BANNER_SLIDER'
              ? [newEntry, ...flat]
              : benefitsIdx >= 0
                ? [...flat.slice(0, benefitsIdx), newEntry, ...flat.slice(benefitsIdx)]
                : [...flat, newEntry];
            await api.admin.homeLayout.save(
              nextList.map((m, idx) => ({ key: m.key, zone: 'CONTENT_TOP', sortOrder: idx, active: Boolean(m.active) }))
            );
          }
        }
      }
      refresh();
      toast(`Đã lưu khối “${payload.name}”.`, 'success');
      closeEditor();
    } catch (e) {
      setFeedback({ error: e.message || 'Không lưu được khối nội dung.', success: '' });
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (mod) => {
    setBusy(true);
    setFeedback({ error: '', success: '' });
    try {
      await api.admin.homeModules.update(mod.id, {
        type: mod.type,
        name: mod.name,
        config: mod.config || {},
        active: !mod.active,
      });
      setFeedback({ error: '', success: !mod.active ? `Đã bật module “${mod.name}”.` : `Đã tắt module “${mod.name}”.` });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không cập nhật được trạng thái.', success: '' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (mod) => {
    if (!window.confirm(`Xóa module “${mod.name}”? Module này cũng sẽ được gỡ khỏi Bố cục trang chủ.`)) return;
    setBusy(true);
    setFeedback({ error: '', success: '' });
    try {
      await api.admin.homeModules.remove(mod.id);
      setFeedback({ error: '', success: `Đã xóa module “${mod.name}”.` });
      refresh();
    } catch (e) {
      setFeedback({ error: e.message || 'Không xóa được module.', success: '' });
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <>
        <Feedback error={feedback.error} success={feedback.success} onDismiss={() => setFeedback({ error: '', success: '' })} />
        <ModuleForm
          item={editing}
          bannerOnly={bannerOnly}
          contentItems={contentItems || []}
          productGroups={productGroups || []}
          busy={busy}
          onClose={closeEditor}
          onSave={save}
          onContentAdded={refresh}
        />
      </>
    );
  }

  const list = (modules || []).filter((m) => (!bannerOnly ? true : m.type === 'BANNER_SLIDER' || m.type === 'PROMO_BANNER'));

  return (
    <section>
      <Feedback error={feedback.error} success={feedback.success} onDismiss={() => setFeedback({ error: '', success: '' })} />

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="cog" size={15} />
            {bannerOnly ? 'Các khối Banner & Slider đang dùng trên trang chủ' : 'Bản thể Module trang chủ'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {onOpenLayout && (
              <button type="button" className="secondary admin-btn" onClick={onOpenLayout}>
                <Icon name="grid" size={14} /> Bố cục trang chủ
              </button>
            )}
            <button type="button" className="primary admin-btn" onClick={() => setEditing({ ...EMPTY_MODULE })}>
              <Icon name="plus" size={14} /> {bannerOnly ? 'Tạo khối Banner / Slider' : 'Tạo module mới'}
            </button>
          </div>
        </div>

        <div className="oc-card-body" style={{ padding: '12px' }}>
          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading && !modules ? (
            <Loading label="Đang tải danh sách module…" />
          ) : (
            <div className="admin-table-wrap" style={{ border: 'none' }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Tên module</th>
                    <th style={{ width: '210px' }}>Loại module</th>
                    <th>Tóm tắt cấu hình</th>
                    <th style={{ width: '120px', textAlign: 'center' }}>Trạng thái</th>
                    <th style={{ width: '150px', textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((mod) => {
                    const isPlaced = placedKeys.has(mod.key);
                    return (
                    <tr key={mod.id} style={{ opacity: mod.active ? 1 : 0.6 }}>
                      <td>
                        <strong style={{ display: 'block', color: '#333' }}>{mod.name}</strong>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '3px' }}>
                          <code>{mod.key}</code>
                          {isPlaced ? (
                            <span className="oc-module-count" style={{ marginTop: 0 }}>Đã gắn vào trang chủ</span>
                          ) : (
                            <span className="oc-module-warn" style={{ marginTop: 0 }}>Chưa gắn vào Bố cục</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="oc-module-count">{MODULE_TYPE_LABEL[mod.type] || mod.type}</span>
                      </td>
                      <td style={{ fontSize: '12px', color: '#545454' }}>
                        {summarizeConfig(mod, contentItems || [], productGroups || [])}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <label className="oc-switch" style={{ justifyContent: 'center' }}>
                          <input type="checkbox" checked={Boolean(mod.active)} disabled={busy} onChange={() => toggleActive(mod)} />
                          <span>{mod.active ? 'Bật' : 'Tắt'}</span>
                        </label>
                      </td>
                      <td>
                        <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                          {!isPlaced && (
                            <button type="button" className="admin-action" disabled={busy} onClick={() => attachToLayout(mod)} title="Gắn ngay vào Bố cục trang chủ">
                              <Icon name="plus" size={13} /> Gắn vào trang chủ
                            </button>
                          )}
                          <button type="button" className="admin-action oc-edit" onClick={() => setEditing({ ...mod, config: { ...(mod.config || {}) } })}>
                            <Icon name="edit" size={13} /> Sửa
                          </button>
                          <button type="button" className="admin-action danger" onClick={() => remove(mod)}>
                            <Icon name="trash" size={13} /> Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                  {!list.length && (
                    <tr>
                      <td className="admin-empty" colSpan="5">
                        Chưa có bản thể module tùy chỉnh nào. Nhấn <b>Tạo module mới</b> để tạo các khối Banner xen kẽ, Khối sản phẩm hoặc Khối thông báo rồi gắn vào <b>Bố cục trang chủ</b>.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function summarizeConfig(mod, contentItems, productGroups) {
  const cfg = mod.config || {};
  if (mod.type === 'BANNER_SLIDER' || mod.type === 'PROMO_BANNER' || mod.type === 'CATEGORY_SHORTCUTS') {
    const ids = Array.isArray(cfg.contentItemIds) ? cfg.contentItemIds : [];
    const size = cfg.width || cfg.height
      ? ` · ${cfg.width ? `${cfg.width}px` : 'Full'} × ${cfg.height ? `${cfg.height}px` : 'Tự động'}`
      : '';
    if (!ids.length) return `Tự động lấy tất cả mục đang bật${size}`;
    const names = ids
      .map((id) => contentItems.find((i) => i.id === Number(id))?.title)
      .filter(Boolean);
    return `${ids.length} mục đã chọn${names.length ? `: ${names.slice(0, 2).join(', ')}${names.length > 2 ? '…' : ''}` : ''}${size}`;
  }
  if (mod.type === 'PRODUCT_SHOWCASE') {
    const group = productGroups.find((g) => g.id === Number(cfg.productGroupId));
    const limit = cfg.limit ? ` · tối đa ${cfg.limit} SP` : '';
    return `${group ? `Nhóm: ${group.title}` : 'Chưa chọn nhóm sản phẩm'}${limit}`;
  }
  if (mod.type === 'RICH_TEXT') {
    return cfg.heading || cfg.body?.slice(0, 60) || 'Chưa nhập nội dung';
  }
  return '—';
}

function ModuleForm({ item, bannerOnly = false, contentItems, productGroups, busy, onClose, onSave, onContentAdded }) {
  const [name, setName] = useState(item.name || '');
  const [type, setType] = useState(item.type || 'BANNER_SLIDER');
  const [active, setActive] = useState(item.active !== false);
  const [config, setConfig] = useState(item.config || {});
  const [uploadingSlides, setUploadingSlides] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [slideUrls, setSlideUrls] = useState({});
  const [deletingSlideId, setDeletingSlideId] = useState(null);

  const deleteSlideItem = async (slideItem) => {
    if (!window.confirm(`Xóa ảnh “${slideItem.title}” khỏi kho ảnh banner?`)) return;
    setDeletingSlideId(slideItem.id);
    setUploadError('');
    try {
      await api.admin.homeContent.remove(slideItem.id);
      setConfig((cur) => {
        const existing = Array.isArray(cur.contentItemIds) ? cur.contentItemIds.map(Number) : [];
        return { ...cur, contentItemIds: existing.filter((x) => x !== Number(slideItem.id)) };
      });
      onContentAdded?.();
    } catch (err) {
      setUploadError(err.message || 'Không xóa được ảnh banner.');
    } finally {
      setDeletingSlideId(null);
    }
  };

  const setCfg = (key, value) => setConfig((cur) => ({ ...cur, [key]: value }));

  const toggleId = (id) => {
    const current = Array.isArray(config.contentItemIds) ? config.contentItemIds.map(Number) : [];
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setCfg('contentItemIds', next);
  };

  const moveSlideId = (id, dir) => {
    const current = Array.isArray(config.contentItemIds) ? config.contentItemIds.map(Number) : [];
    const idx = current.indexOf(Number(id));
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= current.length) return;
    const copy = [...current];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setCfg('contentItemIds', copy);
  };

  const handleQuickUploadSlides = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    setUploadError('');
    setUploadingSlides(true);
    const createdIds = [];
    const targetItemType = type === 'PROMO_BANNER' ? 'PROMO' : 'HERO';

    try {
      for (let i = 0; i < files.length; i++) {
        const rawFile = files[i];
        if (rawFile.size > 20 * 1024 * 1024) {
          setUploadError(`Ảnh "${rawFile.name}" vượt quá 20 MB.`);
          continue;
        }
        const cleanTitle = (rawFile.name || `Slide ${i + 1}`)
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim()
          .slice(0, 100) || `Banner Slide ${i + 1}`;

        const created = await api.admin.homeContent.create({
          type: targetItemType,
          title: cleanTitle,
          targetUrl: '/san-pham',
          sortOrder: i,
          active: true,
        });
        const optimized = await prepareUploadImage(rawFile);
        const body = new FormData();
        body.append('file', optimized);
        await api.admin.homeContent.uploadImage(created.id, body);
        createdIds.push(Number(created.id));
      }

      if (createdIds.length) {
        setConfig((cur) => {
          const existing = Array.isArray(cur.contentItemIds) ? cur.contentItemIds.map(Number) : [];
          return { ...cur, contentItemIds: [...existing, ...createdIds] };
        });
        onContentAdded?.();
      }
    } catch (err) {
      setUploadError(err.message || 'Không tải được ảnh slide lên máy chủ.');
    } finally {
      setUploadingSlides(false);
    }
  };

  const matchingContent = contentItems.filter((c) => {
    if (type === 'BANNER_SLIDER' || type === 'PROMO_BANNER') return c.type === 'HERO' || c.type === 'PROMO';
    if (type === 'CATEGORY_SHORTCUTS') return c.type === 'SHORTCUT';
    return false;
  });

  const orderedSelectedIds = (config.contentItemIds || []).map(Number);
  const selectedIds = new Set(orderedSelectedIds);

  return (
    <div className="oc-page-form">
      <div className="oc-form-header">
        <div className="oc-form-header-left">
          <h1>{type === 'BANNER_SLIDER' ? 'Banner trình chiếu (Slider)' : 'Banner quảng cáo'}</h1>
          <div className="oc-form-breadcrumb">
            <button type="button" onClick={onClose}>Nội dung trang chủ</button>
            <span>/</span>
            <span>{item.id ? `Chỉnh sửa: ${item.name}` : 'Thêm khối mới'}</span>
          </div>
        </div>
        <div className="oc-form-toolbar">
          <button type="submit" form="oc-module-form" className="primary admin-btn" disabled={busy}>
            <Icon name="save" size={15} /> {busy ? 'Đang lưu…' : 'Lưu module'}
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
            {item.id ? 'Chỉnh sửa bản thể module' : 'Tạo bản thể module mới'}
          </span>
        </div>
        <div className="oc-card-body">
          <form
            id="oc-module-form"
            className="oc-form-horizontal"
            onSubmit={(e) => {
              e.preventDefault();
              onSave({ id: item.id, name: name.trim(), type, active, config }, slideUrls);
            }}
          >
            <Field label="Tên module *" htmlFor="oc-mod-name" hint="Tên gợi nhớ hiển thị trong Bố cục trang chủ (ví dụ: Banner Sale Giữa Trang).">
              <input
                id="oc-mod-name"
                required
                maxLength="120"
                placeholder="Ví dụ: Banner khuyến mãi giữa trang"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>

            <Field label="Loại module *" htmlFor="oc-mod-type">
              <select
                id="oc-mod-type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setConfig({});
                }}
              >
                {(bannerOnly
                  ? MODULE_TYPES.filter(([val]) => val === 'BANNER_SLIDER' || val === 'PROMO_BANNER' || val === type)
                  : MODULE_TYPES
                ).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </Field>

            {(type === 'BANNER_SLIDER' || type === 'PROMO_BANNER' || type === 'CATEGORY_SHORTCUTS') && (
              <>
                <div className="oc-form-row">
                  <span className="oc-form-row-label">
                    {type === 'BANNER_SLIDER' ? 'Các trang Slide trong Slider' : 'Chọn dữ liệu hiển thị'}
                  </span>
                  <div>
                    {(type === 'BANNER_SLIDER' || type === 'PROMO_BANNER') && (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '10px', padding: '10px 12px', background: '#eef7fc', border: '1px solid #b6dff7', borderRadius: '4px' }}>
                        <div style={{ fontSize: '12.5px', color: '#155d87', maxWidth: '520px' }}>
                          {type === 'BANNER_SLIDER' ? (
                            <>
                              <b>Mẹo tạo Slider nhiều trang (như mi.com):</b> Chỉ cần tạo <b>1 Module</b> duy nhất loại <i>Banner trình chiếu (Slider)</i> và tích chọn <b>nhiều ảnh banner</b> bên dưới — các ảnh sẽ tự ghép thành các trang trượt ngang mượt mà!
                            </>
                          ) : (
                            <>
                              <b>Lưu ý:</b> Loại <i>Banner quảng cáo</i> sẽ xếp các ảnh tĩnh tách rời theo chiều dọc. Nếu muốn gộp nhiều ảnh trượt qua lại trong 1 khung, hãy đổi Loại module ở trên sang <b>Banner trình chiếu (Slider)</b>.
                            </>
                          )}
                        </div>
                        <label className="primary admin-btn" style={{ cursor: uploadingSlides ? 'wait' : 'pointer', margin: 0 }}>
                          <Icon name="plus" size={14} />
                          <span>{uploadingSlides ? 'Đang tải ảnh lên…' : 'Tải nhanh nhiều ảnh Slide'}</span>
                          <input
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            disabled={uploadingSlides || busy}
                            onChange={handleQuickUploadSlides}
                            hidden
                          />
                        </label>
                      </div>
                    )}

                    {uploadError && (
                      <div className="admin-alert" style={{ marginBottom: '10px' }} role="alert">
                        {uploadError}
                      </div>
                    )}

                    <small className="hint" style={{ display: 'block', marginBottom: '8px', color: '#6c757d' }}>
                      {type === 'BANNER_SLIDER'
                        ? `Đã chọn ${orderedSelectedIds.length} trang slide. Tích chọn các banner bên dưới để đưa vào cùng 1 khung trượt (có thể bấm ↑ ↓ để đổi thứ tự trang).`
                        : 'Không chọn mục nào = tự động hiển thị tất cả mục đang bật. Tích chọn cụ thể để tách khối riêng.'}
                    </small>

                    {matchingContent.length ? (
                      <div style={{ display: 'grid', gap: '8px', maxHeight: '300px', overflowY: 'auto', padding: '10px', border: '1px solid #dee2e6', background: '#f8f9fa' }}>
                        {[...matchingContent]
                          .sort((a, b) => {
                            const ia = orderedSelectedIds.indexOf(Number(a.id));
                            const ib = orderedSelectedIds.indexOf(Number(b.id));
                            if (ia !== -1 && ib !== -1) return ia - ib;
                            if (ia !== -1) return -1;
                            if (ib !== -1) return 1;
                            return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
                          })
                          .map((c) => {
                            const isChecked = selectedIds.has(Number(c.id));
                            const pos = orderedSelectedIds.indexOf(Number(c.id));
                            return (
                              <div
                                key={c.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '10px',
                                  padding: '8px 10px',
                                  background: isChecked ? '#ffffff' : 'transparent',
                                  border: isChecked ? '1px solid #90caf9' : '1px solid #e9ecef',
                                  borderRadius: '4px',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleId(Number(c.id))}
                                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                                />
                                {c.imageUrl ? (
                                  <img
                                    src={c.imageUrl}
                                    alt=""
                                    style={{ width: '76px', height: '42px', objectFit: 'cover', borderRadius: '3px', border: '1px solid #dee2e6', flexShrink: 0 }}
                                  />
                                ) : (
                                  <span style={{ width: '76px', height: '42px', display: 'grid', placeItems: 'center', background: '#e9ecef', fontSize: '10px', color: '#6c757d', borderRadius: '3px', flexShrink: 0 }}>
                                    Chưa có ảnh
                                  </span>
                                )}
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#212529' }}>
                                    {isChecked && <span style={{ color: '#1e91cf', marginRight: '6px' }}>Trang #{pos + 1}:</span>}
                                    {c.title}
                                    {!c.active && <span style={{ color: '#842029', marginLeft: '6px' }}>(đang ẩn)</span>}
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                    <span style={{ color: '#6c757d', fontSize: '11.5px', flexShrink: 0 }}>Liên kết:</span>
                                    <input
                                      type="text"
                                      aria-label={`Liên kết đích cho ${c.title}`}
                                      placeholder="/san-pham hoặc /danh-muc/laptop"
                                      value={slideUrls[c.id] ?? (c.targetUrl || '')}
                                      onChange={(e) => setSlideUrls((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                      style={{ padding: '3px 7px', fontSize: '12px', border: '1px solid #ced4da', borderRadius: '4px', maxWidth: '280px', background: '#fff' }}
                                    />
                                  </div>
                                </div>
                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                  {isChecked && orderedSelectedIds.length > 1 && (
                                    <>
                                      <button
                                        type="button"
                                        className="admin-action"
                                        disabled={pos <= 0}
                                        onClick={() => moveSlideId(c.id, -1)}
                                        title="Đưa trang này lên trước"
                                      >
                                        ↑
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-action"
                                        disabled={pos >= orderedSelectedIds.length - 1}
                                        onClick={() => moveSlideId(c.id, 1)}
                                        title="Đưa trang này xuống sau"
                                      >
                                        ↓
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    className="admin-action danger"
                                    disabled={deletingSlideId === c.id || busy}
                                    onClick={() => deleteSlideItem(c)}
                                    title="Xóa ảnh này"
                                  >
                                    <Icon name="trash" size={12} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : (
                      <p className="admin-muted" style={{ margin: 0 }}>
                        Chưa có ảnh slide nào. Hãy nhấn nút <b>+ Tải nhanh nhiều ảnh Slide</b> màu xanh ở trên để chọn nhiều ảnh cùng lúc!
                      </p>
                    )}
                  </div>
                </div>
                {(type === 'BANNER_SLIDER' || type === 'PROMO_BANNER') && (
                  <>
                    <Field label="Chiều rộng khối (px)" htmlFor="oc-mod-width" hint="Chiều rộng hiển thị của module banner (để trống = Full 100% chiều rộng màn hình).">
                      <input
                        id="oc-mod-width"
                        type="number"
                        min="200"
                        max="3840"
                        placeholder="Để trống = Full 100%"
                        value={config.width ?? ''}
                        onChange={(e) => setCfg('width', e.target.value === '' ? null : Number(e.target.value))}
                      />
                    </Field>
                    <Field label="Chiều cao khối (px)" htmlFor="oc-mod-height" hint="Chiều cao hiển thị của module banner (120–1400 px).">
                      <input
                        id="oc-mod-height"
                        type="number"
                        min="120"
                        max="1400"
                        placeholder="Ví dụ: 480"
                        value={config.height ?? ''}
                        onChange={(e) => setCfg('height', e.target.value === '' ? null : Number(e.target.value))}
                      />
                    </Field>
                    <div className="oc-form-row">
                      <span className="oc-form-row-label">Kích thước nhanh</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {[
                          ['Full × 560px', null, 560],
                          ['Full × 420px', null, 420],
                          ['1280 × 460px', 1280, 460],
                          ['1000 × 320px', 1000, 320],
                          ['Mặc định tự động', null, null],
                        ].map(([label, w, h]) => (
                          <button
                            key={label}
                            type="button"
                            className="admin-spec-chip"
                            onClick={() => setConfig((cur) => ({ ...cur, width: w, height: h }))}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}
                {type === 'PROMO_BANNER' && (
                  <>
                    <Field
                      label="Tiêu đề hiển thị bên trái banner"
                      htmlFor="oc-mod-overlay-title"
                      hint="Chữ lớn, đậm hiển thị bên trái ảnh. Để trống nếu chỉ muốn hiện nguyên ảnh."
                    >
                      <input
                        id="oc-mod-overlay-title"
                        maxLength="120"
                        placeholder="Ví dụ: Giảm sốc phụ kiện gaming"
                        value={config.overlayTitle ?? ''}
                        onChange={(e) => setCfg('overlayTitle', e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Dòng mô tả nhỏ bên dưới"
                      htmlFor="oc-mod-overlay-sub"
                      hint="Chữ nhỏ hơn nằm dưới tiêu đề (có thể nhấn Enter để xuống dòng)."
                    >
                      <textarea
                        id="oc-mod-overlay-sub"
                        rows="2"
                        maxLength="240"
                        placeholder="Ví dụ: Ưu đãi chỉ có trong tuần này!"
                        value={config.overlaySubtitle ?? ''}
                        onChange={(e) => setCfg('overlaySubtitle', e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Chữ trên nút bấm (tùy chọn)"
                      htmlFor="oc-mod-overlay-cta"
                      hint="Ví dụ: Tìm hiểu thêm hoặc Mua ngay. Để trống nếu không cần nút."
                    >
                      <input
                        id="oc-mod-overlay-cta"
                        maxLength="40"
                        placeholder="Ví dụ: Tìm hiểu thêm"
                        value={config.ctaText ?? ''}
                        onChange={(e) => setCfg('ctaText', e.target.value)}
                      />
                    </Field>
                    <Field label="Màu chữ trên ảnh" htmlFor="oc-mod-text-theme">
                      <select
                        id="oc-mod-text-theme"
                        value={config.textTheme || 'light'}
                        onChange={(e) => setCfg('textTheme', e.target.value)}
                      >
                        <option value="light">Chữ trắng (phù hợp ảnh nền tối)</option>
                        <option value="dark">Chữ đen (phù hợp ảnh nền sáng)</option>
                      </select>
                    </Field>
                  </>
                )}
              </>
            )}

            {type === 'PRODUCT_SHOWCASE' && (
              <>
                <Field label="Nhóm sản phẩm *" htmlFor="oc-mod-group">
                  <select
                    id="oc-mod-group"
                    required
                    value={config.productGroupId ?? ''}
                    onChange={(e) => setCfg('productGroupId', e.target.value ? Number(e.target.value) : null)}
                  >
                    <option value="">-- Chọn nhóm sản phẩm --</option>
                    {productGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.products?.length || 0} SP)
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Số sản phẩm tối đa" htmlFor="oc-mod-limit" hint="Giới hạn số sản phẩm hiển thị trong khối (để trống = hiển thị toàn bộ nhóm).">
                  <input
                    id="oc-mod-limit"
                    type="number"
                    min="1"
                    max="24"
                    placeholder="Ví dụ: 8"
                    value={config.limit ?? ''}
                    onChange={(e) => setCfg('limit', e.target.value === '' ? null : Number(e.target.value))}
                  />
                </Field>
                <div className="oc-form-row">
                  <span className="oc-form-row-label">Thẻ Xem tất cả</span>
                  <label className="oc-switch">
                    <input
                      type="checkbox"
                      checked={config.showViewAll !== false}
                      onChange={(e) => setCfg('showViewAll', e.target.checked)}
                    />
                    <span>Hiển thị thẻ “Tất cả sản phẩm →” cuối danh sách</span>
                  </label>
                </div>
              </>
            )}

            {type === 'RICH_TEXT' && (
              <>
                <Field label="Tiêu đề khối *" htmlFor="oc-mod-heading">
                  <input
                    id="oc-mod-heading"
                    required
                    maxLength="150"
                    placeholder="Ví dụ: Ưu đãi mua kèm phụ kiện giảm 15%"
                    value={config.heading || ''}
                    onChange={(e) => setCfg('heading', e.target.value)}
                  />
                </Field>
                <Field label="Nội dung mô tả" htmlFor="oc-mod-body">
                  <textarea
                    id="oc-mod-body"
                    rows="3"
                    maxLength="1000"
                    placeholder="Nhập nội dung thông báo hoặc chương trình khuyến mãi…"
                    value={config.body || ''}
                    onChange={(e) => setCfg('body', e.target.value)}
                  />
                </Field>
                <Field label="Chữ trên nút hành động" htmlFor="oc-mod-cta-text">
                  <input
                    id="oc-mod-cta-text"
                    maxLength="60"
                    placeholder="Ví dụ: Xem ưu đãi ngay"
                    value={config.ctaText || ''}
                    onChange={(e) => setCfg('ctaText', e.target.value)}
                  />
                </Field>
                <Field label="Liên kết nút hành động" htmlFor="oc-mod-cta-url">
                  <input
                    id="oc-mod-cta-url"
                    maxLength="300"
                    placeholder="/san-pham"
                    value={config.ctaUrl || ''}
                    onChange={(e) => setCfg('ctaUrl', e.target.value)}
                  />
                </Field>
                <Field label="Màu nền khối" htmlFor="oc-mod-bg">
                  <input
                    id="oc-mod-bg"
                    maxLength="20"
                    placeholder="#f1fafb"
                    value={config.backgroundColor || ''}
                    onChange={(e) => setCfg('backgroundColor', e.target.value)}
                  />
                </Field>
              </>
            )}

            <div className="oc-form-row">
              <span className="oc-form-row-label">Trạng thái</span>
              <label className="oc-switch">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                <span>{active ? 'Đang bật (cho phép hiển thị trên trang chủ)' : 'Đang tắt'}</span>
              </label>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
