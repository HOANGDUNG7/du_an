import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { buildVietQrUrl, isValidVnPhone } from '../lib/format.js';

const mockApi = vi.hoisted(() => ({
  addresses: {
    list: vi.fn(),
    create: vi.fn(),
  },
  vouchers: {
    available: vi.fn(),
    preview: vi.fn(),
  },
  orders: {
    create: vi.fn(),
    get: vi.fn(),
    paymentStatus: vi.fn(),
  },
  payments: {
    vnpay: {
      create: vi.fn(),
    },
  },
}));

const mockNavigate = vi.hoisted(() => vi.fn());
const mockToast = vi.hoisted(() => vi.fn());
const mockRefreshCart = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('../api/index.js', () => ({ api: mockApi }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 1, fullName: 'Minh Nguyễn', email: 'minh@qubix.vn', phone: '0912345678' },
    ready: true,
  }),
}));

vi.mock('../context/CartContext.jsx', () => ({
  useCart: () => ({
    selectedLines: [
      {
        variantId: 501,
        productName: 'Laptop Qubix Air 14',
        variantName: 'Core Ultra 5 / 16GB / 512GB',
        colorName: 'Bạc',
        categorySlug: 'lap-top',
        unitPrice: 18990000,
        listPrice: 19990000,
        quantity: 1,
      },
    ],
    selectedSubtotal: 18990000,
    refresh: mockRefreshCart,
  }),
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({
    config: {
      storeName: 'Qubix',
      shippingFee: 30000,
      freeShippingThreshold: 500000,
      bankTransferDeadlineHours: 24,
      bank: {
        bankCode: 'MB',
        bankName: 'MB Bank',
        accountNumber: '0987654321',
        accountName: 'CONG TY QUBIX',
      },
    },
    categories: [],
  }),
}));

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => mockToast,
}));

import Checkout from '../pages/Checkout.jsx';
import OrderSuccess from '../pages/OrderSuccess.jsx';

