import { describe, expect, it, vi } from 'vitest';
import { buildInvoiceHtml, printOrderInvoice } from '../lib/invoice.js';

describe('Order Invoice HTML snapshot builder', () => {
  it('renders Qubix invoice from immutable order snapshot with voucher discount and XSS escaping', () => {
    const html = buildInvoiceHtml(
      {
        code: 'QBX-INV-001',
        createdAt: '2026-11-27T03:00:00Z',
        status: 'COMPLETED',
        paymentMethod: 'VNPAY',
        paymentStatus: 'PAID',
        subtotal: 20000000,
        voucherCode: 'QUBIX10',
        discountAmount: 500000,
        shippingFee: 0,
        totalAmount: 19500000,
        shippingAddress: {
          fullName: 'Nguyễn <script>alert(1)</script>',
          phone: '0901234567',
          province: 'Thành phố Hồ Chí Minh',
          district: 'Quận 1',
          ward: 'Phường Bến Nghé',
          addressLine: '12 Lê Lợi',
        },
        items: [
          {
            productName: 'Laptop Qubix Pro 16',
            variantName: 'Core Ultra 7 / 16GB / 1TB',
            sku: 'LAP-16',
            unitPrice: 20000000,
            quantity: 1,
            lineTotal: 20000000,
          },
        ],
      },
      { storeName: 'Qubix', hotline: '1900 8888', email: 'cskh@qubix.vn' }
    );

    expect(html).toContain('QUBIX');
    expect(html).toContain('QBX-INV-001');
    expect(html).toContain('QUBIX10');
    expect(html).toContain('19.500.000');
    expect(html).toContain('Laptop Qubix Pro 16');
    // Chống XSS trên trường họ tên người nhận
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('prints via a hidden iframe instead of window.open to avoid popup blockers', () => {
    const openSpy = vi.spyOn(window, 'open');
    const ok = printOrderInvoice({
      code: 'QBX-IFRAME-1',
      subtotal: 100000,
      shippingFee: 0,
      totalAmount: 100000,
      items: [],
    });
    expect(ok).toBe(true);
    expect(openSpy).not.toHaveBeenCalled();
    const iframe = document.querySelector('iframe[aria-hidden="true"]');
    expect(iframe).not.toBeNull();
    expect(iframe.contentDocument.body.innerHTML).toContain('QBX-IFRAME-1');
    iframe.remove();
    openSpy.mockRestore();
  });
});
