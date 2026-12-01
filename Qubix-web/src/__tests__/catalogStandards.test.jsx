import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  detectCategoryMismatch,
  generateQubixSku,
  hasColorKeywordInName,
  mergeSpecTemplate,
  resolveCategoryGroup,
  SPEC_TEMPLATES_BY_CATEGORY,
  validateVariantFields,
  VARIANT_GUIDELINES,
} from '../lib/catalogStandards.js';
import { normalizeCategoryLabel } from '../lib/storefrontCategories.js';
import ProductEditor from '../pages/AdminProductEditor.jsx';
import { api } from '../api/index.js';

vi.mock('../api/index.js', () => ({
  api: {
    admin: {
      product: vi.fn(),
      updateProduct: vi.fn(),
      createProduct: vi.fn(),
      updateVariant: vi.fn(),
      addVariantsBulk: vi.fn(),
      categories: vi.fn(),
      brands: vi.fn(),
    },
  },
}));

describe('catalogStandards (Qubix product, variant & spec rules)', () => {
  it('defines canonical spec templates and variant guidelines for all 4 categories', () => {
    expect(Object.keys(SPEC_TEMPLATES_BY_CATEGORY)).toEqual(['laptop', 'keyboard', 'mouse', 'accessory']);
    expect(SPEC_TEMPLATES_BY_CATEGORY.laptop.map((s) => s.name)).toEqual([
      'CPU', 'Card đồ họa', 'Dung lượng RAM', 'Loại RAM', 'Ổ cứng', 'Màn hình', 'Trọng lượng',
    ]);
    expect(SPEC_TEMPLATES_BY_CATEGORY.keyboard.map((s) => s.name)).toEqual([
      'Layout', 'Kết nối', 'Hot-swap', 'Đèn nền', 'Keycap',
    ]);
    expect(SPEC_TEMPLATES_BY_CATEGORY.mouse.map((s) => s.name)).toEqual([
      'Kết nối', 'Cảm biến', 'DPI tối đa', 'Trọng lượng', 'Pin',
    ]);
    expect(SPEC_TEMPLATES_BY_CATEGORY.accessory.map((s) => s.name)).toEqual([
      'Loại phụ kiện', 'Tương thích', 'Chất liệu', 'Kích thước',
    ]);
    expect(VARIANT_GUIDELINES.laptop).toContain('Màu sắc');
    expect(VARIANT_GUIDELINES.keyboard).toContain('Switch');
    expect(resolveCategoryGroup('lot-chuot')).toBe('accessory');
    expect(resolveCategoryGroup('chuot-gaming')).toBe('mouse');
  });

  it('generates standardized QBX SKUs handling Vietnamese diacritics across all 4 category groups', () => {
    expect(generateQubixSku({
      categorySlug: 'laptop-gaming',
      brandName: 'Lenovo',
      productName: 'Laptop Lenovo LOQ 15',
      variantLabel: 'Màu sắc: Đen',
    })).toBe('QBX-LAP-LEN-LOQ15-BLK');

    expect(generateQubixSku({
      categorySlug: 'ban-phim-co',
      brandName: 'AULA',
      productName: 'Bàn phím cơ không dây AULA F75',
      variantLabel: 'Đen - Red Switch',
    })).toBe('QBX-KBD-AUL-F75-BLK-RED');

    expect(generateQubixSku({
      categorySlug: 'chuot-gaming',
      brandName: 'Logitech',
      productName: 'Chuột Logitech G Pro X',
      variantLabel: 'Trắng',
    })).toBe('QBX-MOU-LOG-GPROX-WHT');

    expect(generateQubixSku({
      categorySlug: 'tui-chong-soc-laptop',
      brandName: 'Tomtoc',
      productName: 'Túi chống sốc Tomtoc A13',
      variantLabel: '14 inch - Xám',
    })).toBe('QBX-ACC-TMT-A13-14IN-GRY');
  });

  it('merges standard spec template without losing existing values and normalizes category display labels', () => {
    const merged = mergeSpecTemplate(
      [
        { id: '1', name: 'dung lượng ram', value: '16GB' },
        { id: '2', name: 'Bảo hành', value: '24 tháng' },
      ],
      'laptop'
    );
    expect(merged.find((s) => s.name === 'Dung lượng RAM')?.value).toBe('16GB');
    expect(merged.find((s) => s.name === 'CPU')?.value).toBe('');
    expect(merged.find((s) => s.name === 'Bảo hành')?.value).toBe('24 tháng');

    expect(normalizeCategoryLabel('laptop gaming')).toBe('Laptop Gaming');
    expect(normalizeCategoryLabel('Laptop văn phòng')).toBe('Laptop Văn phòng');
    expect(normalizeCategoryLabel('Bàn phím cơ')).toBe('Bàn phím Cơ');
    expect(normalizeCategoryLabel('Bàn phím thường')).toBe('Bàn phím Thường');
    expect(normalizeCategoryLabel('Chuột gaming')).toBe('Chuột Gaming');
    expect(normalizeCategoryLabel('Chuột văn phòng')).toBe('Chuột Văn phòng');
    expect(hasColorKeywordInName('Bàn phím cơ AULA F75 Đen')).toBe(true);
    expect(hasColorKeywordInName('Bàn phím cơ AULA F75')).toBe(false);
    expect(detectCategoryMismatch('Chuột không dây Rapoo MT760', 'laptop')).toContain('nhóm Chuột');
    expect(detectCategoryMismatch('Chuột không dây Rapoo MT760', 'mouse')).toBe('');
    expect(detectCategoryMismatch('Lót chuột Gaming XL', 'accessory')).toBe('');
  });

  it('validates SKU format and blocks list price <= promo price', () => {
    expect(validateVariantFields({ sku: 'QBX-LAP-LEN-LOQ15-BLK', price: 21990000, promoPrice: 19990000 }).isValid).toBe(true);
    expect(validateVariantFields({ sku: 'QBX ĐEN', price: 21990000, promoPrice: '' }).sku).toBeTruthy();
    expect(validateVariantFields({ sku: 'QBX-LAP-LEN-LOQ15-BLK', price: 0, promoPrice: '' }).price).toBeTruthy();
    expect(validateVariantFields({ sku: 'QBX-LAP-LEN-LOQ15-BLK', price: 15000000, promoPrice: 15000000 }).promoPrice).toBeTruthy();
  });
});