describe('VietQR 24/7 payment UX, 3 payment methods, VN phone guard & auto-polling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi.vouchers.available.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('builds standardized VietQR compact2 image URL and validates Vietnamese phone numbers', () => {
    const url = buildVietQrUrl(
      { bankCode: 'mb', accountNumber: '0987654321', accountName: 'CONG TY QUBIX' },
      18990000,
      'DH-20261128-0001'
    );
    expect(url).toBe(
      'https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=18990000&addInfo=DH-20261128-0001&accountName=CONG%20TY%20QUBIX'
    );
    expect(isValidVnPhone('0912345678')).toBe(true);
    expect(isValidVnPhone('0381234567')).toBe(true);
    expect(isValidVnPhone('012345678')).toBe(false);
    expect(isValidVnPhone('0123456789')).toBe(false);
  });

  it('displays all 3 standardized payment methods on Checkout and blocks invalid phone before calling API', async () => {
    mockApi.addresses.list.mockResolvedValue([
      {
        id: 7,
        fullName: 'Khách Sai SĐT',
        phone: '012345678',
        province: 'TP. Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        addressLine: '12 Lê Lợi',
        isDefault: true,
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <Checkout />
      </MemoryRouter>
    );

    expect(await screen.findByText('Thanh toán khi nhận hàng (COD)')).toBeTruthy();
    expect(screen.getByText('Chuyển khoản nhanh VietQR 24/7')).toBeTruthy();
    expect(screen.getByText('Cổng thanh toán VNPay')).toBeTruthy();

    // Bấm đặt hàng với địa chỉ có SĐT sai 012345678 -> bị chặn ngay tại client
    fireEvent.click(screen.getByRole('button', { name: 'THANH TOÁN' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('10 chữ số hợp lệ');
    expect(mockApi.orders.create).not.toHaveBeenCalled();
  });

  it('renders 2-column VietQR awaiting screen, polls every 4s, transitions to PAID automatically and cleans up interval', async () => {
    vi.useFakeTimers();
    const deadline = new Date(Date.now() + 3600_000).toISOString();
    const pendingOrder = {
      code: 'DH-VIETQR-001',
      status: 'PENDING_CONFIRMATION',
      paymentMethod: 'BANK_TRANSFER',
      paymentStatus: 'UNPAID',
      createdAt: new Date().toISOString(),
      paymentDeadline: deadline,
      subtotal: 18990000,
      discountAmount: 0,
      shippingFee: 0,
      totalAmount: 18990000,
      shippingAddress: {
        fullName: 'Minh Nguyễn',
        phone: '0912345678',
        province: 'TP. Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        addressLine: '12 Lê Lợi',
      },
      items: [],
    };
    const paidOrder = { ...pendingOrder, paymentStatus: 'PAID', status: 'CONFIRMED' };

    mockApi.orders.get.mockResolvedValueOnce(pendingOrder).mockResolvedValueOnce(paidOrder);
    mockApi.orders.paymentStatus
      .mockResolvedValueOnce({
        orderCode: 'DH-VIETQR-001',
        status: 'PENDING_CONFIRMATION',
        paymentMethod: 'BANK_TRANSFER',
        paymentStatus: 'UNPAID',
        paidAt: null,
        paymentDeadline: deadline,
        totalAmount: 18990000,
      })
      .mockResolvedValueOnce({
        orderCode: 'DH-VIETQR-001',
        status: 'CONFIRMED',
        paymentMethod: 'BANK_TRANSFER',
        paymentStatus: 'PAID',
        paidAt: '2026-11-28T07:30:00Z',
        paymentDeadline: deadline,
        totalAmount: 18990000,
      });

    const { unmount } = render(
      <MemoryRouter initialEntries={[{ pathname: '/dat-hang-thanh-cong/DH-VIETQR-001', state: { order: pendingOrder } }]}>
        <Routes>
          <Route path="/dat-hang-thanh-cong/:code" element={<OrderSuccess />} />
        </Routes>
      </MemoryRouter>
    );

    // Hiển thị tiêu đề Chờ thanh toán VietQR + ảnh QR đúng URL chuẩn + ẩn nút In hóa đơn khi UNPAID
    expect(screen.getByRole('heading', { name: 'Chờ thanh toán chuyển khoản VietQR' })).toBeTruthy();
    const pendingBadge = screen.getByText('Chờ thanh toán');
    expect(pendingBadge.classList.contains('badge')).toBe(true);
    expect(pendingBadge.classList.contains('badge-info')).toBe(true);
    expect(screen.queryByRole('button', { name: 'In hóa đơn' })).toBeNull();
    // Chỉ có 4 nút Sao chép (STK, Chủ TK, Số tiền, Nội dung CK) — không có nút Sao chép ở dòng tên ngân hàng
    expect(screen.getAllByRole('button', { name: 'Sao chép' })).toHaveLength(4);
    const qrImg = screen.getByAltText('Mã VietQR thanh toán đơn hàng DH-VIETQR-001');
    expect(qrImg.getAttribute('src')).toBe(
      'https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=18990000&addInfo=DH-VIETQR-001&accountName=CONG%20TY%20QUBIX'
    );

    // Nhịp polling 1 (4s): vẫn UNPAID
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(mockApi.orders.paymentStatus).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Chờ thanh toán chuyển khoản VietQR')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'In hóa đơn' })).toBeNull();

    // Nhịp polling 2 (4s tiếp): Admin đã xác nhận PAID -> tự chuyển sang màn hình Thanh toán thành công & hiện lại nút In hóa đơn
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(mockApi.orders.paymentStatus).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('heading', { name: 'Thanh toán thành công' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'In hóa đơn' })).toBeTruthy();

    // Sau khi đã PAID hoặc unmount, interval phải được dọn dẹp (không gọi thêm paymentStatus)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(12000);
    });
    expect(mockApi.orders.paymentStatus).toHaveBeenCalledTimes(2);
    unmount();
  });
});
