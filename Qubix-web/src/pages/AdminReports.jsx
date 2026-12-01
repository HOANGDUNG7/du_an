import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { money, PAYMENT_METHOD } from '../lib/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { ErrorState, Loading, Pagination } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { STOCK_NAMES, STATUS_NAMES, today, monthStart } from './AdminShared.jsx';

const STATUS_COLORS = {
  PENDING_CONFIRMATION: '#f59e0b',
  CONFIRMED: '#3b82f6',
  PACKING: '#6366f1',
  SHIPPING: '#0ea5e9',
  COMPLETED: '#10b981',
  CANCELLED: '#ef4444',
};

const METHOD_COLORS = {
  COD: '#0284c7',
  BANK_TRANSFER: '#6366f1',
  VNPAY: '#059669',
};

function vnDateOffset(daysDelta) {
  const parts = today().split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + daysDelta));
  return d.toISOString().slice(0, 10);
}

function getDatePresets() {
  const end = today();
  const [y, m] = end.split('-').map(Number);
  const prevMonthStart = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
  const prevMonthEnd = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
  return [
    { key: '7d', label: '7 ngày', from: vnDateOffset(-6), to: end, group: 'DAY' },
    { key: 'thisMonth', label: 'Tháng này', from: monthStart(), to: end, group: 'DAY' },
    { key: 'lastMonth', label: 'Tháng trước', from: prevMonthStart, to: prevMonthEnd, group: 'DAY' },
    { key: 'thisYear', label: 'Năm nay', from: `${y}-01-01`, to: end, group: 'MONTH' },
  ];
}

function createDefaultReportFilter() {
  return {
    from: monthStart(),
    to: today(),
    categoryId: '',
    brandId: '',
    method: '',
    status: '',
    group: 'DAY',
    state: '',
  };
}

function formatPeriodLabel(label) {
  if (!label) return '';
  const parts = label.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  if (parts.length === 2) return `Tháng ${Number(parts[1])}/${parts[0]}`;
  return label;
}

