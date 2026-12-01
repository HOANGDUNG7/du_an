import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { ErrorState, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback } from './AdminShared.jsx';
import { MODULE_TYPE_LABEL } from './AdminHomeModules.jsx';

const BUILTIN_MODULES = {
  HERO_BANNERS: {
    title: 'Banner đầu trang',
    description: 'Hiển thị các banner đầu trang đang bật.',
    targetTab: 'campaigns',
    targetLabel: 'Quản lý banner',
    countKey: 'heroActive',
    countUnit: 'banner đang bật',
  },
  CATEGORY_SHORTCUTS: {
    title: 'Thanh danh mục nhanh',
    description: 'Hiển thị các ô lối tắt danh mục theo phong cách Apple Store.',
    targetTab: 'shortcuts',
    targetLabel: 'Quản lý ô danh mục',
    countKey: 'shortcutActive',
    countUnit: 'ô danh mục đang bật',
  },
  PROMO_POSTS: {
    title: 'Banner quảng cáo mặc định',
    description: 'Hiển thị các bài quảng cáo đang bật.',
    targetTab: 'campaigns',
    targetLabel: 'Quản lý quảng cáo',
    countKey: 'promoActive',
    countUnit: 'bài quảng cáo đang bật',
  },
  CATEGORY_PRODUCTS: {
    title: 'Khung sản phẩm theo danh mục',
    description: 'Hiển thị các khung sản phẩm gắn trực tiếp theo danh mục.',
    targetTab: 'products',
    targetLabel: 'Quản lý nhóm SP',
    countKey: 'categoryGroupCount',
    countUnit: 'khung danh mục',
  },
  BENEFITS: {
    title: 'Vì sao mua sắm tại Qubix',
    description: 'Khối 4 cam kết chính hãng, bảo hành, giao hàng và hỗ trợ kỹ thuật ở cuối trang.',
    targetTab: null,
  },
};

function flattenLayout(items = []) {
  const top = items
    .filter((item) => item.zone === 'CONTENT_TOP' && item.key !== 'FEATURED_SETUPS')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const bottom = items
    .filter((item) => item.zone !== 'CONTENT_TOP' && item.key !== 'FEATURED_SETUPS')
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return [...top, ...bottom].map((item, idx) => ({
    ...item,
    zone: 'CONTENT_TOP',
    sortOrder: idx,
  }));
}