describe('Admin ProductEditor inline validation & standard guidance', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('blocks saving and shows inline red error when promoPrice >= price (giá gốc <= giá khuyến mãi)', async () => {
    const product = {
      id: 10,
      name: 'Bàn phím cơ AULA F75 Đen',
      categoryId: 2,
      brandId: 3,
      status: 'ACTIVE',
      description: '',
      sortOrder: 0,
      specs: [{ name: 'Layout', value: '75%' }],
      images: [],
      attributes: [
        {
          id: 1,
          code: 'color',
          name: 'Màu sắc',
          displayType: 'COLOR',
          values: [
            { id: 11, value: 'Đen', active: true, colorHex: '#111111', images: [] },
            { id: 12, value: 'Trắng', active: true, colorHex: '#ffffff', images: [] },
          ],
        },
      ],
      variants: [
        { id: 101, sku: 'QBX-KBD-AUL-F75-BLK', name: 'Đen', attributeValueIds: [11], price: 1490000, promoPrice: 1190000, stock: 10, status: 'ACTIVE' },
        { id: 102, sku: 'QBX-KBD-AUL-F75-WHT', name: 'Trắng', attributeValueIds: [12], price: 1490000, promoPrice: null, stock: 5, status: 'ACTIVE' },
      ],
    };

    api.admin.product.mockResolvedValue(product);
    api.admin.categories.mockResolvedValue([
      { id: 2, name: 'Bàn phím', slug: 'ban-phim', children: [] },
    ]);
    api.admin.brands.mockResolvedValue([
      { id: 3, name: 'AULA', status: 'ACTIVE' },
    ]);

    render(<ProductEditor productId={10} onClose={vi.fn()} onCreated={vi.fn()} onChanged={vi.fn()} />);

    // Cảnh báo nhẹ khi sản phẩm >= 2 biến thể nhưng tên chính vẫn chứa từ màu sắc ("Đen")
    expect(await screen.findByText(/tên chính vẫn chứa từ khóa màu sắc/i)).toBeTruthy();

    // Chuyển sang tab Phiên bản SKU -> không hiển thị hộp thông báo quy chuẩn xanh
    fireEvent.click(screen.getByRole('tab', { name: /Phiên bản SKU/ }));
    expect(screen.queryByText(/Quy chuẩn/i)).toBeNull();

    // Mở sửa biến thể đầu tiên và nhập giá khuyến mãi >= giá niêm yết
    fireEvent.click(screen.getAllByRole('button', { name: 'Chỉnh sửa' })[0]);
    fireEvent.change(document.getElementById('variant-101-promo'), { target: { value: '1500000' } });

    expect(await screen.findByText(/Giá gốc \(niêm yết\) phải lớn hơn giá khuyến mãi/i)).toBeTruthy();

    const saveBtn = screen.getByTitle('Lưu sản phẩm');
    expect(saveBtn.disabled).toBe(true);
    fireEvent.submit(document.getElementById('admin-product-form'));

    await waitFor(() => {
      expect(api.admin.updateProduct).not.toHaveBeenCalled();
      expect(api.admin.updateVariant).not.toHaveBeenCalled();
    });
  });
});
