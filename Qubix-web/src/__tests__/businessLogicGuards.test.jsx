import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CartPage from '../pages/Cart.jsx';
import Checkout from '../pages/Checkout.jsx';
import { ADMIN_NAV_GROUPS } from '../pages/AdminProducts.jsx';
import { AddressForm, EMPTY_ADDRESS } from '../components/address/AddressBook.jsx';
import { CartProvider, sanitizeGuestItems, useCart } from '../context/CartContext.jsx';
import { ApiError } from '../api/http.js';

const mocks = vi.hoisted(() => ({
  setItem: vi.fn(),
  getCart: vi.fn(),
  mergeCart: vi.fn(),
  validateCart: vi.fn(),
  createOrder: vi.fn(),
  listAddresses: vi.fn(),
  freeShippingThreshold: 0,
  user: { id: 1, fullName: 'Minh', email: 'minh@qubix.vn', phone: '0901234567' },
}));

vi.mock('../api/index.js', () => ({
  USE_MOCK: false,
  api: {
    cart: {
      get: (...args) => mocks.getCart(...args),
      setItem: (...args) => mocks.setItem(...args),
      removeItem: vi.fn(),
      validate: (...args) => mocks.validateCart(...args),
      merge: (...args) => mocks.mergeCart(...args),
    },
    orders: {
      create: (...args) => mocks.createOrder(...args),
    },
    addresses: {
      list: (...args) => mocks.listAddresses(...args),
      create: vi.fn().mockResolvedValue({}),
    },
  },
  tokenStore: { get: () => 'tok', clear: vi.fn() },
}));

const TOAST_FN = vi.fn();

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: mocks.user, ready: true }),
}));

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => TOAST_FN,
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({
    config: { shippingFee: 30000, freeShippingThreshold: mocks.freeShippingThreshold },
  }),
}));

function RapidAddHarness() {
  const { add, lines } = useCart();
  const qty = lines.find((l) => l.variantId === 10)?.quantity || 0;
  return (
    <div>
      <span data-testid="qty">{qty}</span>
      <button
        type="button"
        onClick={() => {
          add(10, 1, 'Air75');
          add(10, 1, 'Air75');
        }}
      >
        Add Twice Fast
      </button>
    </div>
  );
}

function CartLinesProbe() {
  const { lines } = useCart();
  return (
    <div data-testid="cart-probe">
      {lines.map((l) => `${l.variantId}:${l.quantity}`).join(',')}
    </div>
  );
}

