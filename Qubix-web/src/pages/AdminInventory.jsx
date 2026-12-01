import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { formatDateTime } from '../lib/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { ErrorState, Field, Loading, Pagination } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { Feedback, MOVEMENT_NAMES, STOCK_NAMES, useAction } from './AdminShared.jsx';

const EMPTY_INV_FILTER = { q: '', state: '', type: '' };

const MOVEMENT_TONES = {
  INIT: 'tone-success',
  RESTOCK: 'tone-success',
  CANCEL: 'tone-success',
  ORDER: 'tone-warning',
  DAMAGED: 'tone-danger',
  STOCKTAKE: 'tone-info',
  OTHER: 'tone-neutral',
};

export default function Inventory() {
  const toast = useToast();
  const [tab, setTab] = useState('stock');
  const [draftFilter, setDraftFilter] = useState(EMPTY_INV_FILTER);
  const [appliedFilter, setAppliedFilter] = useState(EMPTY_INV_FILTER);
  const [page, setPage] = useState(1);
  const [modalState, setModalState] = useState(null); // { item, initialMode: 'adjust' | 'count' | 'threshold' }
  const [reloadKey, setReloadKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const action = useAction();

  // Lấy số đếm nhanh sức khỏe kho (hết hàng / sắp hết)
  const summaryStats = useAsync(
    () => (api.admin.dashboard ? api.admin.dashboard('30d').catch(() => null) : Promise.resolve(null)),
    [reloadKey]
  );

  const params = useMemo(
    () => ({
      q: appliedFilter.q.trim() || undefined,
      ...(tab === 'stock'
        ? { state: appliedFilter.state || undefined }
        : { type: appliedFilter.type || undefined }),
      page: page - 1,
      size: 12,
    }),
    [appliedFilter, page, tab]
  );

  const endpoint = tab === 'stock' ? api.admin.inventory : api.admin.inventoryMovements;
  const { data, loading, error, reload } = useAsync(() => endpoint(params), [tab, JSON.stringify(params), reloadKey], {
    keepPrevious: true,
  });

  const applyFilter = (e) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilter({ ...draftFilter });
  };

  const resetFilter = () => {
    setDraftFilter(EMPTY_INV_FILTER);
    setAppliedFilter(EMPTY_INV_FILTER);
    setPage(1);
  };

  const quickFilterByState = (stateCode) => {
    const next = { ...EMPTY_INV_FILTER, state: stateCode };
    setTab('stock');
    setDraftFilter(next);
    setAppliedFilter(next);
    setPage(1);
  };

  const openSkuHistory = (sku) => {
    const next = { ...EMPTY_INV_FILTER, q: sku };
    setTab('history');
    setDraftFilter(next);
    setAppliedFilter(next);
    setPage(1);
  };

  const refresh = () => {
    reload();
    setReloadKey((v) => v + 1);
  };

  const handleSaveModal = async (payload, mode) => {
    if (!modalState?.item) return;
    const item = modalState.item;
    let result;
    if (mode === 'threshold') {
      result = await action.run(
        () => api.admin.setInventoryThreshold(item.variantId, payload.threshold),
        `Đã cập nhật ngưỡng cảnh báo SKU ${item.sku} thành ${payload.threshold}.`
      );
    } else if (mode === 'count') {
      result = await action.run(
        () => api.admin.stocktake(item.variantId, payload),
        `Đã ghi nhận kiểm kê cho SKU ${item.sku}.`
      );
    } else {
      result = await action.run(
        () => api.admin.adjustStock(item.variantId, payload),
        `Đã điều chỉnh tồn kho cho SKU ${item.sku}.`
      );
    }
    if (result?.ok) {
      setModalState(null);
      refresh();
    }
  };

  const handleExportExcel = async () => {
    if (!api.admin?.exportReportExcel || exporting) return;
    setExporting(true);
    try {
      const filename = await api.admin.exportReportExcel({
        type: 'inventory',
        state: appliedFilter.state || undefined,
      });
      toast(`Đã xuất tệp Excel tồn kho: ${filename}`, 'success');
    } catch (err) {
      toast(err?.message || 'Không thể xuất tệp Excel tồn kho.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const cards = summaryStats.data?.cards;
  const outCount = cards?.outOfStockVariants ?? 0;
  const lowCount = cards?.lowStockVariants ?? 0;

  return (
    <div className="qdash qinv">
      {/* Header gọn + nút Xuất Excel */}
      <div className="qdash-header">
        <div>
          <span className="qrep-eyebrow">VẬN HÀNH KHO</span>
          <h1>Quản lý tồn kho</h1>
          <p>Theo dõi lượng tồn theo SKU, nhận diện sớm hàng sắp hết, kiểm kê và tra cứu lịch sử biến động xuất/nhập.</p>
        </div>
        <div className="qdash-header-actions">
          <button
            type="button"
            className="primary admin-btn"
            disabled={exporting}
            onClick={handleExportExcel}
          >
            <Icon name="download" size={14} /> {exporting ? 'Đang xuất Excel…' : '↓ Xuất Excel (.xlsx)'}
          </button>
        </div>
      </div>

      {/* Tầng 1: 3 Thẻ KPI sức khỏe kho (bấm để lọc nhanh) */}
      <section className="qdash-kpi-grid qrep-kpi-3" aria-label="Tổng quan tình trạng kho">
        <button
          type="button"
          className={`qdash-kpi-card is-clickable${tab === 'stock' && !appliedFilter.state ? ' qinv-kpi-active' : ''}`}
          onClick={() => quickFilterByState('')}
        >
          <div className="qdash-kpi-top">
            <span className="qdash-kpi-label">Tất cả SKU trong kho</span>
            <span className="qdash-kpi-icon tone-blue"><Icon name="inventory" size={18} /></span>
          </div>
          <strong className="qdash-kpi-value">
            {tab === 'stock' && !appliedFilter.state && data?.totalElements != null ? `${data.totalElements} SKU` : 'Xem tất cả'}
          </strong>
          <span className="qdash-kpi-sub">Nhấp để hiển thị toàn bộ danh sách tồn kho</span>
        </button>

        <button
          type="button"
          className={`qdash-kpi-card is-clickable${tab === 'stock' && appliedFilter.state === 'OUT' ? ' qinv-kpi-active' : ''}`}
          onClick={() => quickFilterByState('OUT')}
        >
          <div className="qdash-kpi-top">
            <span className="qdash-kpi-label">Phiên bản hết hàng</span>
            <span className="qdash-kpi-icon tone-amber"><Icon name="box" size={18} /></span>
          </div>
          <strong className="qdash-kpi-value" style={{ color: outCount > 0 ? '#dc2626' : undefined }}>
            {outCount} SKU
          </strong>
          <span className="qdash-kpi-sub">Tồn kho bằng 0 · Nhấp để lọc nhanh cần nhập hàng</span>
        </button>

        <button
          type="button"
          className={`qdash-kpi-card is-clickable${tab === 'stock' && appliedFilter.state === 'LOW' ? ' qinv-kpi-active' : ''}`}
          onClick={() => quickFilterByState('LOW')}
        >
          <div className="qdash-kpi-top">
            <span className="qdash-kpi-label">Phiên bản sắp hết hàng</span>
            <span className="qdash-kpi-icon tone-indigo"><Icon name="bulb" size={18} /></span>
          </div>
          <strong className="qdash-kpi-value" style={{ color: lowCount > 0 ? '#d97706' : undefined }}>
            {lowCount} SKU
          </strong>
          <span className="qdash-kpi-sub">Tồn kho chạm hoặc dưới ngưỡng cảnh báo</span>
        </button>
      </section>

      <Feedback error={action.error || error?.message} success={action.success} onDismiss={() => { action.setError(''); action.setSuccess(''); }} />

      {/* Thanh chuyển Tab */}
      <div className="oc-nav-tabs qrep-tabs">
        <button
          type="button"
          className={tab === 'stock' ? 'active' : ''}
          onClick={() => {
            setTab('stock');
            setPage(1);
          }}
        >
          Tồn kho hiện tại theo SKU
        </button>
        <button
          type="button"
          className={tab === 'history' ? 'active' : ''}
          onClick={() => {
            setTab('history');
            setPage(1);
          }}
        >
          Lịch sử biến động xuất nhập
        </button>
      </div>

      {/* Thanh bộ lọc ngang 100% chiều rộng */}
      <form className="qrep-filter-bar" onSubmit={applyFilter}>
        <div className="qrep-filter-controls">
          <label className="qrep-field qord-search-field">
            <span>{tab === 'stock' ? 'Tìm SKU / Sản phẩm' : 'Tìm SKU / Mã đơn hàng'}</span>
            <input
              id="filter-inv-q"
              placeholder={tab === 'stock' ? 'Nhập mã SKU hoặc tên sản phẩm…' : 'Nhập mã SKU hoặc mã đơn liên quan…'}
              value={draftFilter.q}
              onChange={(e) => setDraftFilter({ ...draftFilter, q: e.target.value })}
            />
          </label>

          {tab === 'stock' ? (
            <label className="qrep-field">
              <span>Tình trạng tồn kho</span>
              <select
                id="filter-inv-state"
                value={draftFilter.state}
                onChange={(e) => setDraftFilter({ ...draftFilter, state: e.target.value })}
              >
                <option value="">Tất cả tình trạng</option>
                <option value="OUT">Đã hết hàng</option>
                <option value="LOW">Sắp hết hàng</option>
              </select>
            </label>
          ) : (
            <label className="qrep-field">
              <span>Loại biến động</span>
              <select
                id="filter-inv-type"
                value={draftFilter.type}
                onChange={(e) => setDraftFilter({ ...draftFilter, type: e.target.value })}
              >
                <option value="">Mọi loại biến động</option>
                {Object.entries(MOVEMENT_NAMES).map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="qrep-filter-btns">
            <button type="submit" className="primary admin-btn">
              Lọc dữ liệu
            </button>
            <button type="button" className="secondary admin-btn" onClick={resetFilter}>
              Đặt lại
            </button>
          </div>
        </div>
      </form>

      {/* Bảng dữ liệu 100% chiều rộng */}
      <section className="qdash-card">
        <div className="qdash-card-head">
          <div>
            <h2>{tab === 'stock' ? 'Danh sách tồn kho SKU' : 'Lịch sử biến động xuất nhập kho'}</h2>
            <p>
              {tab === 'stock'
                ? 'Sắp xếp ưu tiên các phiên bản tồn kho thấp nhất lên đầu; nhấp vào mã SKU để tra cứu lịch sử xuất/nhập'
                : 'Ghi nhận đầy đủ mọi lần nhập kho, đặt hàng, hủy đơn hoàn kho và kiểm kê thực tế'}
            </p>
          </div>
          {data && (
            <span className="qrep-total-chip">
              Tổng {data.totalElements} {tab === 'stock' ? 'SKU' : 'bản ghi'}
            </span>
          )}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <Loading label="Đang tải dữ liệu kho…" />
        ) : data?.content?.length ? (
          <>
            <div className="qdash-table-wrap">
              {tab === 'stock' ? (
                <table className="qdash-table">
                  <thead>
                    <tr>
                      <th>Mã SKU</th>
                      <th>Sản phẩm / Phiên bản</th>
                      <th style={{ textAlign: 'right' }}>Tồn kho</th>
                      <th style={{ textAlign: 'right' }}>Ngưỡng báo</th>
                      <th>Tình trạng</th>
                      <th style={{ textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.content.map((item) => (
                      <tr key={item.variantId}>
                        <td className="qord-nowrap">
                          <button
                            type="button"
                            className="qord-code-link"
                            title="Xem lịch sử xuất/nhập của SKU này"
                            onClick={() => openSkuHistory(item.sku)}
                          >
                            {item.sku}
                          </button>
                        </td>
                        <td>
                          <div className="qdash-stock-name">{item.productName}</div>
                          <div className="qdash-stock-var">{item.variantName}</div>
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <strong className={item.stock === 0 ? 'qdash-text-danger' : ''}>{item.stock}</strong>
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right', color: '#64748b' }}>
                          {item.threshold}
                        </td>
                        <td className="qord-nowrap">
                          <span
                            className={`admin-status status-${
                              item.state === 'LOW' ? 'hidden' : item.state === 'OUT' ? 'discontinued' : 'active'
                            }`}
                          >
                            {STOCK_NAMES[item.state] || item.state}
                          </span>
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <div className="qinv-row-btns">
                            <button
                              type="button"
                              className="qdash-mini-btn"
                              onClick={() => setModalState({ item, initialMode: 'adjust' })}
                            >
                              Điều chỉnh
                            </button>
                            <button
                              type="button"
                              className="qdash-mini-btn"
                              onClick={() => setModalState({ item, initialMode: 'threshold' })}
                            >
                              Ngưỡng báo
                            </button>
                            <button
                              type="button"
                              className="qdash-mini-btn"
                              onClick={() => openSkuHistory(item.sku)}
                              title="Xem lịch sử biến động của SKU này"
                            >
                              Lịch sử
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="qdash-table">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Mã SKU</th>
                      <th>Loại biến động</th>
                      <th style={{ textAlign: 'right' }}>Trước</th>
                      <th style={{ textAlign: 'right' }}>Thay đổi</th>
                      <th style={{ textAlign: 'right' }}>Sau</th>
                      <th>Mã đơn</th>
                      <th>Người thực hiện</th>
                      <th>Lý do</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.content.map((item) => (
                      <tr key={item.id}>
                        <td className="qord-nowrap">{formatDateTime(item.createdAt)}</td>
                        <td className="qord-nowrap">
                          <code className="qdash-sku-code">{item.sku}</code>
                        </td>
                        <td className="qord-nowrap">
                          <span className={`qinv-move-badge ${MOVEMENT_TONES[item.type] || 'tone-neutral'}`}>
                            {MOVEMENT_NAMES[item.type] || item.type}
                          </span>
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right', color: '#64748b' }}>
                          {item.qtyBefore}
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <strong style={{ color: item.qtyChange > 0 ? '#059669' : '#dc2626' }}>
                            {item.qtyChange > 0 ? `+${item.qtyChange}` : item.qtyChange}
                          </strong>
                        </td>
                        <td className="qord-nowrap" style={{ textAlign: 'right' }}>
                          <strong>{item.qtyAfter}</strong>
                        </td>
                        <td className="qord-nowrap">
                          {item.orderCode ? <code className="qdash-sku-code">{item.orderCode}</code> : '—'}
                        </td>
                        <td className="qord-nowrap">{item.actorName || '—'}</td>
                        <td>{item.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="oc-card-table-footer">
              <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
              <span className="oc-table-summary">
                Tổng cộng <b>{data.totalElements}</b> {tab === 'stock' ? 'SKU' : 'bản ghi'}
              </span>
            </div>
          </>
        ) : (
          <div className="qdash-empty-box">Không có dữ liệu kho phù hợp với bộ lọc hiện tại.</div>
        )}
      </section>

      {modalState && (
        <StockForm
          item={modalState.item}
          initialMode={modalState.initialMode}
          onClose={() => setModalState(null)}
          onSave={handleSaveModal}
          busy={action.busy}
        />
      )}
    </div>
  );
}

/** Modal hợp nhất: Điều chỉnh (+/-), Kiểm kê thực tế & Ngưỡng cảnh báo (có preview trực tiếp). */
function StockForm({ item, initialMode = 'adjust', onClose, onSave, busy }) {
  const [mode, setMode] = useState(initialMode);
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('RESTOCK');
  const [description, setDescription] = useState('');
  const [counted, setCounted] = useState(String(item.stock));
  const [threshold, setThreshold] = useState(String(item.threshold ?? 5));

  const parsedDelta = delta === '' ? null : Number(delta);
  const nextAfterAdjust = parsedDelta != null && !Number.isNaN(parsedDelta) ? item.stock + parsedDelta : null;
  const adjustInvalid = mode === 'adjust' && (parsedDelta === null || parsedDelta === 0 || nextAfterAdjust < 0);

  const parsedCounted = counted === '' ? null : Number(counted);
  const countDiff = parsedCounted != null && !Number.isNaN(parsedCounted) ? parsedCounted - item.stock : null;
  const countInvalid = mode === 'count' && (parsedCounted === null || !Number.isInteger(parsedCounted) || parsedCounted < 0);

  const parsedThreshold = threshold === '' ? null : Number(threshold);
  const thresholdInvalid = mode === 'threshold' && (parsedThreshold === null || !Number.isInteger(parsedThreshold) || parsedThreshold < 0);

  const submit = (event) => {
    event.preventDefault();
    if (mode === 'threshold') {
      if (thresholdInvalid) return;
      onSave({ threshold: parsedThreshold }, 'threshold');
    } else if (mode === 'count') {
      if (countInvalid) return;
      onSave({ countedQuantity: parsedCounted, note: description.trim() }, 'count');
    } else {
      if (adjustInvalid) return;
      onSave({ delta: parsedDelta, reason, description: description.trim() }, 'adjust');
    }
  };

  return (
    <div className="qord-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="qord-modal" style={{ maxWidth: '520px' }} onClick={(e) => e.stopPropagation()}>
        <div className="qord-modal-head">
          <h3>Cập nhật kho · {item.sku}</h3>
          <button type="button" className="qord-modal-close" aria-label="Đóng" onClick={onClose}>
            ×
          </button>
        </div>

        <form className="qord-modal-body" onSubmit={submit}>
          <div className="qinv-modal-sku">
            <strong>{item.productName}</strong>
            <span>
              {item.variantName} · Tồn hiện tại: <b>{item.stock}</b> · Ngưỡng báo: <b>{item.threshold}</b>
            </span>
          </div>

          <div className="qinv-mode-tabs">
            <button type="button" className={mode === 'adjust' ? 'active' : ''} onClick={() => setMode('adjust')}>
              Điều chỉnh (+/-)
            </button>
            <button type="button" className={mode === 'count' ? 'active' : ''} onClick={() => setMode('count')}>
              Kiểm kê thực tế
            </button>
            <button type="button" className={mode === 'threshold' ? 'active' : ''} onClick={() => setMode('threshold')}>
              Ngưỡng cảnh báo
            </button>
          </div>

          {mode === 'adjust' && (
            <>
              <Field label="Số lượng thay đổi (+ để nhập thêm, - để xuất bớt) *" htmlFor="stock-delta">
                <input
                  id="stock-delta"
                  type="number"
                  required
                  placeholder="Ví dụ: 20 hoặc -5"
                  value={delta}
                  onChange={(e) => setDelta(e.target.value)}
                  autoFocus
                />
              </Field>
              {nextAfterAdjust !== null && (
                <div className={`qinv-preview${nextAfterAdjust < 0 ? ' is-error' : ''}`}>
                  Tồn hiện tại: <b>{item.stock}</b> → Sau điều chỉnh: <b>{nextAfterAdjust}</b>
                  {nextAfterAdjust < 0 && ' (Không thể xuất vượt quá tồn kho hiện tại)'}
                </div>
              )}
              <Field label="Lý do điều chỉnh" htmlFor="stock-reason">
                <select id="stock-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                  <option value="RESTOCK">Nhập kho bổ sung</option>
                  <option value="DAMAGED">Hàng hỏng / lỗi</option>
                  <option value="OTHER">Lý do khác</option>
                </select>
              </Field>
              <Field label={reason === 'OTHER' ? 'Mô tả lý do (bắt buộc) *' : 'Ghi chú'} htmlFor="stock-note">
                <input
                  id="stock-note"
                  maxLength="400"
                  required={reason === 'OTHER'}
                  placeholder="Ghi chú nội bộ…"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
            </>
          )}

          {mode === 'count' && (
            <>
              <Field label="Số lượng đếm được thực tế trong kho *" htmlFor="stock-count">
                <input
                  id="stock-count"
                  type="number"
                  min="0"
                  required
                  value={counted}
                  onChange={(e) => setCounted(e.target.value)}
                  autoFocus
                />
              </Field>
              {countDiff !== null && (
                <div className="qinv-preview">
                  Chênh lệch kiểm kê:{' '}
                  <b style={{ color: countDiff > 0 ? '#059669' : countDiff < 0 ? '#dc2626' : '#475569' }}>
                    {countDiff > 0 ? `+${countDiff}` : countDiff === 0 ? 'Không đổi (0)' : countDiff}
                  </b>
                </div>
              )}
              <Field label="Ghi chú đợt kiểm kê (bắt buộc) *" htmlFor="stock-count-note">
                <input
                  id="stock-count-note"
                  maxLength="400"
                  required
                  placeholder="Ví dụ: Kiểm kê định kỳ cuối tháng…"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
            </>
          )}

          {mode === 'threshold' && (
            <Field
              label="Ngưỡng cảnh báo sắp hết hàng *"
              htmlFor="stock-threshold"
              hint="Hệ thống sẽ đánh dấu Sắp hết và đưa lên Bảng điều khiển khi tồn kho ≤ ngưỡng này."
            >
              <input
                id="stock-threshold"
                type="number"
                min="0"
                required
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                autoFocus
              />
            </Field>
          )}

          <div className="qord-modal-foot">
            <button type="button" className="secondary admin-btn" disabled={busy} onClick={onClose}>
              Hủy
            </button>
            <button
              type="submit"
              className="primary admin-btn"
              disabled={busy || adjustInvalid || countInvalid || thresholdInvalid}
            >
              {busy ? 'Đang lưu…' : mode === 'threshold' ? 'Lưu ngưỡng báo' : 'Lưu tồn kho'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
