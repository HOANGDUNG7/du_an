import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS, formatDateTime, money } from './format.js';
import { formatFullAddress } from '../data/vnLocations.js';

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Dựng mẫu hóa đơn A4 sạch, sắc nét hoàn toàn từ dữ liệu snapshot của đơn hàng
 * (không phụ thuộc thông tin sản phẩm hay sổ địa chỉ hiện tại).
 */
export function buildInvoiceHtml(order, storeConfig = {}) {
  const storeName = storeConfig?.storeName || 'Qubix';
  const hotline = storeConfig?.hotline || '1900 636 888';
  const storeEmail = storeConfig?.email || 'cskh@qubix.vn';
  const storeAddress = storeConfig?.address || '';
  const addr = order?.shippingAddress || {};
  const fullAddr = formatFullAddress(addr);
  const statusLabel = ORDER_STATUS[order?.status]?.label || order?.status || '';
  const payStatusLabel = PAYMENT_STATUS[order?.paymentStatus]?.label || order?.paymentStatus || '';
  const payMethodLabel = PAYMENT_METHOD[order?.paymentMethod] || order?.paymentMethod || '';

  const rowsHtml = (order?.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center">${idx + 1}</td>
        <td>
          <strong>${esc(it.productName)}</strong>
          <div style="font-size:12px;color:#475569">${esc(it.variantName)}${it.sku ? ` · SKU: ${esc(it.sku)}` : ''}</div>
        </td>
        <td style="text-align:right">${esc(money(it.unitPrice))}</td>
        <td style="text-align:center">${esc(it.quantity)}</td>
        <td style="text-align:right"><strong>${esc(money(it.lineTotal))}</strong></td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>Hóa đơn ${esc(order?.code)} - ${esc(storeName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 28px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #fff; }
    .inv { max-width: 780px; margin: 0 auto; }
    .inv-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
    .inv-brand { font-size: 24px; font-weight: 800; letter-spacing: 0.04em; color: #0f172a; }
    .inv-sub { font-size: 12px; color: #475569; margin-top: 4px; line-height: 1.5; }
    .inv-title { text-align: right; }
    .inv-title h1 { margin: 0; font-size: 20px; color: #d70018; }
    .inv-title p { margin: 4px 0 0; font-size: 13px; color: #334155; }
    .inv-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; font-size: 13px; }
    .inv-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; line-height: 1.6; }
    .inv-box h3 { margin: 0 0 6px; font-size: 12px; text-transform: uppercase; color: #64748b; letter-spacing: 0.04em; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th { background: #0f172a; color: #fff; text-align: left; padding: 9px 10px; font-weight: 600; }
    td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .inv-totals { width: 320px; margin-left: auto; font-size: 13px; }
    .inv-totals .row { display: flex; justify-content: space-between; padding: 5px 0; }
    .inv-totals .row.discount { color: #059669; }
    .inv-totals .row.grand { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 8px; font-size: 16px; font-weight: 800; color: #d70018; }
    .inv-foot { margin-top: 28px; padding-top: 12px; border-top: 1px dashed #cbd5e1; font-size: 12px; color: #64748b; text-align: center; }
    @media print {
      body { padding: 0; }
      @page { margin: 14mm; size: A4; }
    }
  </style>
</head>
<body>
  <div class="inv">
    <div class="inv-head">
      <div>
        <div class="inv-brand">${esc(storeName.toUpperCase())}</div>
        <div class="inv-sub">
          Laptop &amp; Phụ kiện công nghệ chính hãng<br />
          Hotline: ${esc(hotline)} · Email: ${esc(storeEmail)}
          ${storeAddress ? `<br />${esc(storeAddress)}` : ''}
        </div>
      </div>
      <div class="inv-title">
        <h1>HÓA ĐƠN BÁN HÀNG</h1>
        <p>Mã đơn: <strong>${esc(order?.code)}</strong></p>
        <p>Ngày đặt: ${esc(formatDateTime(order?.createdAt))}</p>
      </div>
    </div>

    <div class="inv-meta">
      <div class="inv-box">
        <h3>Thông tin người nhận</h3>
        <strong>${esc(addr.fullName || order?.customerName)}</strong><br />
        SĐT: ${esc(addr.phone)}<br />
        Địa chỉ: ${esc(fullAddr)}
      </div>
      <div class="inv-box">
        <h3>Thanh toán &amp; Trạng thái</h3>
        Phương thức: <strong>${esc(payMethodLabel)}</strong><br />
        Thanh toán: <strong>${esc(payStatusLabel)}</strong><br />
        Trạng thái đơn: <strong>${esc(statusLabel)}</strong>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:42px;text-align:center">#</th>
          <th>Sản phẩm / Phiên bản</th>
          <th style="width:120px;text-align:right">Đơn giá</th>
          <th style="width:60px;text-align:center">SL</th>
          <th style="width:130px;text-align:right">Thành tiền</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="inv-totals">
      <div class="row"><span>Tạm tính</span><strong>${esc(money(order?.subtotal))}</strong></div>
      ${order?.discountAmount > 0 ? `<div class="row discount"><span>Mã giảm giá (${esc(order.voucherCode)})</span><strong>- ${esc(money(order.discountAmount))}</strong></div>` : ''}
      <div class="row"><span>Phí vận chuyển</span><strong>${order?.shippingFee === 0 ? 'Miễn phí' : esc(money(order?.shippingFee))}</strong></div>
      <div class="row grand"><span>TỔNG THANH TOÁN</span><span>${esc(money(order?.totalAmount))}</span></div>
    </div>

    <div class="inv-foot">
      Cảm ơn quý khách đã mua sắm tại ${esc(storeName)}! Hóa đơn được tạo tự động từ dữ liệu đơn hàng tại thời điểm giao dịch.
    </div>
  </div>
</body>
</html>`;
}

export function printOrderInvoice(order, storeConfig = {}) {
  if (!order || typeof document === 'undefined') return false;
  const html = buildInvoiceHtml(order, storeConfig);

  // Dùng iframe ẩn thay vì window.open để không bao giờ bị trình duyệt chặn popup
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;';
  document.body.appendChild(iframe);

  const cleanup = () => {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  };

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument || win?.document;
  if (!win || !doc) {
    cleanup();
    return false;
  }

  doc.open();
  doc.write(html);
  doc.close();

  let cleaned = false;
  const safeCleanup = () => {
    if (cleaned) return;
    cleaned = true;
    cleanup();
  };

  win.addEventListener?.('afterprint', safeCleanup, { once: true });
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch {
      /* bỏ qua nếu môi trường không hỗ trợ print dialog */
    }
    setTimeout(safeCleanup, 1500);
  }, 100);
  return true;
}
