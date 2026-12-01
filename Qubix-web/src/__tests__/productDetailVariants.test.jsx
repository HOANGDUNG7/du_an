import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ProductDetail, { formatTitleWithColor } from '../pages/ProductDetail.jsx';
import { api } from '../api/index.js';

const { mockAddToCart } = vi.hoisted(() => ({ mockAddToCart: vi.fn() }));

vi.mock('../api/index.js', () => ({
  api: {
    catalog: {
      product: vi.fn(),
      related: vi.fn().mockResolvedValue([]),
    },
  },
}));

vi.mock('../context/CartContext.jsx', () => ({
  useCart: () => ({ add: mockAddToCart }),
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({ config: { freeShippingThreshold: 500000 } }),
}));

const productWithVariants = (variants, attributes = []) => ({
  id: 1,
  slug: 'test-product',
  name: 'Sản phẩm kiểm tra',
  brand: { name: 'Novatek' },
  category: { name: 'Laptop', slug: 'lap-top' },
  categorySlug: 'lap-top',
  description: 'Mô tả sản phẩm',
  images: [],
  specs: [],
  attributes,
  variants,
});

function renderProductDetail() {
  return render(
    <MemoryRouter initialEntries={['/san-pham/test-product']}>
      <Routes>
        <Route path="/san-pham/:slug" element={<ProductDetail />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('product detail variant choices', () => {
  afterEach(() => {
    cleanup();
    mockAddToCart.mockClear();
  });

  it('shows separate version and color groups and keeps the selected combination', async () => {
    api.catalog.product.mockResolvedValue(productWithVariants([
      { id: 1, name: '16GB - 256GB', colorName: 'Bạc', colorHex: '#dddddd', price: 19490000, stock: 5, status: 'ACTIVE', imageUrl: '/silver-16.png' },
      { id: 2, name: '20GB - 256GB', colorName: 'Bạc', colorHex: '#dddddd', price: 20490000, stock: 5, status: 'ACTIVE', imageUrl: '/silver-20.png' },
      { id: 3, name: '16GB - 256GB', colorName: 'Xám', colorHex: '#555555', price: 18590000, stock: 5, status: 'ACTIVE', imageUrl: '/gray-16.png' },
      { id: 4, name: '20GB - 256GB', colorName: 'Xám', colorHex: '#555555', price: 19590000, stock: 5, status: 'ACTIVE', imageUrl: '/gray-20.png' },
    ]));

    const { container } = renderProductDetail();

    expect(await screen.findByText(/Cấu hình:/)).toBeTruthy();
    expect(screen.getByText(/Màu sắc:/)).toBeTruthy();
    expect(container.querySelector('.product-detail-hero').firstElementChild.classList.contains('product-detail-image')).toBe(true);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Chọn Cấu hình 16GB - 256GB' }).getAttribute('aria-pressed')).toBe('true');
    });
    fireEvent.click(screen.getByRole('button', { name: 'Chọn Cấu hình 20GB - 256GB' }));
    expect(screen.getByRole('button', { name: 'Chọn màu Xám' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chọn Cấu hình 20GB - 256GB' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Chọn màu Xám' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Chọn Cấu hình 20GB - 256GB' }).getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('button', { name: 'Chọn màu Xám' }).getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByRole('button', { name: 'Chọn Cấu hình 16GB - 256GB' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Chọn màu Bạc' })).toBeTruthy();
    });
  });

  it('shows version and color details even when the product has only one configured variant', async () => {
    api.catalog.product.mockResolvedValue(productWithVariants([
      { id: 11, name: '16GB - 256GB', colorName: 'Cam', colorHex: '#ff6900', price: 10000000, stock: 2, status: 'ACTIVE' },
    ]));

    renderProductDetail();

    expect(await screen.findByText(/Cấu hình:/)).toBeTruthy();
    expect(screen.getByText(/Màu sắc:/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chọn màu Cam' })).toBeTruthy();
  });

  it('uses normalized attribute values and switches the gallery with the selected color', async () => {
    api.catalog.product.mockResolvedValue(productWithVariants([
      { id: 21, name: '16GB RAM + 512GB SSD', colorName: 'Bạc', colorHex: '#dddddd', attributeValueIds: [101, 201], price: 10000000, stock: 5, status: 'ACTIVE' },
      { id: 22, name: '16GB RAM + 512GB SSD', colorName: 'Xám', colorHex: '#555555', attributeValueIds: [101, 202], price: 10100000, stock: 5, status: 'ACTIVE' },
    ], [
      { id: 1, code: 'configuration', name: 'Cấu hình', values: [{ id: 101, value: '16GB RAM + 512GB SSD', images: [] }] },
      { id: 2, code: 'color', name: 'Màu sắc', values: [
        { id: 201, value: 'Bạc', colorHex: '#dddddd', images: [{ id: 301, url: '/silver-gallery.png' }] },
        { id: 202, value: 'Xám', colorHex: '#555555', images: [{ id: 302, url: '/gray-gallery.png' }] },
      ] },
    ]));

    renderProductDetail();
    expect(await screen.findByRole('button', { name: 'Chọn Cấu hình 16GB RAM + 512GB SSD' })).toBeTruthy();
    expect(screen.getByAltText('Sản phẩm kiểm tra, Bạc').getAttribute('src')).toContain('/silver-gallery.png');

    fireEvent.click(screen.getByRole('button', { name: 'Chọn màu Xám' }));
    await waitFor(() => {
      expect(screen.getByAltText('Sản phẩm kiểm tra, Xám').getAttribute('src')).toContain('/gray-gallery.png');
    });
  });

  it('disables missing combinations and never silently changes another selected attribute', async () => {
    api.catalog.product.mockResolvedValue(productWithVariants([
      { id: 41, sku: 'SKU-16-SILVER', name: '16GB RAM + 512GB SSD', colorName: 'Bạc', attributeValueIds: [301, 401], price: 10000000, stock: 5, status: 'ACTIVE' },
      { id: 42, sku: 'SKU-16-GRAY', name: '16GB RAM + 512GB SSD', colorName: 'Xám', attributeValueIds: [301, 402], price: 10100000, stock: 5, status: 'ACTIVE' },
      { id: 43, sku: 'SKU-20-GRAY', name: '20GB RAM + 1TB SSD', colorName: 'Xám', attributeValueIds: [302, 402], price: 12000000, stock: 3, status: 'ACTIVE' },
    ], [
      { id: 3, code: 'configuration', name: 'Cấu hình', values: [
        { id: 301, value: '16GB RAM + 512GB SSD', images: [] },
        { id: 302, value: '20GB RAM + 1TB SSD', images: [] },
      ] },
      { id: 4, code: 'color', name: 'Màu sắc', values: [
        { id: 401, value: 'Bạc', images: [] },
        { id: 402, value: 'Xám', images: [] },
      ] },
    ]));

    renderProductDetail();
    const config16 = await screen.findByRole('button', { name: 'Chọn Cấu hình 16GB RAM + 512GB SSD' });
    const config20 = screen.getByRole('button', { name: 'Chọn Cấu hình 20GB RAM + 1TB SSD' });
    const silver = screen.getByRole('button', { name: 'Chọn màu Bạc' });
    const gray = screen.getByRole('button', { name: 'Chọn màu Xám' });

    expect(config16.getAttribute('aria-pressed')).toBe('true');
    expect(silver.getAttribute('aria-pressed')).toBe('true');
    expect(config20.disabled).toBe(true);

    fireEvent.click(gray);
    await waitFor(() => {
      expect(gray.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText('Chỉ còn 5 sản phẩm.')).toBeTruthy();
    });

    expect(config20.disabled).toBe(false);
    fireEvent.click(config20);
    await waitFor(() => {
      expect(config20.getAttribute('aria-pressed')).toBe('true');
      expect(gray.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText('Chỉ còn 3 sản phẩm.')).toBeTruthy();
      expect(screen.queryByText(/SKU/)).toBeNull();
    });
    expect(silver.disabled).toBe(true);
    fireEvent.click(silver);
    expect(gray.getAttribute('aria-pressed')).toBe('true');
  });

  it('does not expose a duplicate configuration group for a color-only SKU', async () => {
    api.catalog.product.mockResolvedValue(productWithVariants([
      { id: 31, name: 'Mặc định', colorName: 'Bạc', attributeValueIds: [203], price: 10000000, stock: 5, status: 'ACTIVE' },
    ], [
      { id: 3, code: 'color', name: 'Màu sắc', values: [{ id: 203, value: 'Bạc', images: [] }] },
    ]));

    renderProductDetail();
    expect(await screen.findByText(/Màu sắc:/)).toBeTruthy();
    expect(screen.queryByText(/Cấu hình:/)).toBeNull();
  });

  it('supports arbitrary attribute groups and adds the exact selected SKU to cart', async () => {
    api.catalog.product.mockResolvedValue(productWithVariants([
      { id: 51, sku: 'WOOD-S', attributeValueIds: [501, 601], price: 10000000, stock: 7, status: 'ACTIVE' },
      { id: 52, sku: 'ALUM-S', attributeValueIds: [502, 601], price: 11000000, stock: 4, status: 'ACTIVE' },
      { id: 53, sku: 'ALUM-M', attributeValueIds: [502, 602], price: 12000000, stock: 2, status: 'ACTIVE' },
    ], [
      { id: 5, code: 'material', name: 'Chất liệu', displayType: 'TEXT', values: [
        { id: 501, value: 'Gỗ', active: true, images: [] },
        { id: 502, value: 'Nhôm', active: true, images: [] },
      ] },
      { id: 6, code: 'size', name: 'Kích thước', displayType: 'TEXT', values: [
        { id: 601, value: 'S', active: true, images: [] },
        { id: 602, value: 'M', active: true, images: [] },
      ] },
    ]));

    renderProductDetail();
    fireEvent.click(await screen.findByRole('button', { name: 'Chọn Chất liệu Nhôm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chọn Kích thước M' }));
    expect(screen.getByText('Chỉ còn 2 sản phẩm.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Thêm vào giỏ hàng' }));
    await waitFor(() => expect(mockAddToCart).toHaveBeenCalledWith(53, 1, 'Sản phẩm kiểm tra'));
  });

  it('appends selected color to h1, updates on color switch, avoids duplicate color, and normalizes category label', async () => {
    expect(formatTitleWithColor('Bàn phím cơ AULA F75 Đen', 'Đen')).toBe('Bàn phím cơ AULA F75 Đen');
    expect(formatTitleWithColor('Bàn phím cơ AULA F75 đen', 'Đen')).toBe('Bàn phím cơ AULA F75 đen');
    expect(formatTitleWithColor('Balo Laptop Tomtoc', '')).toBe('Balo Laptop Tomtoc');

    api.catalog.product.mockResolvedValue({
      ...productWithVariants([
        { id: 71, name: 'Mặc định', colorName: 'Đen không gian', colorHex: '#1f2937', attributeValueIds: [701], price: 45990000, stock: 5, status: 'ACTIVE' },
        { id: 72, name: 'Mặc định', colorName: 'Bạc', colorHex: '#e5e7eb', attributeValueIds: [702], price: 45990000, stock: 5, status: 'ACTIVE' },
      ], [
        { id: 7, code: 'color', name: 'Màu sắc', displayType: 'COLOR', values: [
          { id: 701, value: 'Đen không gian', colorHex: '#1f2937', active: true, images: [] },
          { id: 702, value: 'Bạc', colorHex: '#e5e7eb', active: true, images: [] },
        ] },
      ]),
      name: 'MacBook Pro M5 Pro 14 inch 2026',
      brand: { name: 'Apple' },
      category: { name: 'Laptop văn phòng', slug: 'laptop-van-phong' },
    });

    const { container } = renderProductDetail();

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('MacBook Pro M5 Pro 14 inch 2026 - Đen không gian');
      expect(document.title).toBe('MacBook Pro M5 Pro 14 inch 2026 - Đen không gian – Qubix');
    });
    expect(container.querySelector('.eyebrow-plain').textContent).toBe('Apple · Laptop Văn phòng');

    fireEvent.click(screen.getByRole('button', { name: 'Chọn màu Bạc' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('MacBook Pro M5 Pro 14 inch 2026 - Bạc');
      expect(document.title).toBe('MacBook Pro M5 Pro 14 inch 2026 - Bạc – Qubix');
    });
  });
});
