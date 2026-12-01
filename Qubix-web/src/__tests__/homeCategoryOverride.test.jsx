import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Home from '../pages/Home.jsx';
import { resolveCategoryStudioKind } from '../components/art/CategoryStudioArt.jsx';

const mocks = vi.hoisted(() => ({
  categories: [],
  content: vi.fn(),
  productGroups: vi.fn(),
  layout: vi.fn(),
  products: vi.fn(),
}));

vi.mock('../api/index.js', () => ({
  api: {
    home: {
      content: mocks.content,
      productGroups: mocks.productGroups,
      layout: mocks.layout,
    },
    catalog: { products: mocks.products },
  },
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({ categories: mocks.categories }),
}));

describe('homepage category product overrides', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.categories = [
      { id: 7, name: 'Laptop', slug: 'laptop' },
      { id: 8, name: 'Bàn phím', slug: 'ban-phim' },
    ];
    mocks.content.mockResolvedValue([]);
    mocks.productGroups.mockResolvedValue([{
      id: 12,
      title: 'Laptop',
      categoryId: 7,
      viewAllUrl: '/san-pham',
      products: [{
        id: 45,
        slug: 'selected-laptop',
        name: 'Laptop được chọn',
        categorySlug: 'laptop',
        thumbnailUrl: null,
        minPrice: 1000000,
        minListPrice: null,
        inStock: true,
        variants: [{ id: 1, stock: 5, colorHex: '#ffffff' }],
      }],
    }]);
    mocks.layout.mockResolvedValue([{
      key: 'CATEGORY_PRODUCTS',
      zone: 'CONTENT_BOTTOM',
      sortOrder: 0,
      active: true,
    }]);
  });

  afterEach(cleanup);

  it('uses the selected products in their category frame instead of fetching the automatic list', async () => {
    render(<MemoryRouter><Home /></MemoryRouter>);

    expect(await screen.findByText('Laptop được chọn')).toBeTruthy();
    expect(mocks.products.mock.calls.some(([params]) => params.category === 'laptop')).toBe(false);
    expect(screen.getByRole('link', { name: /Tất cả sản phẩm/ }).getAttribute('href')).toBe('/danh-muc/laptop?view=all');
  });

  it('does not render automatic category frames when no manual group is configured', async () => {
    mocks.productGroups.mockResolvedValue([]);
    mocks.layout.mockResolvedValue([
      { key: 'CATEGORY_PRODUCTS', zone: 'CONTENT_BOTTOM', sortOrder: 0, active: true },
      { key: 'NEW_PRODUCTS', zone: 'CONTENT_BOTTOM', sortOrder: 1, active: true },
    ]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Laptop' })).toBeNull());
    expect(screen.queryByRole('heading', { name: 'Mới về' })).toBeNull();
    expect(mocks.products.mock.calls.some(([params]) => params.category)).toBe(false);
    expect(mocks.products.mock.calls.some(([params]) => params.sort === 'newest')).toBe(false);
  });

  it('adds an all-products card to dynamic groups and follows their view-all URL', async () => {
    mocks.productGroups.mockResolvedValue([{
      id: 13,
      title: 'Bàn phím',
      viewAllUrl: '/danh-muc/ban-phim',
      products: [{
        id: 46,
        slug: 'selected-keyboard',
        name: 'Bàn phím được chọn',
        categorySlug: 'ban-phim',
        thumbnailUrl: null,
        minPrice: 1000000,
        minListPrice: null,
        inStock: true,
        variants: [{ id: 2, stock: 5, colorHex: '#ffffff' }],
      }],
    }]);
    mocks.layout.mockResolvedValue([{
      key: 'PRODUCT_GROUP_13',
      zone: 'CONTENT_TOP',
      sortOrder: 0,
      active: true,
    }]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    expect(await screen.findByText('Bàn phím được chọn')).toBeTruthy();
    const allProductsCard = screen.getByRole('link', { name: /Tất cả sản phẩm/ });
    expect(allProductsCard.getAttribute('href')).toBe('/danh-muc/ban-phim?view=all');
    expect(allProductsCard.closest('.product-grid').lastElementChild).toBe(allProductsCard);
  });

  it('replaces a generic all-products URL with the matching category listing', async () => {
    mocks.productGroups.mockResolvedValue([{
      id: 13,
      title: 'Bàn phím',
      viewAllUrl: '/san-pham',
      products: [{
        id: 46,
        slug: 'selected-keyboard',
        name: 'Bàn phím được chọn',
        categorySlug: 'ban-phim',
        thumbnailUrl: null,
        minPrice: 1000000,
        minListPrice: null,
        inStock: true,
        variants: [{ id: 2, stock: 5, colorHex: '#ffffff' }],
      }],
    }]);
    mocks.layout.mockResolvedValue([{
      key: 'PRODUCT_GROUP_13',
      zone: 'CONTENT_TOP',
      sortOrder: 0,
      active: true,
    }]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    const allProductsCard = await screen.findByRole('link', { name: /Tất cả sản phẩm/ });
    expect(allProductsCard.getAttribute('href')).toBe('/danh-muc/ban-phim?view=all');
  });

  it('uses a group-specific listing URL when a group has no matching category', async () => {
    mocks.productGroups.mockResolvedValue([{
      id: 13,
      title: 'Gaming gear',
      products: [{
        id: 46,
        slug: 'selected-keyboard',
        name: 'Bàn phím được chọn',
        categorySlug: 'ban-phim',
        thumbnailUrl: null,
        minPrice: 1000000,
        minListPrice: null,
        inStock: true,
        variants: [{ id: 2, stock: 5, colorHex: '#ffffff' }],
      }],
    }]);
    mocks.layout.mockResolvedValue([{
      key: 'PRODUCT_GROUP_13',
      zone: 'CONTENT_TOP',
      sortOrder: 0,
      active: true,
    }]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    const allProductsCard = await screen.findByRole('link', { name: /Tất cả sản phẩm/ });
    expect(allProductsCard.getAttribute('href')).toBe('/san-pham?group=13');
  });

  it('filters workspace content and features the laptop category first', async () => {
    mocks.content.mockResolvedValue([
      { id: 1, type: 'HERO', title: 'Phối góc làm việc', targetUrl: '/phoi-goc-lam-viec', artKind: 'scene' },
      { id: 2, type: 'HERO', title: 'Bàn phím cơ', targetUrl: '/san-pham/keyboard', artKind: 'keyboard' },
      { id: 3, type: 'PROMO', title: 'Đèn bàn', targetUrl: '/danh-muc/den-ban', artKind: 'lamp' },
      { id: 4, type: 'SHORTCUT', title: 'Laptop', targetUrl: '/danh-muc/laptop' },
      { id: 5, type: 'SHORTCUT', title: 'Phối góc làm việc', targetUrl: '/phoi-goc-lam-viec', artKind: 'builder' },
      { id: 6, type: 'SHORTCUT', title: 'Túi chống sốc', targetUrl: '/danh-muc/phu-kien', artKind: 'lamp' },
    ]);
    mocks.categories.push({ id: 9, name: 'Phụ kiện', slug: 'phu-kien' });
    mocks.layout.mockResolvedValue([
      { key: 'HERO_BANNERS', zone: 'CONTENT_TOP', sortOrder: 0, active: true },
      { key: 'CATEGORY_SHORTCUTS', zone: 'CONTENT_TOP', sortOrder: 1, active: true },
      { key: 'PROMO_POSTS', zone: 'CONTENT_TOP', sortOrder: 2, active: true },
    ]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'Tìm chiếc laptop phù hợp' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Laptop' }).getAttribute('href')).toBe('/danh-muc/laptop');
    expect(screen.getByRole('link', { name: 'Túi chống sốc' }).getAttribute('href')).toBe('/danh-muc/phu-kien');
    expect(screen.queryByText('Phối góc làm việc')).toBeNull();
    expect(screen.queryByText('Đèn bàn')).toBeNull();
    expect(screen.queryByRole('link', { name: /phối góc/i })).toBeNull();
  });

  it('renders custom uploaded hero banner images as full-bleed slides', async () => {
    mocks.content.mockResolvedValue([
      {
        id: 10,
        type: 'HERO',
        title: 'Xiaomi Pad 7 Pro',
        subtitle: 'Mới ra mắt',
        description: 'Màn hình 3.2K 144Hz sắc nét',
        imageUrl: '/uploads/banners/pad7-full.jpg',
        targetUrl: '/san-pham/xiaomi-pad-7-pro',
        artKind: 'scene',
      },
    ]);
    mocks.layout.mockResolvedValue([
      { key: 'HERO_BANNERS', zone: 'CONTENT_TOP', sortOrder: 0, active: true },
    ]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    const img = await screen.findByRole('img', { name: 'Xiaomi Pad 7 Pro' });
    const slide = img.closest('.hero-slide');
    expect(slide.classList.contains('has-image')).toBe(true);
    expect(slide.classList.contains('active')).toBe(true);
    expect(img?.getAttribute('src')).toBe('/uploads/banners/pad7-full.jpg');
  });

  it('applies custom bannerWidth and bannerHeight from admin configuration', async () => {
    mocks.content.mockResolvedValue([
      {
        id: 11,
        type: 'HERO',
        title: 'Custom Size Banner',
        imageUrl: '/uploads/banners/custom.jpg',
        targetUrl: '/san-pham',
        bannerWidth: 1280,
        bannerHeight: 520,
      },
    ]);
    mocks.layout.mockResolvedValue([
      { key: 'HERO_BANNERS', zone: 'CONTENT_TOP', sortOrder: 0, active: true },
    ]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    const img = await screen.findByRole('img', { name: 'Custom Size Banner' });
    const hero = img.closest('section.hero');
    expect(hero.style.maxWidth).toBe('1280px');
    expect(hero.style.height).toBe('520px');
  });

  it('maps each storefront category to its dedicated Apple-Store studio illustration', () => {
    expect(resolveCategoryStudioKind({ title: 'Laptop', slug: 'laptop' })).toBe('laptop');
    expect(resolveCategoryStudioKind({ title: 'Bàn phím', slug: 'ban-phim' })).toBe('keyboard');
    expect(resolveCategoryStudioKind({ title: 'Chuột', slug: 'chuot' })).toBe('mouse');
    expect(resolveCategoryStudioKind({ title: 'Lót chuột', slug: 'lot-chuot' })).toBe('mat');
    expect(resolveCategoryStudioKind({ title: 'balo laptop', slug: 'balo-laptop' })).toBe('backpack');
    expect(resolveCategoryStudioKind({ title: 'túi chống sốc', slug: 'tui-chong-soc' })).toBe('sleeve');
    expect(resolveCategoryStudioKind({ title: 'Phụ kiện', slug: 'phu-kien' })).toBe('accessories');
  });

  it('renders the 4 trust commitment cards with descriptions in BENEFITS', async () => {
    mocks.layout.mockResolvedValue([
      { key: 'BENEFITS', zone: 'CONTENT_BOTTOM', sortOrder: 0, active: true },
    ]);

    render(<MemoryRouter><Home /></MemoryRouter>);

    expect(await screen.findByRole('heading', { name: 'Vì sao mua sắm tại Qubix' })).toBeTruthy();
    expect(screen.getByText('Hàng chính hãng 100%')).toBeTruthy();
    expect(screen.getByText(/Nguyên seal, đầy đủ hóa đơn VAT/)).toBeTruthy();
    expect(screen.getByText('Bảo hành uy tín')).toBeTruthy();
    expect(screen.getByText(/Hỗ trợ 1 đổi 1 trong 15 ngày/)).toBeTruthy();
    expect(screen.getByText('Giao hàng toàn quốc')).toBeTruthy();
    expect(screen.getByText(/Miễn phí vận chuyển cho đơn từ/)).toBeTruthy();
    expect(screen.getByText('Hỗ trợ kỹ thuật tận tâm')).toBeTruthy();
    expect(screen.getByText(/Tư vấn cấu hình, cài đặt phần mềm và vệ sinh máy miễn phí/)).toBeTruthy();
  });
});