function compactMoney(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

/** Biểu đồ cột SVG 100% vừa khung cho tab Báo cáo doanh thu. */
function ReportRevenueChart({ points }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!points.length) return null;

  const width = 760;
  const height = 210;
  const pad = { top: 18, right: 16, bottom: 26, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMax = Math.max(0, ...points.map((p) => p.value || 0));
  const yMax = rawMax > 0 ? Math.ceil((rawMax * 1.15) / 1000) * 1000 : 1_000_000;
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const count = points.length;
  const step = plotW / count;
  const barW = Math.max(10, Math.min(44, step * 0.45));
  const labelStride = count <= 10 ? 1 : Math.ceil(count / 7);
  const active = hoveredIdx != null ? points[hoveredIdx] : null;
  const activeX = hoveredIdx != null ? pad.left + hoveredIdx * step + step / 2 : 0;

  return (
    <div className="qdash-chart-wrap" onMouseLeave={() => setHoveredIdx(null)}>
      {active && (
        <div
          className="qdash-chart-tooltip"
          style={{ left: `${Math.min(84, Math.max(16, (activeX / width) * 100))}%` }}
        >
          <span className="qdash-chart-tooltip-date">{formatPeriodLabel(active.label)}</span>
          <strong>{money(active.value)}</strong>
          <span>{active.orders || 0} đơn hoàn tất</span>
        </div>
      )}
      <svg
        className="qdash-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Biểu đồ doanh thu theo kỳ lọc"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="qrepBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        {yTicks.map((ratio) => {
          const y = pad.top + plotH * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke={ratio === 0 ? '#cbd5e1' : '#eef2f6'}
                strokeWidth="1"
              />
              <text x={pad.left - 8} y={y + 4} textAnchor="end" className="qdash-axis-text">
                {rawMax === 0 && ratio > 0 ? '' : compactMoney(yMax * ratio)}
              </text>
            </g>
          );
        })}
        {points.map((point, idx) => {
          const val = point.value || 0;
          const cx = pad.left + idx * step + step / 2;
          const h = val > 0 ? Math.max(5, (val / yMax) * plotH) : 2;
          const y = pad.top + plotH - h;
          const isHovered = hoveredIdx === idx;
          const showLabel = idx % labelStride === 0 || idx === count - 1;
          return (
            <g
              key={point.label}
              className="qdash-bar-group"
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              tabIndex={0}
            >
              <rect
                x={pad.left + idx * step}
                y={pad.top}
                width={step}
                height={plotH}
                fill={isHovered ? 'rgba(2, 132, 199, 0.06)' : 'transparent'}
              />
              <rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={h}
                rx={val > 0 ? 5 : 1}
                fill={val === 0 ? '#e2e8f0' : isHovered ? '#0369a1' : 'url(#qrepBarGrad)'}
              />
              {showLabel && (
                <text x={cx} y={height - 6} textAnchor="middle" className="qdash-axis-text">
                  {point.label.length === 10 ? `${point.label.slice(8)}/${point.label.slice(5, 7)}` : point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Thanh phân bổ ngang (không bao giờ bị tràn cuộn ngang như bảng hẹp). */
function BreakdownCard({ title, subtitle, items, total, labelMap, colorMap }) {
  return (
    <section className="qdash-card">
      <div className="qdash-card-head">
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <span className="qrep-total-chip">Tổng {total} đơn</span>
      </div>
      {items.length ? (
        <div className="qdash-cat-list">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 1000) / 10 : 0;
            const color = colorMap?.[item.key] || '#0284c7';
            return (
              <div key={item.key} className="qdash-cat-item">
                <div className="qdash-cat-top">
                  <span className="qdash-cat-name">
                    <i className="qdash-status-dot" style={{ background: color }} />
                    {labelMap[item.key] || item.key}
                  </span>
                  <span className="qdash-cat-val">
                    <b>{item.count} đơn</b> <small>({pct}%)</small>
                  </span>
                </div>
                <div className="qdash-bar-track">
                  <div
                    className="qdash-bar-fill"
                    style={{ width: `${item.count > 0 ? Math.max(3, pct) : 0}%`, background: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="qdash-empty-box">Chưa có dữ liệu trong khoảng thời gian đã chọn.</div>
      )}
    </section>
  );
}

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState('revenue');
  const [draftFilter, setDraftFilter] = useState(createDefaultReportFilter);
  const [appliedFilter, setAppliedFilter] = useState(createDefaultReportFilter);
  const [activePreset, setActivePreset] = useState('thisMonth');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const presets = useMemo(() => getDatePresets(), []);
  const { data: categories } = useAsync(() => api.admin.categories(), []);
  const { data: brands } = useAsync(() => api.admin.brands(), []);

  const params = useMemo(
    () => ({
      from: appliedFilter.from,
      to: appliedFilter.to,
      categoryId: appliedFilter.categoryId || undefined,
      brandId: appliedFilter.brandId || undefined,
      paymentMethod: appliedFilter.method || undefined,
      status: appliedFilter.status || undefined,
      group: appliedFilter.group,
      state: appliedFilter.state || undefined,
      page: page - 1,
      size: 12,
    }),
    [appliedFilter, page]
  );

  const path = tab === 'revenue' ? 'revenue' : tab === 'orders' ? 'orders' : tab === 'products' ? 'products' : 'inventory';

  const callParams =
    tab === 'products'
      ? { ...params, categoryId: appliedFilter.categoryId || undefined, brandId: appliedFilter.brandId || undefined }
      : tab === 'inventory'
      ? {
          categoryId: appliedFilter.categoryId || undefined,
          brandId: appliedFilter.brandId || undefined,
          state: appliedFilter.state || undefined,
          page: page - 1,
          size: 12,
        }
      : params;

  const endpoints = {
    revenue: api.admin.reportRevenue,
    orders: api.admin.reportOrders,
    products: api.admin.reportProducts,
    inventory: api.admin.reportInventory,
  };

  const { data, loading, error, reload } = useAsync(() => endpoints[path](callParams), [tab, JSON.stringify(callParams)]);

  const applyFilter = (e) => {
    e?.preventDefault();
    setPage(1);
    setAppliedFilter({ ...draftFilter });
  };

  const applyPreset = (preset) => {
    const next = { ...draftFilter, from: preset.from, to: preset.to, group: preset.group };
    setActivePreset(preset.key);
    setDraftFilter(next);
    setAppliedFilter(next);
    setPage(1);
  };

  const resetFilter = () => {
    const defaults = createDefaultReportFilter();
    setActivePreset('thisMonth');
    setDraftFilter(defaults);
    setAppliedFilter(defaults);
    setPage(1);
  };

  const dateFilters = tab === 'revenue' || tab === 'orders' || tab === 'products';

  const tabsConfig = [
    ['revenue', 'Báo cáo doanh thu'],
    ['orders', 'Báo cáo đơn hàng'],
    ['products', 'Sản phẩm bán chạy'],
    ['inventory', 'Báo cáo tồn kho'],
  ];

  const handleExportExcel = async () => {
    if (!api.admin?.exportReportExcel || exporting) return;
    setExporting(true);
    try {
      const filename = await api.admin.exportReportExcel({
        type: path,
        from: dateFilters ? appliedFilter.from : undefined,
        to: dateFilters ? appliedFilter.to : undefined,
        categoryId: appliedFilter.categoryId || undefined,
        brandId: appliedFilter.brandId || undefined,
        paymentMethod: appliedFilter.method || undefined,
        status: appliedFilter.status || undefined,
        group: appliedFilter.group,
        state: appliedFilter.state || undefined,
      });
      toast(`Đã xuất tệp Excel: ${filename}`, 'success');
    } catch (err) {
      toast(err?.message || 'Không thể xuất tệp Excel. Vui lòng thử lại.', 'error');
    } finally {
      setExporting(false);
    }
  };

  // Tính KPI tổng hợp cho từng tab
  const revenueSummary = useMemo(() => {
    if (tab !== 'revenue' || !Array.isArray(data)) return null;
    const totalRev = data.reduce((s, item) => s + (item.value || 0), 0);
    const totalOrders = data.reduce((s, item) => s + (item.orders || 0), 0);
    const aov = totalOrders > 0 ? Math.round(totalRev / totalOrders) : 0;
    const peak = data.reduce((best, item) => (!best || (item.value || 0) > (best.value || 0) ? item : best), null);
    return { totalRev, totalOrders, aov, peak };
  }, [tab, data]);

  const ordersSummary = useMemo(() => {
    if (tab !== 'orders' || !data || !Array.isArray(data.byStatus)) return null;
    const total = data.total || 0;
    const completed = data.byStatus.find((s) => s.key === 'COMPLETED')?.count || 0;
    const cancelled = data.cancelled || 0;
    return {
      total,
      completed,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      cancelled,
      cancelRate: total > 0 ? Math.round((cancelled / total) * 100) : 0,
      refunded: data.refundedAmount || 0,
    };
  }, [tab, data]);

  const productsSummary = useMemo(() => {
    if (tab !== 'products' || !Array.isArray(data?.content)) return null;
    const rows = data.content;
    const totalQty = rows.reduce((s, r) => s + (r.quantity || 0), 0);
    const totalRev = rows.reduce((s, r) => s + (r.revenue || 0), 0);
    return {
      totalQty,
      totalRev,
      topItem: rows[0] || null,
      totalRows: data.totalElements ?? rows.length,
    };
  }, [tab, data]);

  const inventorySummary = useMemo(() => {
    if (tab !== 'inventory' || !Array.isArray(data?.content)) return null;
    const rows = data.content;
    const outCount = rows.filter((r) => r.state === 'OUT').length;
    const lowCount = rows.filter((r) => r.state === 'LOW').length;
    const totalStock = rows.reduce((s, r) => s + (r.stock || 0), 0);
    return {
      totalSkus: data.totalElements ?? rows.length,
      outCount,
      lowCount,
      totalStock,
    };
  }, [tab, data]);

  return (
    <div className="qdash qrep">
      {/* Header gọn gàng */}
      <div className="qdash-header">
        <div>
          <span className="qrep-eyebrow">PHÂN TÍCH CHUYÊN SÂU</span>
          <h1>Báo cáo &amp; Thống kê</h1>
          <p>Phân tích doanh thu thực nhận (đã trừ mã giảm giá), hiệu suất đơn hàng, xếp hạng SKU bán chạy và cơ cấu tồn kho.</p>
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

      {/* Thanh chuyển Tab */}
      <div className="oc-nav-tabs qrep-tabs">
        {tabsConfig.map(([key, label]) => (
          <button
            key={key}
            className={tab === key ? 'active' : ''}
            type="button"
            onClick={() => {
              setTab(key);
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Thanh Bộ Lọc Ngang 100% Width — không bóp bảng số liệu */}
      <form className="qrep-filter-bar" onSubmit={applyFilter}>
        {dateFilters && (
          <div className="qrep-presets" role="group" aria-label="Chọn nhanh khoảng thời gian">
            {presets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={`qrep-preset-btn${activePreset === preset.key ? ' active' : ''}`}
                onClick={() => applyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        <div className="qrep-filter-controls">
          {dateFilters && (
            <>
              <label className="qrep-field">
                <span>Từ ngày</span>
                <input
                  id="filter-report-from"
                  type="date"
                  value={draftFilter.from}
                  onChange={(e) => {
                    setActivePreset('');
                    setDraftFilter({ ...draftFilter, from: e.target.value });
                  }}
                />
              </label>
              <label className="qrep-field">
                <span>Đến ngày</span>
                <input
                  id="filter-report-to"
                  type="date"
                  value={draftFilter.to}
                  onChange={(e) => {
                    setActivePreset('');
                    setDraftFilter({ ...draftFilter, to: e.target.value });
                  }}
                />
              </label>
            </>
          )}

          {(tab === 'revenue' || tab === 'products' || tab === 'inventory') && (
            <label className="qrep-field">
              <span>Danh mục</span>
              <select
                id="filter-report-cat"
                value={draftFilter.categoryId}
                onChange={(e) => setDraftFilter({ ...draftFilter, categoryId: e.target.value })}
              >
                <option value="">Tất cả danh mục</option>
                {(categories || [])
                  .flatMap((category) => [category, ...(category.children || [])])
                  .map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
              </select>
            </label>
          )}

          {(tab === 'products' || tab === 'inventory') && (
            <label className="qrep-field">
              <span>Thương hiệu</span>
              <select
                id="filter-report-brand"
                value={draftFilter.brandId}
                onChange={(e) => setDraftFilter({ ...draftFilter, brandId: e.target.value })}
              >
                <option value="">Tất cả thương hiệu</option>
                {(brands || []).map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {(tab === 'revenue' || tab === 'orders') && (
            <label className="qrep-field">
              <span>Thanh toán</span>
              <select
                id="filter-report-method"
                value={draftFilter.method}
                onChange={(e) => setDraftFilter({ ...draftFilter, method: e.target.value })}
              >
                <option value="">Mọi phương thức</option>
                <option value="COD">Thanh toán khi nhận hàng (COD)</option>
                <option value="BANK_TRANSFER">Chuyển khoản ngân hàng</option>
                <option value="VNPAY">Thanh toán trực tuyến VNPay</option>
              </select>
            </label>
          )}

          {tab === 'revenue' && (
            <label className="qrep-field">
              <span>Nhóm theo</span>
              <select
                id="filter-report-group"
                value={draftFilter.group}
                onChange={(e) => setDraftFilter({ ...draftFilter, group: e.target.value })}
              >
                <option value="DAY">Theo Ngày</option>
                <option value="MONTH">Theo Tháng</option>
              </select>
            </label>
          )}

          {tab === 'orders' && (
            <label className="qrep-field">
              <span>Trạng thái đơn</span>
              <select
                id="filter-report-status"
                value={draftFilter.status}
                onChange={(e) => setDraftFilter({ ...draftFilter, status: e.target.value })}
              >
                <option value="">Mọi trạng thái</option>
                {Object.entries(STATUS_NAMES).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}

          {tab === 'inventory' && (
            <label className="qrep-field">
              <span>Tình trạng kho</span>
              <select
                id="filter-report-state"
                value={draftFilter.state}
                onChange={(e) => setDraftFilter({ ...draftFilter, state: e.target.value })}
              >
                <option value="">Mọi tình trạng</option>
                <option value="OUT">Hết hàng</option>
                <option value="LOW">Sắp hết hàng</option>
                <option value="OK">Còn hàng (Ổn định)</option>
              </select>
            </label>
          )}

          <div className="qrep-filter-btns">
            <button type="submit" className="primary admin-btn">
              Lọc dữ liệu
            </button>
            <button type="button" className="secondary admin-btn" onClick={resetFilter} title="Đặt lại bộ lọc">
              Đặt lại
            </button>
          </div>
        </div>
      </form>

      {/* Nội dung báo cáo 100% width */}
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <Loading label="Đang tính toán số liệu báo cáo…" />
      ) : (
        data && (
          <>
            {/* TAB 1: DOANH THU */}
            {tab === 'revenue' && revenueSummary && (
              <>
                <div className="qdash-kpi-grid">
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Tổng doanh thu thực nhận</span>
                      <span className="qdash-kpi-icon tone-blue"><Icon name="dollar" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{money(revenueSummary.totalRev)}</strong>
                    <span className="qdash-kpi-sub">Đã trừ mã giảm giá, không gồm phí ship</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Đơn hàng hoàn tất</span>
                      <span className="qdash-kpi-icon tone-emerald"><Icon name="orders" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{revenueSummary.totalOrders} đơn</strong>
                    <span className="qdash-kpi-sub">Phát sinh trên {data.length} mốc thời gian</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Giá trị đơn trung bình</span>
                      <span className="qdash-kpi-icon tone-indigo"><Icon name="trendUp" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{money(revenueSummary.aov)}</strong>
                    <span className="qdash-kpi-sub">Doanh thu bình quân mỗi đơn hoàn tất</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Mốc cao nhất kỳ</span>
                      <span className="qdash-kpi-icon tone-amber"><Icon name="chart" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">
                      {revenueSummary.peak ? money(revenueSummary.peak.value) : '0 ₫'}
                    </strong>
                    <span className="qdash-kpi-sub">
                      {revenueSummary.peak ? `Ngày ${formatPeriodLabel(revenueSummary.peak.label)}` : 'Chưa có dữ liệu'}
                    </span>
                  </div>
                </div>

                {data.length > 0 && (
                  <section className="qdash-card">
                    <div className="qdash-card-head">
                      <div>
                        <h2>Biểu đồ doanh thu theo kỳ lọc</h2>
                        <p>
                          Từ <b>{formatPeriodLabel(appliedFilter.from)}</b> đến <b>{formatPeriodLabel(appliedFilter.to)}</b>
                        </p>
                      </div>
                    </div>
                    <ReportRevenueChart points={data} />
                  </section>
                )}

                <section className="qdash-card">
                  <div className="qdash-card-head">
                    <div>
                      <h2>Chi tiết doanh thu theo mốc thời gian</h2>
                      <p>Tỷ trọng đóng góp của từng mốc trên tổng doanh thu kỳ</p>
                    </div>
                  </div>
                  {data.length ? (
                    <div className="qdash-table-wrap">
                      <table className="qdash-table">
                        <thead>
                          <tr>
                            <th>Mốc thời gian</th>
                            <th style={{ textAlign: 'right' }}>Số đơn hoàn tất</th>
                            <th style={{ textAlign: 'right' }}>Doanh thu thực nhận</th>
                            <th style={{ width: '220px' }}>Tỷ trọng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.map((item) => {
                            const pct =
                              revenueSummary.totalRev > 0
                                ? Math.round((item.value / revenueSummary.totalRev) * 1000) / 10
                                : 0;
                            return (
                              <tr key={item.label}>
                                <td><b>{formatPeriodLabel(item.label)}</b></td>
                                <td style={{ textAlign: 'right' }}>{item.orders}</td>
                                <td style={{ textAlign: 'right' }}>
                                  <strong style={{ color: '#0284c7' }}>{money(item.value)}</strong>
                                </td>
                                <td>
                                  <div className="qrep-share-cell">
                                    <div className="qdash-bar-track" style={{ flex: 1 }}>
                                      <div className="qdash-bar-fill" style={{ width: `${Math.max(3, pct)}%`, background: '#0284c7' }} />
                                    </div>
                                    <span>{pct}%</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="qdash-empty-box">Chưa có doanh thu hoàn thành trong khoảng thời gian đã chọn.</div>
                  )}
                </section>
              </>
            )}

            {/* TAB 2: ĐƠN HÀNG */}
            {tab === 'orders' && ordersSummary && (
              <>
                <div className="qdash-kpi-grid">
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Tổng số đơn phát sinh</span>
                      <span className="qdash-kpi-icon tone-blue"><Icon name="orders" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{ordersSummary.total} đơn</strong>
                    <span className="qdash-kpi-sub">Tính theo ngày tạo đơn trong kỳ lọc</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Đơn hoàn thành</span>
                      <span className="qdash-kpi-icon tone-emerald"><Icon name="trendUp" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{ordersSummary.completed} đơn</strong>
                    <span className="qdash-kpi-sub">Tỷ lệ hoàn thành: {ordersSummary.completionRate}%</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Đơn đã hủy</span>
                      <span className="qdash-kpi-icon tone-amber"><Icon name="close" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value" style={{ color: ordersSummary.cancelled > 0 ? '#dc2626' : undefined }}>
                      {ordersSummary.cancelled} đơn
                    </strong>
                    <span className="qdash-kpi-sub">Tỷ lệ hủy đơn: {ordersSummary.cancelRate}%</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Tổng tiền đã hoàn</span>
                      <span className="qdash-kpi-icon tone-indigo"><Icon name="refresh" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{money(ordersSummary.refunded)}</strong>
                    <span className="qdash-kpi-sub">Các khoản hoàn tiền đã xử lý hoàn tất</span>
                  </div>
                </div>

                <div className="qrep-two-col">
                  <BreakdownCard
                    title="Phân bổ theo trạng thái đơn"
                    subtitle="Số lượng và tỷ lệ đơn theo từng bước xử lý"
                    items={data.byStatus}
                    total={ordersSummary.total}
                    labelMap={STATUS_NAMES}
                    colorMap={STATUS_COLORS}
                  />
                  <BreakdownCard
                    title="Phân bổ theo phương thức thanh toán"
                    subtitle="Cơ cấu COD, Chuyển khoản ngân hàng và VNPay"
                    items={data.byMethod}
                    total={ordersSummary.total}
                    labelMap={PAYMENT_METHOD}
                    colorMap={METHOD_COLORS}
                  />
                </div>
              </>
            )}

            {/* TAB 3: SẢN PHẨM BÁN CHẠY */}
            {tab === 'products' && productsSummary && (
              <>
                <div className="qdash-kpi-grid qrep-kpi-3">
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Số SKU phát sinh bán</span>
                      <span className="qdash-kpi-icon tone-blue"><Icon name="products" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{productsSummary.totalRows} SKU</strong>
                    <span className="qdash-kpi-sub">Đã bán ra {productsSummary.totalQty} sản phẩm (trang hiện tại)</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Doanh thu nhóm hiển thị</span>
                      <span className="qdash-kpi-icon tone-emerald"><Icon name="dollar" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{money(productsSummary.totalRev)}</strong>
                    <span className="qdash-kpi-sub">Tổng giá trị bán ra từ các SKU hoàn tất</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">SKU dẫn đầu</span>
                      <span className="qdash-kpi-icon tone-amber"><Icon name="award" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value qrep-ellipsis-val" title={productsSummary.topItem?.productName}>
                      {productsSummary.topItem ? productsSummary.topItem.productName : 'Chưa có'}
                    </strong>
                    <span className="qdash-kpi-sub">
                      {productsSummary.topItem
                        ? `${productsSummary.topItem.quantity} đã bán · ${money(productsSummary.topItem.revenue)}`
                        : 'Chưa có giao dịch hoàn tất'}
                    </span>
                  </div>
                </div>

                <section className="qdash-card">
                  <div className="qdash-card-head">
                    <div>
                      <h2>Xếp hạng sản phẩm bán chạy</h2>
                      <p>Sắp xếp theo số lượng bán ra giảm dần</p>
                    </div>
                    <span className="qrep-total-chip">Tổng {productsSummary.totalRows} dòng</span>
                  </div>
                  {data.content.length ? (
                    <div className="qdash-table-wrap">
                      <table className="qdash-table">
                        <thead>
                          <tr>
                            <th style={{ width: '64px' }}>Hạng</th>
                            <th style={{ width: '140px' }}>Mã SKU</th>
                            <th>Sản phẩm / Phiên bản</th>
                            <th style={{ textAlign: 'right', width: '100px' }}>Đã bán</th>
                            <th style={{ textAlign: 'right', width: '150px' }}>Doanh thu</th>
                            <th style={{ width: '170px' }}>Tỷ trọng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.content.map((item) => {
                            const pct =
                              productsSummary.totalRev > 0
                                ? Math.round((item.revenue / productsSummary.totalRev) * 1000) / 10
                                : 0;
                            return (
                              <tr key={item.sku}>
                                <td>
                                  <span className={`qdash-rank rank-${item.rank}`}>#{item.rank}</span>
                                </td>
                                <td><code className="qdash-sku-code">{item.sku}</code></td>
                                <td>
                                  <div className="qdash-stock-name">{item.productName}</div>
                                  <div className="qdash-stock-var">{item.variantName}</div>
                                </td>
                                <td style={{ textAlign: 'right' }}><b>{item.quantity}</b></td>
                                <td style={{ textAlign: 'right' }}>
                                  <strong style={{ color: '#0284c7' }}>{money(item.revenue)}</strong>
                                </td>
                                <td>
                                  <div className="qrep-share-cell">
                                    <div className="qdash-bar-track" style={{ flex: 1 }}>
                                      <div className="qdash-bar-fill" style={{ width: `${Math.max(3, pct)}%`, background: '#10b981' }} />
                                    </div>
                                    <span>{pct}%</span>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="qdash-empty-box">Chưa có dữ liệu sản phẩm bán chạy trong kỳ này.</div>
                  )}
                  <div className="oc-card-table-footer">
                    <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
                    <span className="oc-table-summary">
                      Tổng cộng <b>{productsSummary.totalRows}</b> dòng
                    </span>
                  </div>
                </section>
              </>
            )}

            {/* TAB 4: TỒN KHO */}
            {tab === 'inventory' && inventorySummary && (
              <>
                <div className="qdash-kpi-grid">
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Tổng SKU theo bộ lọc</span>
                      <span className="qdash-kpi-icon tone-blue"><Icon name="inventory" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{inventorySummary.totalSkus} SKU</strong>
                    <span className="qdash-kpi-sub">Tất cả phiên bản khớp điều kiện lọc</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Hết hàng (trang này)</span>
                      <span className="qdash-kpi-icon tone-amber"><Icon name="box" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value" style={{ color: inventorySummary.outCount > 0 ? '#dc2626' : undefined }}>
                      {inventorySummary.outCount}
                    </strong>
                    <span className="qdash-kpi-sub">Phiên bản có tồn kho bằng 0</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Sắp hết (trang này)</span>
                      <span className="qdash-kpi-icon tone-indigo"><Icon name="bulb" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value" style={{ color: inventorySummary.lowCount > 0 ? '#d97706' : undefined }}>
                      {inventorySummary.lowCount}
                    </strong>
                    <span className="qdash-kpi-sub">Tồn kho nhỏ hơn hoặc bằng ngưỡng báo</span>
                  </div>
                  <div className="qdash-kpi-card">
                    <div className="qdash-kpi-top">
                      <span className="qdash-kpi-label">Tổng lượng hàng tồn</span>
                      <span className="qdash-kpi-icon tone-emerald"><Icon name="products" size={18} /></span>
                    </div>
                    <strong className="qdash-kpi-value">{inventorySummary.totalStock}</strong>
                    <span className="qdash-kpi-sub">Tổng số lượng sản phẩm trên trang hiện tại</span>
                  </div>
                </div>

                <section className="qdash-card">
                  <div className="qdash-card-head">
                    <div>
                      <h2>Báo cáo tồn kho SKU</h2>
                      <p>Sắp xếp ưu tiên các SKU tồn kho thấp nhất lên đầu</p>
                    </div>
                    <span className="qrep-total-chip">Tổng {inventorySummary.totalSkus} SKU</span>
                  </div>
                  {data.content.length ? (
                    <div className="qdash-table-wrap">
                      <table className="qdash-table">
                        <thead>
                          <tr>
                            <th style={{ width: '150px' }}>Mã SKU</th>
                            <th>Sản phẩm</th>
                            <th style={{ width: '180px' }}>Phiên bản</th>
                            <th style={{ textAlign: 'right', width: '90px' }}>Tồn kho</th>
                            <th style={{ textAlign: 'right', width: '100px' }}>Ngưỡng báo</th>
                            <th style={{ width: '120px' }}>Tình trạng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.content.map((item) => (
                            <tr key={item.variantId}>
                              <td><code className="qdash-sku-code">{item.sku}</code></td>
                              <td><b>{item.productName}</b></td>
                              <td>{item.variantName}</td>
                              <td style={{ textAlign: 'right' }}>
                                <strong className={item.stock === 0 ? 'qdash-text-danger' : ''}>{item.stock}</strong>
                              </td>
                              <td style={{ textAlign: 'right' }}>{item.threshold}</td>
                              <td>
                                <span
                                  className={`admin-status status-${
                                    item.state === 'LOW' ? 'hidden' : item.state === 'OUT' ? 'discontinued' : 'active'
                                  }`}
                                >
                                  {STOCK_NAMES[item.state] || item.state}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="qdash-empty-box">Không có SKU nào khớp điều kiện lọc tồn kho.</div>
                  )}
                  <div className="oc-card-table-footer">
                    <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
                    <span className="oc-table-summary">
                      Tổng cộng <b>{inventorySummary.totalSkus}</b> SKU
                    </span>
                  </div>
                </section>
              </>
            )}
          </>
        )
      )}
    </div>
  );
}
