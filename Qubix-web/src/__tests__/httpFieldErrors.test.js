import { afterEach, describe, expect, it, vi } from 'vitest';
import { request } from '../api/http.js';

describe('admin API field validation errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('includes backend field details in the admin error toast', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      status: 422,
      ok: false,
      text: async () => JSON.stringify({
        message: 'Vui lòng kiểm tra lại thông tin.',
        errors: { sku: 'SKU đã tồn tại.' },
      }),
    }));
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    await expect(request('/admin/products/6/variants/bulk', {
      method: 'POST',
      body: { variants: [] },
    })).rejects.toMatchObject({
      message: 'Vui lòng kiểm tra lại thông tin.',
      fieldErrors: { sku: 'SKU đã tồn tại.' },
    });

    const toast = dispatchSpy.mock.calls
      .map(([event]) => event)
      .find((event) => event.type === 'qubix:toast');
    expect(toast.detail.text).toContain('SKU đã tồn tại.');
  });
});
