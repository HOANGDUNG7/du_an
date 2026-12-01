import { useMemo, useState } from 'react';
import { api } from '../api/index.js';
import { useAsync } from '../lib/useAsync.js';
import { formatDateTime, money, PAYMENT_METHOD } from '../lib/format.js';
import { ErrorState, Loading } from '../components/ui/common.jsx';
import Icon from '../components/ui/Icon.jsx';
import { STOCK_NAMES, STATUS_NAMES } from './AdminShared.jsx';

const RANGE_LABELS = {
  '7d': '7 ngày qua',
  '30d': '30 ngày qua',
  '12m': '12 tháng qua',
};

const STATUS_COLORS = {
  PENDING_CONFIRMATION: '#f59e0b',
  CONFIRMED: '#3b82f6',
  PACKING: '#6366f1',
  SHIPPING: '#0ea5e9',
  COMPLETED: '#10b981',
  CANCELLED: '#ef4444',
};

const CATEGORY_COLORS = ['#1e91cf', '#10b981', '#6366f1', '#f59e0b', '#ec4899', '#64748b'];

function compactMoney(value) {
  const n = Number(value) || 0;
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

function formatAxisLabel(label, range) {
  if (!label) return '';
  if (range === '12m') {
    const parts = label.split('-');
    return parts.length === 2 ? `T${Number(parts[1])}/${parts[0].slice(-2)}` : label;
  }
  const parts = label.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : label.slice(-5);
}

/** Biểu đồ cột SVG 100% vừa khung — không cuộn ngang, có trục Y và hover tooltip. */
function RevenueChart({ points, range }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!points.length) {
    return (
      <div className="qdash-empty-box">
        Chưa có dữ liệu giao dịch trong khoảng thời gian này.
      </div>
    );
  }

  const width = 640;
  const height = 228;
  const pad = { top: 18, right: 14, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMax = Math.max(0, ...points.map((p) => p.value || 0));
  const yMax = rawMax > 0 ? Math.ceil((rawMax * 1.15) / 1000) * 1000 : 1_000_000;
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const count = points.length;
  const step = plotW / count;
  const barW = Math.max(6, Math.min(28, step * 0.58));
  const labelStride = count <= 12 ? 1 : Math.ceil(count / 6);

  const activePoint = hoveredIdx != null ? points[hoveredIdx] : null;
  const activeX = hoveredIdx != null ? pad.left + hoveredIdx * step + step / 2 : 0;

  return (
    <div className="qdash-chart-wrap" onMouseLeave={() => setHoveredIdx(null)}>
      {activePoint && (
        <div
          className="qdash-chart-tooltip"
          style={{
            left: `${Math.min(82, Math.max(18, (activeX / width) * 100))}%`,
          }}
        >
          <span className="qdash-chart-tooltip-date">{formatAxisLabel(activePoint.label, range)}</span>
          <strong>{money(activePoint.value)}</strong>
          <span>{activePoint.orders || 0} đơn hoàn thành</span>
        </div>
      )}

      <svg
        className="qdash-chart-svg"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Biểu đồ doanh thu"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="qdashBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e91cf" />
            <stop offset="100%" stopColor="#60a5fa" />
          </linearGradient>
          <linearGradient id="qdashBarHover" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0b6fa4" />
            <stop offset="100%" stopColor="#1e91cf" />
          </linearGradient>
        </defs>

        {/* Lưới ngang & trục Y */}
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

        {/* Các cột doanh thu */}
        {points.map((point, idx) => {
          const val = point.value || 0;
          const cx = pad.left + idx * step + step / 2;
          const x = cx - barW / 2;
          const h = val > 0 ? Math.max(4, (val / yMax) * plotH) : 2;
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
              {/* Vùng bắt hover rộng cho từng mốc */}
              <rect
                x={pad.left + idx * step}
                y={pad.top}
                width={step}
                height={plotH}
                fill={isHovered ? 'rgba(30, 145, 207, 0.06)' : 'transparent'}
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={val > 0 ? 4 : 1}
                fill={
                  val === 0
                    ? isHovered
                      ? '#94a3b8'
                      : '#e2e8f0'
                    : isHovered
                    ? 'url(#qdashBarHover)'
                    : 'url(#qdashBarGrad)'
                }
              />
              {showLabel && (
                <text x={cx} y={height - 8} textAnchor="middle" className="qdash-axis-text">
                  {formatAxisLabel(point.label, range)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Biểu đồ Donut SVG gọn cho tỷ lệ trạng thái đơn hàng. */
function StatusDonut({ items, total }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="qdash-donut-wrap">
      <svg viewBox="0 0 120 120" className="qdash-donut-svg" aria-hidden="true">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="#eef2f6" strokeWidth="14" />
        {total > 0 &&
          items
            .filter((item) => item.count > 0)
            .map((item) => {
              const frac = item.count / total;
              const dash = frac * circumference;
              const seg = (
                <circle
                  key={item.key}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={STATUS_COLORS[item.key] || '#94a3b8'}
                  strokeWidth="14"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 60 60)"
                />
              );
              offset += dash;
              return seg;
            })}
        <text x="60" y="57" textAnchor="middle" className="qdash-donut-num">
          {total}
        </text>
        <text x="60" y="72" textAnchor="middle" className="qdash-donut-sub">
          đơn hàng
        </text>
      </svg>
    </div>
  );
}

export default function Overview({ onNavigate }) {
  const [range, setRange] = useState('30d');
  const { data, loading, error, reload } = useAsync(() => api.admin.dashboard(range), [range]);
  const pendingQueue = useAsync(
    () =>
      api.admin.orders
        ? api.admin.orders({ status: 'PENDING_CONFIRMATION', page: 0, size: 5 }).catch(() => null)
        : Promise.resolve(null),
    []
  );

  const metrics = useMemo(() => {
    const revenue = data?.revenue || [];
    const statusRatio = data?.statusRatio || [];
    const categoryRevenue = data?.categoryRevenue || [];
    const totalPeriodRevenue = revenue.reduce((sum, p) => sum + (p.value || 0), 0);
    const completedOrders = revenue.reduce((sum, p) => sum + (p.orders || 0), 0);
    const statusTotal = statusRatio.reduce((sum, item) => sum + (item.count || 0), 0);
    const cancelledCount = statusRatio.find((item) => item.key === 'CANCELLED')?.count || 0;
    const avgOrderValue = completedOrders > 0 ? Math.round(totalPeriodRevenue / completedOrders) : 0;
    const completionRate = statusTotal > 0 ? Math.round((completedOrders / statusTotal) * 100) : 0;
    const cancelRate = statusTotal > 0 ? Math.round((cancelledCount / statusTotal) * 100) : 0;
    const totalCategoryRev = categoryRevenue.reduce((sum, item) => sum + (item.revenue || 0), 0);
    return {
      revenue,
      statusRatio,
      categoryRevenue,
      totalPeriodRevenue,
      completedOrders,
      statusTotal,
      avgOrderValue,
      completionRate,
      cancelRate,
      totalCategoryRev,
    };
  }, [data]);

  if (loading && !data) return <Loading label="Đang tải dữ liệu tổng quan…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const cards = data?.cards || {};
  const stockAlertTotal = (cards.outOfStockVariants ?? 0) + (cards.lowStockVariants ?? 0);
  const recentPending = pendingQueue.data?.content || [];

  const kpiCards = [
    {
      label: `Doanh thu (${RANGE_LABELS[range]})`,
      value: money(metrics.totalPeriodRevenue),
      sub: `Hôm nay: ${money(cards.revenueToday)} · Tháng này: ${money(cards.revenueMonth)}`,
      icon: 'dollar',
      tone: 'blue',
    },
    {
      label: `Đơn hàng (${RANGE_LABELS[range]})`,
      value: `${metrics.statusTotal} đơn`,
      sub: `Hôm nay: ${cards.newOrdersToday ?? 0} đơn mới · Hoàn thành: ${metrics.completionRate}%`,
      icon: 'orders',
      tone: 'emerald',
      onClick: () => onNavigate('orders'),
    },
    {
      label: 'Giá trị đơn trung bình',
      value: money(metrics.avgOrderValue),
      sub: `${metrics.completedOrders} đơn hoàn thành · Tỷ lệ hủy: ${metrics.cancelRate}%`,
      icon: 'trendUp',
      tone: 'indigo',
    },
    {
      label: 'Khách hàng mới tháng này',
      value: `${cards.newCustomersMonth ?? 0}`,
      sub: 'Tài khoản đăng ký mới trong tháng',
      icon: 'users',
      tone: 'amber',
      onClick: () => onNavigate('accounts'),
    },
  ];

  const actionItems = [
    {
      label: 'Chờ xác nhận',
      count: cards.pendingOrders ?? 0,
      tone: (cards.pendingOrders ?? 0) > 0 ? 'warning' : 'neutral',
      destination: 'orders',
    },
    {
      label: 'Đang xử lý',
      count: cards.processingOrders ?? 0,
      tone: (cards.processingOrders ?? 0) > 0 ? 'info' : 'neutral',
      destination: 'orders',
    },
    {
      label: 'Chờ thanh toán (CK/VNPay)',
      count: cards.bankAwaiting ?? 0,
      tone: (cards.bankAwaiting ?? 0) > 0 ? 'warning' : 'neutral',
      destination: 'orders',
    },
    {
      label: 'Quá hạn thanh toán',
      count: cards.bankOverdue ?? 0,
      tone: (cards.bankOverdue ?? 0) > 0 ? 'danger' : 'neutral',
      destination: 'orders',
    },
    {
      label: 'Hoàn tiền chờ xử lý',
      count: cards.refundPending ?? 0,
      tone: (cards.refundPending ?? 0) > 0 ? 'danger' : 'neutral',
      destination: 'orders',
    },
    {
      label: (cards.outOfStockVariants ?? 0) > 0 ? 'Tồn kho (có mã hết)' : 'Cảnh báo tồn kho',
      count: stockAlertTotal,
      tone:
        (cards.outOfStockVariants ?? 0) > 0
          ? 'danger'
          : (cards.lowStockVariants ?? 0) > 0
          ? 'warning'
          : 'success',
      destination: 'inventory',
    },
  ];

  return (
    <div className="qdash">
      {/* Header gọn gàng */}
      <div className="qdash-header">
        <div>
          <h1>Bảng điều khiển</h1>
          <p>Theo dõi doanh thu, đơn hàng cần xử lý ngay và sức khỏe tồn kho Qubix theo thời gian thực.</p>
        </div>
        <div className="qdash-header-actions">
          <div className="admin-range-pills" role="group" aria-label="Chọn nhanh kỳ báo cáo">
            {[
              ['7d', '7 ngày'],
              ['30d', '30 ngày'],
              ['12m', '12 tháng'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={range === val ? 'active' : ''}
                onClick={() => setRange(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="secondary admin-btn" onClick={() => onNavigate('reports')}>
            <Icon name="chart" size={14} /> Phân tích chuyên sâu
          </button>
        </div>
      </div>

      {/* TẦNG 1: 4 Thẻ KPI cốt lõi chuẩn SaaS */}
      <section className="qdash-kpi-grid" aria-label="Chỉ số kinh doanh cốt lõi">
        {kpiCards.map((card) => {
          const Tag = card.onClick ? 'button' : 'div';
          return (
            <Tag
              key={card.label}
              type={card.onClick ? 'button' : undefined}
              className={`qdash-kpi-card tone-${card.tone}${card.onClick ? ' is-clickable' : ''}`}
              onClick={card.onClick}
            >
              <div className="qdash-kpi-top">
                <span className="qdash-kpi-label">{card.label}</span>
                <span className={`qdash-kpi-icon tone-${card.tone}`}>
                  <Icon name={card.icon} size={18} />
                </span>
              </div>
              <strong className="qdash-kpi-value">{card.value}</strong>
              <span className="qdash-kpi-sub">{card.sub}</span>
            </Tag>
          );
        })}
      </section>

      {/* TẦNG 2: Thanh việc cần xử lý ngay (Action Strip) */}
      <section className="qdash-action-strip" aria-label="Việc cần xử lý ngay">
        <span className="qdash-strip-title">Cần chú ý</span>
        <div className="qdash-strip-pills">
          {actionItems.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`qdash-pill tone-${item.tone}`}
              onClick={() => onNavigate(item.destination)}
            >
              <span className="qdash-pill-dot" />
              <strong className="qdash-pill-count">{item.count}</strong>
              <span className="qdash-pill-label">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* TẦNG 3: Phân tích trực quan (Biểu đồ doanh thu 8 : Trạng thái đơn 4) */}
      <div className="qdash-analytics-grid">
        <section className="qdash-card">
          <div className="qdash-card-head">
            <div>
              <h2>Biểu đồ doanh thu thực nhận</h2>
              <p>
                {RANGE_LABELS[range]} · Tổng <b>{money(metrics.totalPeriodRevenue)}</b> từ{' '}
                <b>{metrics.completedOrders}</b> đơn hoàn thành (đã trừ mã giảm giá)
              </p>
            </div>
          </div>
          <RevenueChart points={metrics.revenue} range={range} />
        </section>

        <section className="qdash-card">
          <div className="qdash-card-head">
            <div>
              <h2>Trạng thái đơn hàng</h2>
              <p>Phân bổ trong {RANGE_LABELS[range].toLowerCase()}</p>
            </div>
          </div>
          <StatusDonut items={metrics.statusRatio} total={metrics.statusTotal} />
          <div className="qdash-status-list">
            {metrics.statusRatio.map((item) => {
              const pct = metrics.statusTotal ? Math.round((item.count / metrics.statusTotal) * 100) : 0;
              return (
                <div key={item.key} className="qdash-status-item">
                  <span className="qdash-status-name">
                    <i
                      className="qdash-status-dot"
                      style={{ background: STATUS_COLORS[item.key] || '#94a3b8' }}
                    />
                    {STATUS_NAMES[item.key] || item.key}
                  </span>
                  <span className="qdash-status-val">
                    <b>{item.count}</b> <small>({pct}%)</small>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* TẦNG 4A: Đơn chờ xác nhận gần nhất + Top sản phẩm bán chạy */}
      <div className="qdash-ops-grid">
        <section className="qdash-card">
          <div className="qdash-card-head">
            <div>
              <h2>Đơn hàng chờ xác nhận</h2>
              <p>5 đơn mới nhất đang chờ Admin duyệt</p>
            </div>
            <button type="button" className="qdash-link-btn" onClick={() => onNavigate('orders')}>
              Xem tất cả →
            </button>
          </div>

          {recentPending.length ? (
            <div className="qdash-queue-list">
              {recentPending.map((order) => (
                <div key={order.id} className="qdash-queue-row">
                  <div className="qdash-queue-main">
                    <div className="qdash-queue-top">
                      <code className="qdash-order-code">{order.code}</code>
                      <span className="qdash-pay-tag">
                        {PAYMENT_METHOD[order.paymentMethod] || order.paymentMethod}
                      </span>
                    </div>
                    <div className="qdash-queue-sub">
                      {order.recipientName || order.customerName} · {formatDateTime(order.createdAt)}
                    </div>
                  </div>
                  <div className="qdash-queue-right">
                    <strong>{money(order.totalAmount)}</strong>
                    <button
                      type="button"
                      className="qdash-mini-btn"
                      onClick={() => onNavigate('orders')}
                    >
                      Xử lý
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="qdash-empty-box is-good">
              Không có đơn hàng nào đang chờ xác nhận.
            </div>
          )}
        </section>

        <section className="qdash-card">
          <div className="qdash-card-head">
            <div>
              <h2>Top sản phẩm bán chạy</h2>
              <p>Xếp hạng theo số lượng bán trong {RANGE_LABELS[range].toLowerCase()}</p>
            </div>
          </div>

          {(data?.topProducts || []).length ? (
            <div className="qdash-top-list">
              {data.topProducts.map((item, idx) => (
                <div className="qdash-top-row" key={item.productId}>
                  <span className={`qdash-rank rank-${idx + 1}`}>{idx + 1}</span>
                  <div className="qdash-top-info">
                    <strong title={item.name}>{item.name}</strong>
                    {item.revenue > 0 && <span>Doanh thu: {money(item.revenue)}</span>}
                  </div>
                  <span className="qdash-sold-badge">{item.quantity} đã bán</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="qdash-empty-box">Chưa có số liệu sản phẩm bán chạy.</div>
          )}
        </section>
      </div>

      {/* TẦNG 4B: Doanh thu theo danh mục + Cảnh báo tồn kho cần chú ý */}
      <div className="qdash-bottom-grid">
        <section className="qdash-card">
          <div className="qdash-card-head">
            <div>
              <h2>Doanh thu theo danh mục</h2>
              <p>Tỷ trọng đóng góp theo danh mục gốc</p>
            </div>
          </div>

          {metrics.categoryRevenue.length ? (
            <div className="qdash-cat-list">
              {metrics.categoryRevenue.map((item, idx) => {
                const pct = metrics.totalCategoryRev
                  ? Math.round(((item.revenue || 0) / metrics.totalCategoryRev) * 1000) / 10
                  : 0;
                const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                return (
                  <div key={item.categoryId} className="qdash-cat-item">
                    <div className="qdash-cat-top">
                      <span className="qdash-cat-name">
                        <i className="qdash-status-dot" style={{ background: color }} />
                        {item.name}
                      </span>
                      <span className="qdash-cat-val">
                        <b>{money(item.revenue)}</b> <small>({pct}%)</small>
                      </span>
                    </div>
                    <div className="qdash-bar-track">
                      <div
                        className="qdash-bar-fill"
                        style={{ width: `${Math.max(3, pct)}%`, background: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="qdash-empty-box">Chưa có phát sinh doanh thu danh mục.</div>
          )}
        </section>

        <section className="qdash-card">
          <div className="qdash-card-head">
            <div>
              <h2>Cảnh báo tồn kho cần chú ý</h2>
              <p>Các phiên bản đã hết hàng hoặc chạm ngưỡng cảnh báo</p>
            </div>
            <button type="button" className="secondary admin-btn" onClick={() => onNavigate('inventory')}>
              <Icon name="inventory" size={14} /> Mở quản lý kho
            </button>
          </div>

          {(data?.stockAlerts || []).length ? (
            <div className="qdash-table-wrap">
              <table className="qdash-table">
                <thead>
                  <tr>
                    <th>Mã SKU</th>
                    <th>Sản phẩm / Phiên bản</th>
                    <th style={{ textAlign: 'right' }}>Tồn</th>
                    <th>Tình trạng</th>
                    <th style={{ textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {data.stockAlerts.map((item) => (
                    <tr key={item.variantId}>
                      <td>
                        <code className="qdash-sku-code">{item.sku}</code>
                      </td>
                      <td>
                        <div className="qdash-stock-name">{item.productName}</div>
                        <div className="qdash-stock-var">{item.variantName}</div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <strong className={item.stock === 0 ? 'qdash-text-danger' : ''}>{item.stock}</strong>
                      </td>
                      <td>
                        <span className={`admin-status status-${item.state === 'OUT' ? 'discontinued' : 'hidden'}`}>
                          {STOCK_NAMES[item.state] || item.state}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="qdash-mini-btn"
                          onClick={() => onNavigate('inventory')}
                        >
                          Nhập kho
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="qdash-empty-box is-good">
              Tuyệt vời! Hiện không có sản phẩm nào chạm ngưỡng cảnh báo tồn kho.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
