const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 });
export const money = (n) => (Number.isFinite(Number(n)) ? vnd.format(Number(n)) : 'Giá đang cập nhật');

export const formatDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
};

// Mã trạng thái khớp tài liệu yêu cầu chức năng (mục 4.2, 4.4).
export const ORDER_STATUS = {
  PENDING_CONFIRMATION: { label: 'Chờ xác nhận', tone: 'warn' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'info' },
  PACKING: { label: 'Đóng gói', tone: 'violet' },
  SHIPPING: { label: 'Đang giao', tone: 'orange' },
  COMPLETED: { label: 'Hoàn thành', tone: 'ok' },
  CANCELLED: { label: 'Đã hủy', tone: 'bad' },
};
export const PAYMENT_STATUS = {
  UNPAID: { label: 'Chưa thanh toán', tone: 'muted' },
  PENDING: { label: 'Đang chờ xác minh', tone: 'warn' },
  PAID: { label: 'Đã thanh toán', tone: 'ok' },
  FAILED: { label: 'Thanh toán thất bại', tone: 'bad' },
  REFUNDED: { label: 'Đã hoàn tiền', tone: 'info' },
};
export const PAYMENT_METHOD = {
  COD: 'Thanh toán khi nhận hàng (COD)',
  BANK_TRANSFER: 'Chuyển khoản nhanh VietQR 24/7',
  VNPAY: 'Cổng thanh toán VNPay',
};

export const VN_PHONE_REGEX = /^0(3|5|7|8|9)\d{8}$/;
export const VN_PHONE_ERROR = 'Số điện thoại Việt Nam phải gồm 10 chữ số hợp lệ (VD: 0912345678).';
export const isValidVnPhone = (phone) => VN_PHONE_REGEX.test(String(phone || '').trim());

export function buildVietQrUrl(bank, amount, orderCode) {
  const bankCode = String(bank?.bankCode || 'MB').trim().toUpperCase();
  const accountNo = String(bank?.accountNumber || '').replace(/\s+/g, '');
  if (!bankCode || !accountNo) return '';
  const amt = Math.max(0, Math.round(Number(amount) || 0));
  const addInfo = encodeURIComponent(String(orderCode || '').trim());
  const accountName = encodeURIComponent(String(bank?.accountName || '').trim());
  return `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNo)}-compact2.png?amount=${amt}&addInfo=${addInfo}&accountName=${accountName}`;
}
export const statusOf = (map, code) => map[code] || { label: code || '—', tone: 'muted' };

export const normalizeText = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

export const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
