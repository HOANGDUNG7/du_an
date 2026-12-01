import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request, tokenStore } from '../api/http.js';
import { monthStart, today } from '../pages/AdminShared.jsx';
import Checkout from '../pages/Checkout.jsx';
import { CartProvider } from '../context/CartContext.jsx';

const mocks = vi.hoisted(() => ({
  getCart: vi.fn(),
  createOrder: vi.fn(),
  listAddresses: vi.fn(),
  availableVouchers: vi.fn(),
  previewVoucher: vi.fn(),
  shippingFee: 45000,
  freeShippingThreshold: 1000000,
}));

vi.mock('../api/index.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    USE_MOCK: false,
    api: {
      cart: {
        get: (...args) => mocks.getCart(...args),
        setItem: vi.fn(),
        removeItem: vi.fn(),
        validate: vi.fn(),
        merge: vi.fn(),
      },
      orders: {
        create: (...args) => mocks.createOrder(...args),
      },
      vouchers: {
        available: (...args) => mocks.availableVouchers(...args),
        preview: (...args) => mocks.previewVoucher(...args),
      },
      addresses: {
        list: (...args) => mocks.listAddresses(...args),
        create: vi.fn().mockResolvedValue({}),
      },
    },
  };
});

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 1, fullName: 'Minh', email: 'minh@qubix.vn', phone: '0901234567' }, ready: true }),
}));

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => vi.fn(),
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({
    config: {
      shippingFee: mocks.shippingFee,
      freeShippingThreshold: mocks.freeShippingThreshold,
      bankTransferDeadlineHours: 12,
    },
  }),
}));