describe('Frontend business logic & edge-case guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mocks.freeShippingThreshold = 0;
    mocks.user = { id: 1, fullName: 'Minh', email: 'minh@qubix.vn', phone: '0901234567' };
    mocks.getCart.mockResolvedValue({
      items: [
        {
          variantId: 10,
          quantity: 1,
          available: true,
          stock: 10,
          unitPrice: 500000,
          productName: 'Air75',
          productSlug: 'air75',
          variantName: 'Black',
        },
      ],
    });
    mocks.setItem.mockImplementation(async (variantId, quantity) => ({
      items: [
        {
          variantId,
          quantity,
          available: true,
          stock: 10,
          unitPrice: 500000,
          productName: 'Air75',
          productSlug: 'air75',
          variantName: 'Black',
        },
      ],
    }));
    mocks.listAddresses.mockResolvedValue([
      {
        id: 1,
        fullName: 'Minh',
        phone: '0901234567',
        province: 'Thành phố Hồ Chí Minh',
        district: 'Quận 1',
        ward: 'Phường Bến Nghé',
        addressLine: '123 Lê Lợi',
        isDefault: true,
      },
    ]);
  });

  afterEach(cleanup);

  it('places Reports under Overview group instead of System group in Admin sidebar', () => {
    const overviewGroup = ADMIN_NAV_GROUPS.find((g) => g.title === 'TỔNG QUAN');
    const systemGroup = ADMIN_NAV_GROUPS.find((g) => g.title === 'HỆ THỐNG');
    expect(overviewGroup.items.map((i) => i.key)).toEqual(['dashboard', 'reports']);
    expect(systemGroup.items.map((i) => i.key)).toEqual(['home-content', 'accounts', 'settings']);
  });

  it('accumulates quantities accurately on rapid consecutive add() calls without stale state', async () => {
    render(
      <CartProvider>
        <RapidAddHarness />
      </CartProvider>
    );

    await waitFor(() => expect(screen.getByTestId('qty').textContent).toBe('1'));
    fireEvent.click(screen.getByRole('button', { name: 'Add Twice Fast' }));

    await waitFor(() => expect(screen.getByTestId('qty').textContent).toBe('3'));
    expect(mocks.setItem).toHaveBeenNthCalledWith(1, 10, 2);
    expect(mocks.setItem).toHaveBeenNthCalledWith(2, 10, 3);
  });

  it('sanitizes malformed guest cart data, merges cleanly on login, clamps over-stock items and syncs backend', async () => {
    expect(
      sanitizeGuestItems([
        { variantId: 10, quantity: 2 },
        { variantId: 10, quantity: 3 },
        { variantId: -5, quantity: 1 },
        { variantId: 99, quantity: 0 },
        null,
      ])
    ).toEqual([{ variantId: 10, quantity: 5 }]);

    window.localStorage.setItem(
      'qubix.cart',
      JSON.stringify([
        { variantId: 10, quantity: 4 },
        { variantId: 999, quantity: 0 }, // dữ liệu rác trong localStorage không được làm gãy luồng gộp giỏ
      ])
    );

    // Giả lập máy chủ trả về một mục có số lượng cũ (6) lớn hơn tồn kho hiện tại (3)
    mocks.mergeCart.mockResolvedValueOnce({
      items: [
        {
          variantId: 10,
          quantity: 6,
          available: true,
          stock: 3,
          unitPrice: 500000,
          productName: 'Air75',
          productSlug: 'air75',
          variantName: 'Black',
        },
      ],
    });

    render(
      <CartProvider>
        <CartLinesProbe />
      </CartProvider>
    );

    await waitFor(() => expect(screen.getByTestId('cart-probe').textContent).toBe('10:3'));
    expect(mocks.mergeCart).toHaveBeenCalledWith([{ variantId: 10, quantity: 4 }]);
    expect(window.localStorage.getItem('qubix.cart')).toBeNull();
    // Đồng bộ lại mức trần tồn kho (3) xuống máy chủ để lần tải sau không bị lệch
    expect(mocks.setItem).toHaveBeenCalledWith(10, 3);
    expect(TOAST_FN).toHaveBeenCalled();
  });

  it('sends only variantId and quantity on checkout (no client prices) and refreshes cart on 409 stock conflict', async () => {
    mocks.freeShippingThreshold = 500000;
    mocks.getCart
      .mockResolvedValueOnce({
        items: [
          {
            variantId: 10,
            quantity: 2,
            available: true,
            stock: 5,
            unitPrice: 1200000,
            listPrice: 1500000,
            productName: 'Laptop Qubix Pro',
            productSlug: 'laptop-qubix-pro',
            variantName: '16GB / 512GB',
          },
        ],
      })
      .mockResolvedValueOnce({
        items: [
          {
            variantId: 10,
            quantity: 1,
            available: true,
            stock: 1,
            unitPrice: 1200000,
            listPrice: 1500000,
            productName: 'Laptop Qubix Pro',
            productSlug: 'laptop-qubix-pro',
            variantName: '16GB / 512GB',
          },
        ],
      });

    mocks.createOrder.mockRejectedValueOnce(
      new ApiError(409, 'Không đủ tồn kho', {
        code: 'STOCK_CONFLICT',
        details: { items: [{ variantId: 10, reason: 'EXCEEDS_STOCK', available: 1 }] },
      })
    );

    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <CartProvider>
          <Routes>
            <Route path="/thanh-toan" element={<Checkout />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    const submitBtn = await screen.findByRole('button', { name: /THANH TOÁN/i });
    fireEvent.click(submitBtn);

    await waitFor(() => expect(mocks.createOrder).toHaveBeenCalledTimes(1));
    const payload = mocks.createOrder.mock.calls[0][0];
    // Tuyệt đối không gửi unitPrice, subtotal, shippingFee hay totalAmount từ trình duyệt lên backend
    expect(payload.items).toEqual([{ variantId: 10, quantity: 2 }]);
    expect(payload.unitPrice).toBeUndefined();
    expect(payload.subtotal).toBeUndefined();
    expect(payload.totalAmount).toBeUndefined();

    // Khi gặp xung đột tồn kho 409, tự động tải lại giỏ và báo số lượng còn lại
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('không đủ số lượng (còn 1)');
    expect(mocks.getCart).toHaveBeenCalledTimes(2);
  });

  it('guards against division by zero on free shipping progress bar when threshold is 0', async () => {
    render(
      <MemoryRouter>
        <CartProvider>
          <CartPage />
        </CartProvider>
      </MemoryRouter>
    );

    const progress = await screen.findByRole('progressbar');
    expect(progress.getAttribute('aria-valuenow')).toBe('100');
  });

  it('supports both selecting standardized cascading locations and typing custom text in AddressForm', async () => {
    function Harness() {
      const [form, setForm] = useState({ ...EMPTY_ADDRESS });
      return <AddressForm value={form} onChange={setForm} />;
    }

    render(<Harness />);

    const provinceInput = screen.getByLabelText('Tỉnh/Thành phố');
    fireEvent.focus(provinceInput);
    fireEvent.change(provinceInput, { target: { value: 'ho chi minh' } });
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Thành phố Hồ Chí Minh' }));
    expect(provinceInput.value).toBe('Thành phố Hồ Chí Minh');

    const districtInput = screen.getByLabelText('Quận/Huyện');
    fireEvent.focus(districtInput);
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Quận 1' }));
    expect(districtInput.value).toBe('Quận 1');

    const wardInput = screen.getByLabelText('Phường/Xã');
    fireEvent.focus(wardInput);
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Phường Bến Nghé' }));
    expect(wardInput.value).toBe('Phường Bến Nghé');

    // Người dùng cũng có thể gõ trực tiếp giá trị tùy ý
    fireEvent.change(wardInput, { target: { value: 'Khu phố 3 - Tự nhập' } });
    expect(wardInput.value).toBe('Khu phố 3 - Tự nhập');
  });
});