export default function AdminHomeLayout({
  reloadKey = 0,
  onOpenTab,
  onEditModule,
  onEditProductGroup,
  counts = null,
  moduleInstances = [],
  productGroups = [],
}) {
  const [draft, setDraft] = useState([]);
  const [baseline, setBaseline] = useState([]);
  const [selectedAddKey, setSelectedAddKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ error: '', success: '' });

  const { data, loading, error, reload } = useAsync(
    () => (api.admin.homeLayout?.list ? api.admin.homeLayout.list() : Promise.resolve([])),
    [reloadKey]
  );

  const instanceMap = useMemo(
    () => new Map((moduleInstances || []).map((m) => [m.key, m])),
    [moduleInstances]
  );

  // Loại bỏ các khối "(Mặc định)" đã bị thay thế bởi khối tùy chỉnh cùng loại hoặc khung danh mục rỗng dư thừa
  const isRedundantBuiltin = (key, list) => {
    const hasCustomType = (targetType) =>
      list.some((m) => {
        if (!m.key.startsWith('MODULE_')) return false;
        const inst = instanceMap.get(m.key);
        return inst && inst.active !== false && inst.type === targetType;
      });
    if (key === 'HERO_BANNERS' && hasCustomType('BANNER_SLIDER')) return true;
    if (key === 'PROMO_POSTS' && hasCustomType('PROMO_BANNER')) return true;
    if (key === 'CATEGORY_SHORTCUTS' && hasCustomType('CATEGORY_SHORTCUTS')) return true;
    if (key === 'CATEGORY_PRODUCTS' && counts && counts.categoryGroupCount === 0) return true;
    return false;
  };

  useEffect(() => {
    if (data) {
      const normalized = flattenLayout(data);
      setDraft(normalized);
      setBaseline(normalized);
    }
  }, [data]);

  const visibleDraft = useMemo(
    () => draft.filter((item) => !isRedundantBuiltin(item.key, draft)),
    [draft, instanceMap, counts]
  );

  const visibleBaseline = useMemo(
    () => baseline.filter((item) => !isRedundantBuiltin(item.key, baseline)),
    [baseline, instanceMap, counts]
  );

  const serializeLayout = (list) =>
    JSON.stringify(list.map(({ key, active }, idx) => ({ key, sortOrder: idx, active: Boolean(active) })));

  const changed = serializeLayout(visibleDraft) !== serializeLayout(visibleBaseline);

  const standaloneGroups = useMemo(
    () => (productGroups || []).filter((g) => g.source === 'MANUAL' && !g.categoryId),
    [productGroups]
  );

  const placedKeys = useMemo(() => new Set(visibleDraft.map((item) => item.key)), [visibleDraft]);

  const availableOptions = useMemo(() => {
    const bannerMods = (moduleInstances || [])
      .filter((m) => !placedKeys.has(m.key))
      .map((m) => ({
        group: 'Khối Banner & Quảng cáo',
        key: m.key,
        title: `${m.name} (${MODULE_TYPE_LABEL[m.type] || m.type})`,
      }));
    const groups = standaloneGroups
      .filter((g) => !placedKeys.has(`PRODUCT_GROUP_${g.id}`))
      .map((g) => ({
        group: 'Nhóm sản phẩm',
        key: `PRODUCT_GROUP_${g.id}`,
        title: g.title,
      }));
    const builtins = Object.entries(BUILTIN_MODULES)
      .filter(([key]) => !placedKeys.has(key) && !isRedundantBuiltin(key, visibleDraft))
      .map(([key, meta]) => ({
        group: 'Khối hệ thống',
        key,
        title: meta.title,
      }));
    return { bannerMods, groups, builtins };
  }, [moduleInstances, standaloneGroups, placedKeys, visibleDraft, counts]);

  const addModule = () => {
    if (!selectedAddKey || placedKeys.has(selectedAddKey)) return;
    const inst = instanceMap.get(selectedAddKey);
    const groupMatch = standaloneGroups.find((g) => `PRODUCT_GROUP_${g.id}` === selectedAddKey);
    const title = inst?.name || groupMatch?.title || null;
    setDraft((items) => {
      const cleaned = items.filter((item) => item.key !== selectedAddKey);
      return flattenLayout([...cleaned, { key: selectedAddKey, title, zone: 'CONTENT_TOP', sortOrder: cleaned.length, active: true }]);
    });
    setSelectedAddKey('');
  };

  const removeModule = (key) => {
    setDraft((items) => flattenLayout(items.filter((item) => item.key !== key)));
  };

  const toggleActive = (key, active) => {
    setDraft((items) => items.map((item) => (item.key === key ? { ...item, active } : item)));
  };

  const move = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= visibleDraft.length) return;
    const reordered = [...visibleDraft];
    [reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]];
    setDraft(reordered.map((item, idx) => ({ ...item, zone: 'CONTENT_TOP', sortOrder: idx })));
  };

  const resetDraft = () => {
    setDraft(baseline);
    setFeedback({ error: '', success: '' });
  };

  const save = async () => {
    setBusy(true);
    setFeedback({ error: '', success: '' });
    try {
      const payload = visibleDraft.map(({ key, active }, idx) => ({
        key,
        zone: 'CONTENT_TOP',
        sortOrder: idx,
        active: Boolean(active),
      }));
      const saved = await api.admin.homeLayout.save(payload);
      const normalized = flattenLayout(saved);
      setDraft(normalized);
      setBaseline(normalized);
      setFeedback({ error: '', success: 'Đã lưu bố cục trang chủ.' });
    } catch (e) {
      setFeedback({ error: e.message || 'Không lưu được bố cục trang chủ.', success: '' });
    } finally {
      setBusy(false);
    }
  };

  const describeModule = (module) => {
    const builtin = BUILTIN_MODULES[module.key];
    if (builtin) {
      return {
        title: builtin.title,
        description: builtin.description,
        countVal: builtin.countKey && counts ? counts[builtin.countKey] : null,
        countUnit: builtin.countUnit,
        badge: null,
        onEdit: builtin.targetTab && onOpenTab ? () => onOpenTab(builtin.targetTab) : null,
      };
    }
    if (module.key.startsWith('MODULE_')) {
      const inst = instanceMap.get(module.key);
      return {
        title: inst?.name || module.title || module.key,
        description: inst
          ? `${MODULE_TYPE_LABEL[inst.type] || inst.type}${!inst.active ? ' · Đang tắt' : ''}`
          : 'Khối banner tùy chỉnh',
        countVal: null,
        badge: inst?.type === 'BANNER_SLIDER' ? 'Slider' : 'Banner',
        onEdit: inst && onEditModule ? () => onEditModule(inst) : () => onOpenTab?.('campaigns'),
      };
    }
    if (module.key.startsWith('PRODUCT_GROUP_')) {
      const groupId = Number(module.key.slice('PRODUCT_GROUP_'.length));
      const group = standaloneGroups.find((g) => g.id === groupId);
      return {
        title: group?.title || module.title || 'Nhóm sản phẩm',
        description: group ? `Hiển thị ${group.products?.length || 0} sản phẩm đã chọn` : 'Nhóm sản phẩm chọn tay trên trang chủ.',
        countVal: null,
        badge: 'Nhóm sản phẩm',
        onEdit: onEditProductGroup ? () => onEditProductGroup(groupId) : () => onOpenTab?.('products'),
      };
    }
    return {
      title: module.title || module.key,
      description: 'Khối nội dung trang chủ',
      countVal: null,
      badge: null,
      onEdit: null,
    };
  };

  const activeSequence = useMemo(
    () => visibleDraft.filter((item) => item.active).map((item) => describeModule(item).title),
    [visibleDraft, instanceMap, standaloneGroups]
  );

  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading && !data) return <Loading label="Đang tải bố cục trang chủ…" />;

  const totalAvailable =
    availableOptions.bannerMods.length +
    availableOptions.groups.length +
    availableOptions.builtins.length;

  return (
    <section className="admin-home-layout">
      <Feedback
        error={feedback.error}
        success={feedback.success}
        onDismiss={() => setFeedback({ error: '', success: '' })}
      />

      <div className="oc-card">
        <div className="oc-card-header">
          <span className="oc-card-header-title">
            <Icon name="grid" size={15} />
            Thứ tự hiển thị trên trang chủ (từ trên xuống dưới)
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {changed && <span className="oc-unsaved-badge">Có thay đổi chưa lưu</span>}
            {changed && (
              <button type="button" className="secondary admin-btn" disabled={busy} onClick={resetDraft}>
                <Icon name="reply" size={14} /> Hoàn tác
              </button>
            )}
            <button type="button" className="primary admin-btn" disabled={!changed || busy} onClick={save}>
              <Icon name="save" size={14} /> {busy ? 'Đang lưu…' : 'Lưu bố cục'}
            </button>
          </div>
        </div>

        <div className="oc-card-body">
          <div className="oc-layout-preview-bar" aria-label="Thứ tự hiển thị trên trang chủ">
            <strong style={{ marginRight: '4px' }}>Thứ tự hiện tại:</strong>
            {activeSequence.length ? (
              activeSequence.map((label, idx) => (
                <span key={`${label}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span className="oc-layout-preview-step">{idx + 1}. {label}</span>
                  {idx < activeSequence.length - 1 && <span className="oc-layout-preview-arrow">→</span>}
                </span>
              ))
            ) : (
              <span className="admin-muted" style={{ margin: 0 }}>Chưa có khối nào đang bật hiển thị.</span>
            )}
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th style={{ width: '96px', textAlign: 'center' }}>Thứ tự</th>
                  <th>Khối nội dung</th>
                  <th style={{ width: '120px', textAlign: 'center' }}>Hiển thị</th>
                  <th style={{ width: '180px', textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleDraft.map((module, index) => {
                  const info = describeModule(module);
                  const isEmptyWhileActive = module.active && info.countVal === 0;

                  return (
                    <tr key={module.key} style={{ opacity: module.active ? 1 : 0.6 }}>
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <span style={{ minWidth: '18px', fontWeight: 700, color: '#4c4d5a' }}>{index + 1}</span>
                          <button
                            type="button"
                            className="admin-action"
                            style={{ padding: '3px 6px' }}
                            aria-label={`Đưa ${info.title} lên`}
                            title="Di chuyển lên"
                            disabled={busy || index === 0}
                            onClick={() => move(index, -1)}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="admin-action"
                            style={{ padding: '3px 6px' }}
                            aria-label={`Đưa ${info.title} xuống`}
                            title="Di chuyển xuống"
                            disabled={busy || index === visibleDraft.length - 1}
                            onClick={() => move(index, 1)}
                          >
                            ↓
                          </button>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ color: '#333333', fontSize: '13.5px' }}>{info.title}</strong>
                          {info.badge && <span className="oc-module-count" style={{ marginTop: 0 }}>{info.badge}</span>}
                        </div>
                        <small style={{ display: 'block', color: '#6c757d', fontSize: '12px', marginTop: '2px' }}>{info.description}</small>
                        {info.countVal != null && (
                          isEmptyWhileActive ? (
                            <span className="oc-module-warn">
                              <Icon name="alertCircle" size={12} /> Chưa có dữ liệu đang bật
                            </span>
                          ) : (
                            <span className="oc-module-count">
                              {info.countVal} {info.countUnit}
                            </span>
                          )
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <label className="oc-switch" style={{ justifyContent: 'center' }}>
                          <input
                            type="checkbox"
                            checked={module.active}
                            disabled={busy}
                            onChange={(event) => toggleActive(module.key, event.target.checked)}
                          />
                          <span>{module.active ? 'Bật' : 'Ẩn'}</span>
                        </label>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="admin-row-actions" style={{ justifyContent: 'flex-end' }}>
                          {info.onEdit && (
                            <button
                              type="button"
                              className="admin-action oc-edit"
                              onClick={info.onEdit}
                              title={`Chỉnh sửa ${info.title}`}
                            >
                              <Icon name="edit" size={13} /> Sửa
                            </button>
                          )}
                          <button
                            type="button"
                            className="admin-action danger"
                            disabled={busy}
                            title="Gỡ khỏi trang chủ (không xóa dữ liệu gốc)"
                            onClick={() => removeModule(module.key)}
                          >
                            <Icon name="minus" size={13} /> Gỡ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!visibleDraft.length && (
                  <tr>
                    <td className="admin-empty" colSpan="4">
                      Chưa có khối nội dung nào trên trang chủ. Chọn khối ở dòng bên dưới để thêm.
                    </td>
                  </tr>
                )}
              </tbody>
              {totalAvailable > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan="4" style={{ background: '#f8f9fa', padding: '10px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                        <select
                          aria-label="Chọn khối thêm vào trang chủ"
                          value={selectedAddKey}
                          disabled={busy}
                          onChange={(e) => setSelectedAddKey(e.target.value)}
                          style={{ minWidth: '280px', padding: '6px 10px', border: '1px solid #ced4da', borderRadius: '4px', fontSize: '12px', background: '#fff' }}
                        >
                          <option value="">-- Chọn khối để thêm vào trang chủ --</option>
                          {availableOptions.bannerMods.length > 0 && (
                            <optgroup label="Khối Banner & Quảng cáo">
                              {availableOptions.bannerMods.map((opt) => (
                                <option key={opt.key} value={opt.key}>{opt.title}</option>
                              ))}
                            </optgroup>
                          )}
                          {availableOptions.groups.length > 0 && (
                            <optgroup label="Nhóm sản phẩm">
                              {availableOptions.groups.map((opt) => (
                                <option key={opt.key} value={opt.key}>{opt.title}</option>
                              ))}
                            </optgroup>
                          )}
                          {availableOptions.builtins.length > 0 && (
                            <optgroup label="Khối hệ thống">
                              {availableOptions.builtins.map((opt) => (
                                <option key={opt.key} value={opt.key}>{opt.title}</option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        <button
                          type="button"
                          className="primary admin-btn"
                          style={{ padding: '6px 12px', fontSize: '12px' }}
                          disabled={busy || !selectedAddKey}
                          onClick={addModule}
                        >
                          <Icon name="plus" size={14} /> Thêm vào trang chủ
                        </button>
                      </div>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