describe('Five-pillar security, timezone & double-submit audit', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.availableVouchers.mockResolvedValue([]);
    mocks.shippingFee = 45000;
    mocks.freeShippingThreshold = 1000000;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    cleanup();
  });

  it('deduplicates concurrent 401 refresh calls and dispatches qubix:unauthorized only once', async () => {
    tokenStore.set('expired-access-token');
    tokenStore.setRefresh('expired-refresh-token');

    let refreshCalls = 0;
    globalThis.fetch = vi.fn(async (url) => {
      if (String(url).includes('/auth/refresh')) {
        refreshCalls += 1;
        return new Response(JSON.stringify({ message: 'Refresh expired' }), { status: 401 });
      }
      return new Response(JSON.stringify({ message: 'Unauthorized' }), { status: 401 });
    });

    const onUnauth = vi.fn();
    window.addEventListener('qubix:unauthorized', onUnauth);
    try {
      await Promise.allSettled([
        request('/me'),
        request('/orders'),
        request('/cart'),
      ]);
      expect(refreshCalls).toBe(1);
      expect(onUnauth).toHaveBeenCalledTimes(1);
      expect(tokenStore.get()).toBeNull();
    } finally {
      window.removeEventListener('qubix:unauthorized', onUnauth);
    }
  });

  it('uses Asia/Ho_Chi_Minh timezone for report dates during 0h-7h AM Vietnam time', () => {
    // 2026-11-30T19:30:00Z == 2026-12-01 02:30:00 +07:00 (đầu tháng mới tại Việt Nam)
    const earlyMorningVn = new Date('2026-11-30T19:30:00Z');
    expect(today(earlyMorningVn)).toBe('2026-12-01');
    expect(monthStart(earlyMorningVn)).toBe('2026-12-01');
  });

  it('prevents double-submit on rapid consecutive checkout clicks and sends Idempotency-Key', async () => {
    mocks.getCart.mockResolvedValue({
      items: [
        {
          variantId: 10,
          quantity: 1,
          available: true,
          stock: 5,
          unitPrice: 800000,
          productName: 'Chuột Qubix Pro',
          productSlug: 'chuot-qubix-pro',
          variantName: 'Đen',
        },
      ],
    });
    mocks.listAddresses.mockResolvedValue([
      {
        id: 1,
        fullName: 'Minh',
        phone: '0901234567',
        province: 'Thành phố Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        addressLine: '12 Lê Lợi',
        isDefault: true,
      },
    ]);

    let resolveOrder;
    mocks.createOrder.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveOrder = resolve;
        })
    );

    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <CartProvider>
          <Routes>
            <Route path="/thanh-toan" element={<Checkout />} />
            <Route path="/dat-hang-thanh-cong/:code" element={<div>SUCCESS</div>} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    const submitBtn = await screen.findByRole('button', { name: /THANH TOÁN/i });
    // Bấm đúp 2 lần liên tiếp trong cùng tick khi mạng chậm
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    await waitFor(() => expect(mocks.createOrder).toHaveBeenCalledTimes(1));
    const options = mocks.createOrder.mock.calls[0][1];
    expect(options?.idempotencyKey).toBeTruthy();

    resolveOrder({ code: 'QBX-001' });
    expect(await screen.findByText('SUCCESS')).toBeTruthy();
  });

  it('applies voucher code on Checkout, updates total and sends voucherCode to order creation API', async () => {
    mocks.availableVouchers.mockResolvedValue([
      {
        code: 'QUBIX10',
        name: 'Giảm 10% tối đa 500K',
        discountType: 'PERCENT',
        discountValue: 10,
        maxDiscountAmount: 500000,
        minOrderAmount: 2000000,
      },
    ]);
    mocks.previewVoucher.mockResolvedValue({
      code: 'QUBIX10',
      name: 'Giảm 10% tối đa 500K',
      discountType: 'PERCENT',
      discountValue: 10,
      maxDiscountAmount: 500000,
      discountAmount: 200000,
    });
    mocks.getCart.mockResolvedValue({
      items: [
        {
          variantId: 10,
          quantity: 1,
          available: true,
          stock: 5,
          unitPrice: 2000000,
          productName: 'Bàn phím Qubix Pro',
          productSlug: 'ban-phim-qubix-pro',
          variantName: 'Đen',
        },
      ],
    });
    mocks.listAddresses.mockResolvedValue([
      {
        id: 1,
        fullName: 'Minh',
        phone: '0901234567',
        province: 'Thành phố Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        addressLine: '12 Lê Lợi',
        isDefault: true,
      },
    ]);
    mocks.createOrder.mockResolvedValue({ code: 'QBX-VC-009' });

    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <CartProvider>
          <Routes>
            <Route path="/thanh-toan" element={<Checkout />} />
            <Route path="/dat-hang-thanh-cong/:code" element={<div>ORDER_OK</div>} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    const voucherChip = await screen.findByRole('button', { name: 'QUBIX10' });
    fireEvent.click(voucherChip);

    await waitFor(() => expect(mocks.previewVoucher).toHaveBeenCalledWith('QUBIX10', 2000000));
    expect(await screen.findByText(/Tiết kiệm 200\.000/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /THANH TOÁN/i }));
    await waitFor(() => expect(mocks.createOrder).toHaveBeenCalledTimes(1));
    expect(mocks.createOrder.mock.calls[0][0].voucherCode).toBe('QUBIX10');
    expect(await screen.findByText('ORDER_OK')).toBeTruthy();
  });

  it('re-adds shipping fee when WELCOME100K drops 550k cart below 500k free-shipping threshold and rotates Idempotency-Key', async () => {
    mocks.shippingFee = 30000;
    mocks.freeShippingThreshold = 500000;
    mocks.availableVouchers.mockResolvedValue([
      {
        code: 'WELCOME100K',
        name: 'Giảm ngay 100.000đ',
        discountType: 'FIXED',
        discountValue: 100000,
        minOrderAmount: 500000,
      },
    ]);
    mocks.previewVoucher.mockResolvedValue({
      code: 'WELCOME100K',
      name: 'Giảm ngay 100.000đ',
      discountType: 'FIXED',
      discountValue: 100000,
      maxDiscountAmount: null,
      discountAmount: 100000,
    });
    mocks.getCart.mockResolvedValue({
      items: [
        {
          variantId: 20,
          quantity: 1,
          available: true,
          stock: 5,
          unitPrice: 550000,
          productName: 'Chuột Qubix',
          productSlug: 'chuot-qubix',
          variantName: 'Đen',
        },
      ],
    });
    mocks.listAddresses.mockResolvedValue([
      {
        id: 1,
        fullName: 'Minh',
        phone: '0901234567',
        province: 'Thành phố Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        addressLine: '12 Lê Lợi',
        isDefault: true,
      },
    ]);

    // Lần đặt 1 lỗi 400 để kiểm tra key trước/sau khi gỡ mã
    mocks.createOrder
      .mockRejectedValueOnce({ status: 400, message: 'Test retry', fieldErrors: {} })
      .mockResolvedValueOnce({ code: 'QBX-SHIP-OK' });

    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <CartProvider>
          <Routes>
            <Route path="/thanh-toan" element={<Checkout />} />
            <Route path="/dat-hang-thanh-cong/:code" element={<div>SHIP_OK</div>} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    // Trước khi áp mã: 550.000đ >= 500.000đ -> Miễn phí ship
    expect(await screen.findByText('Miễn phí')).toBeTruthy();

    // Áp mã WELCOME100K -> còn 450.000đ (< 500.000đ) -> cộng lại 30.000đ phí ship => tổng 480.000đ
    fireEvent.click(await screen.findByRole('button', { name: 'WELCOME100K' }));
    await waitFor(() => expect(screen.getByText(/480\.000/)).toBeTruthy());
    expect(screen.getByText(/30\.000/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /THANH TOÁN/i }));
    await waitFor(() => expect(mocks.createOrder).toHaveBeenCalledTimes(1));
    const keyWithVoucher = mocks.createOrder.mock.calls[0][1]?.idempotencyKey;

    // Gỡ mã -> quay về Miễn phí ship (550.000đ) VÀ Idempotency-Key phải được làm mới
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ mã' }));
    await waitFor(() => expect(screen.getByText('Miễn phí')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /THANH TOÁN/i }));
    await waitFor(() => expect(mocks.createOrder).toHaveBeenCalledTimes(2));
    const keyWithoutVoucher = mocks.createOrder.mock.calls[1][1]?.idempotencyKey;

    expect(keyWithVoucher).toBeTruthy();
    expect(keyWithoutVoucher).toBeTruthy();
    expect(keyWithoutVoucher).not.toBe(keyWithVoucher);
    expect(await screen.findByText('SHIP_OK')).toBeTruthy();
  });
});
