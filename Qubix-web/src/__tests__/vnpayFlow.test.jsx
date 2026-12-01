import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Checkout from '../pages/Checkout.jsx';
import { VnpayReturnPage, VnpaySandboxPage } from '../pages/VnpayPages.jsx';
import { CartProvider } from '../context/CartContext.jsx';

const mocks = vi.hoisted(() => ({
  getCart: vi.fn(),
  createOrder: vi.fn(),
  listAddresses: vi.fn(),
  vnpayCreate: vi.fn(),
  vnpaySimulate: vi.fn(),
  vnpayVerifyReturn: vi.fn(),
}));

vi.mock('../api/index.js', () => ({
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
      available: vi.fn().mockResolvedValue([]),
      preview: vi.fn(),
    },
    payments: {
      vnpay: {
        create: (...args) => mocks.vnpayCreate(...args),
        simulate: (...args) => mocks.vnpaySimulate(...args),
        verifyReturn: (...args) => mocks.vnpayVerifyReturn(...args),
      },
    },
    addresses: {
      list: (...args) => mocks.listAddresses(...args),
      create: vi.fn().mockResolvedValue({}),
    },
  },
  tokenStore: { get: () => 'tok', clear: vi.fn() },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 1, fullName: 'Minh', email: 'minh@qubix.vn', phone: '0901234567' }, ready: true }),
}));

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => vi.fn(),
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({
    config: { shippingFee: 30000, freeShippingThreshold: 500000, bankTransferDeadlineHours: 24 },
  }),
}));

describe('VNPay Checkout, Sandbox Simulator & Return flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCart.mockResolvedValue({
      items: [
        {
          variantId: 10,
          quantity: 1,
          available: true,
          stock: 5,
          unitPrice: 1200000,
          productName: 'Laptop Qubix Air',
          productSlug: 'laptop-qubix-air',
          variantName: '16GB',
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
  });

  afterEach(cleanup);

  it('selects VNPAY on Checkout, creates order and redirects to VNPay Sandbox simulator', async () => {
    mocks.createOrder.mockResolvedValue({ code: 'QBX-VNP-01' });
    mocks.vnpayCreate.mockResolvedValue({
      mode: 'SIMULATED',
      orderCode: 'QBX-VNP-01',
      amount: 1200000,
      paymentUrl: 'http://localhost:5173/thanh-toan/vnpay-sandbox?vnp_TxnRef=QBX-VNP-01_1700000000&vnp_Amount=120000000&vnp_SecureHash=abc123',
    });

    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <CartProvider>
          <Routes>
            <Route path="/thanh-toan" element={<Checkout />} />
            <Route path="/thanh-toan/vnpay-sandbox" element={<VnpaySandboxPage />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    const vnpayOption = await screen.findByText('Cổng thanh toán VNPay');
    fireEvent.click(vnpayOption);
    fireEvent.click(screen.getByRole('button', { name: /THANH TOÁN/i }));

    await waitFor(() => expect(mocks.createOrder).toHaveBeenCalledTimes(1));
    expect(mocks.createOrder.mock.calls[0][0].paymentMethod).toBe('VNPAY');
    expect(mocks.vnpayCreate).toHaveBeenCalledWith('QBX-VNP-01');
    expect(await screen.findByText('Cổng thanh toán VNPay (Demo)')).toBeTruthy();
    expect(screen.getByText('QBX-VNP-01')).toBeTruthy();
  });

  it('triggers server-signed simulation on VnpaySandboxPage and shows verified result on VnpayReturnPage', async () => {
    mocks.vnpaySimulate.mockResolvedValue({
      returnUrl: 'http://localhost:5173/thanh-toan/vnpay-return?vnp_TxnRef=QBX-VNP-02_1700000001&vnp_ResponseCode=00&vnp_SecureHash=signed',
    });
    mocks.vnpayVerifyReturn.mockResolvedValue({
      validSignature: true,
      success: true,
      orderCode: 'QBX-VNP-02',
      amount: 1200000,
      transactionNo: 'SIM987654',
      bankCode: 'NCB',
      responseCode: '00',
      message: 'Thanh toán VNPay thành công.',
    });

    render(
      <MemoryRouter initialEntries={['/thanh-toan/vnpay-sandbox?vnp_TxnRef=QBX-VNP-02_1700000000&vnp_Amount=120000000&vnp_SecureHash=xyz']}>
        <Routes>
          <Route path="/thanh-toan/vnpay-sandbox" element={<VnpaySandboxPage />} />
          <Route path="/thanh-toan/vnpay-return" element={<VnpayReturnPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole('button', { name: /Xác nhận thanh toán thành công/i }));

    await waitFor(() => expect(mocks.vnpaySimulate).toHaveBeenCalledWith('QBX-VNP-02', { responseCode: '00', bankCode: 'NCB' }));
    expect(await screen.findByText('Thanh toán VNPay thành công')).toBeTruthy();
    expect(screen.getByText('Hợp lệ (HMAC-SHA512)')).toBeTruthy();
    expect(screen.getByText('SIM987654')).toBeTruthy();
  });

  it('shows retry VNPay button on failed payment return and calls create() for a fresh transaction ref', async () => {
    mocks.vnpayVerifyReturn.mockResolvedValue({
      validSignature: true,
      success: false,
      orderCode: 'QBX-VNP-03',
      amount: 1200000,
      transactionNo: 'SIM111222',
      bankCode: 'NCB',
      responseCode: '24',
      message: 'Bạn đã hủy giao dịch trên cổng thanh toán VNPay.',
    });
    mocks.vnpayCreate.mockResolvedValue({
      mode: 'SIMULATED',
      orderCode: 'QBX-VNP-03',
      amount: 1200000,
      paymentUrl: 'http://localhost:5173/thanh-toan/vnpay-sandbox?vnp_TxnRef=QBX-VNP-03_1700009999&vnp_Amount=120000000&vnp_SecureHash=new',
    });

    render(
      <MemoryRouter initialEntries={['/thanh-toan/vnpay-return?vnp_TxnRef=QBX-VNP-03_1700000000&vnp_ResponseCode=24&vnp_SecureHash=ok']}>
        <Routes>
          <Route path="/thanh-toan/vnpay-return" element={<VnpayReturnPage />} />
          <Route path="/thanh-toan/vnpay-sandbox" element={<div>RETRY_SANDBOX</div>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Thanh toán VNPay chưa hoàn tất')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Thanh toán lại qua VNPay' }));

    await waitFor(() => expect(mocks.vnpayCreate).toHaveBeenCalledWith('QBX-VNP-03'));
    expect(await screen.findByText('RETRY_SANDBOX')).toBeTruthy();
  });
});
