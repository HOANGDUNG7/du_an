import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CategoryPage from '../pages/Category.jsx';

const mocks = vi.hoisted(() => {
  const phoneCategory = {
    id: 1,
    name: 'Điện thoại',
    slug: 'dien-thoai',
    children: [
      { id: 11, name: 'Xiaomi Series', slug: 'xiaomi-series', parentId: 1 },
      { id: 12, name: 'POCO', slug: 'poco', parentId: 1 },
      { id: 13, name: 'REDMI', slug: 'redmi', parentId: 1 },
    ],
  };
  const laptopCategory = {
    id: 2,
    name: 'Laptop',
    slug: 'lap-top',
    children: [
      { id: 21, name: 'Laptop gaming', slug: 'laptop-gaming', parentId: 2 },
      { id: 22, name: 'Laptop văn phòng', slug: 'laptop-van-phong', parentId: 2 },
    ],
  };
  const keyboardCategory = {
    id: 3,
    name: 'Bàn phím',
    slug: 'ban-phim',
    children: [{ id: 31, name: 'Bàn phím cơ', slug: 'ban-phim-co', parentId: 3 }],
  };
  const mouseCategory = {
    id: 4,
    name: 'Chuột',
    slug: 'chuot',
    children: [{ id: 41, name: 'Chuột gaming', slug: 'chuot-gaming', parentId: 4 }],
  };
  const accessoryCategory = {
    id: 5,
    name: 'Phụ kiện',
    slug: 'phu-kien',
    children: [{ id: 51, name: 'Lót chuột', slug: 'lot-chuot', parentId: 5 }],
  };
  const categories = [phoneCategory, laptopCategory, keyboardCategory, mouseCategory, accessoryCategory];
  return {
    categories,
    find: (slug) => {
      const parent = categories.find((category) => category.slug === slug);
      if (parent) return { ...parent, parent: null };
      for (const category of categories) {
        const child = category.children.find((item) => item.slug === slug);
        if (child) return { ...child, parent: category };
      }
      return null;
    },
    products: vi.fn(),
  };
});

vi.mock('../api/index.js', () => ({
  api: {
    catalog: {
      products: mocks.products,
      brands: vi.fn().mockResolvedValue([]),
    },
  },
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({
    categories: mocks.categories,
    find: mocks.find,
    loading: false,
  }),
}));

vi.mock('../context/CartContext.jsx', () => ({
  useCart: () => ({ add: vi.fn() }),
}));

const phone = (slug, name, categorySlug) => ({
  id: slug,
  slug,
  name,
  categorySlug,
  thumbnailUrl: null,
  minPrice: 10000000,
  minListPrice: null,
  variants: [{ id: slug, stock: 3, colorHex: '#222222' }],
});

describe('category shopping flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.products.mockImplementation(async ({ category }) => ({
      content: category === 'xiaomi-series'
        ? [phone('xiaomi-15', 'Xiaomi 15', category), phone('xiaomi-15-pro', 'Xiaomi 15 Pro', category)]
        : category === 'poco'
          ? [phone('poco-f7', 'POCO F7', category)]
          : category === 'lap-top'
            ? [phone('laptop-one', 'Laptop One', 'laptop-gaming'), phone('laptop-two', 'Laptop Two', 'laptop-van-phong')]
            : category === 'laptop-gaming'
              ? [phone('gaming-one', 'Laptop Gaming One', category)]
            : category === 'ban-phim'
              ? [phone('keyboard-one', 'Bàn phím One', 'ban-phim-co')]
              : category === 'chuot'
                ? [phone('mouse-one', 'Chuột One', 'chuot-gaming')]
                : category === 'phu-kien'
                  ? [phone('accessory-one', 'Phụ kiện One', 'lot-chuot')]
            : [phone('redmi-note', 'REDMI Note', category)],
      totalElements: 0,
      totalPages: 0,
    }));
  });

  afterEach(cleanup);

  it('opens a root category directly as a filtered product list', async () => {
    render(
      <MemoryRouter initialEntries={['/danh-muc/dien-thoai']}>
        <Routes>
          <Route path="/danh-muc/:slug" element={<CategoryPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: 'Bộ lọc' })).toBeTruthy();
    expect(await screen.findByText('REDMI Note')).toBeTruthy();
    expect(mocks.products).toHaveBeenCalledWith(expect.objectContaining({ category: 'dien-thoai', size: 12 }));
  });

  it.each([
    ['lap-top', 'Laptop One'],
    ['ban-phim', 'Bàn phím One'],
    ['chuot', 'Chuột One'],
    ['phu-kien', 'Phụ kiện One'],
  ])('opens root category %s directly as a product listing', async (slug, productName) => {
    render(
      <MemoryRouter initialEntries={[`/danh-muc/${slug}`]}>
        <Routes>
          <Route path="/danh-muc/:slug" element={<CategoryPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(productName)).toBeTruthy();
    expect(mocks.products).toHaveBeenCalledWith(expect.objectContaining({ category: slug, size: 12 }));
  });

  it('opens a child category directly as a filtered product list', async () => {
    render(
      <MemoryRouter initialEntries={['/danh-muc/laptop-gaming']}>
        <Routes>
          <Route path="/danh-muc/:slug" element={<CategoryPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: 'Bộ lọc' })).toBeTruthy();
    expect(await screen.findByText('Laptop Gaming One')).toBeTruthy();
    expect(mocks.products).toHaveBeenCalledWith(expect.objectContaining({ category: 'laptop-gaming', size: 12 }));
  });

  it('switches from a child category to the full root-category listing via “Tất cả Laptop”', async () => {
    render(
      <MemoryRouter initialEntries={['/danh-muc/laptop-gaming']}>
        <Routes>
          <Route path="/danh-muc/:slug" element={<CategoryPage />} />
        </Routes>
      </MemoryRouter>
    );

    const allLaptops = await screen.findByRole('link', { name: 'Tất cả Laptop' });
    expect(allLaptops.getAttribute('href')).toBe('/danh-muc/lap-top');
    fireEvent.click(allLaptops);

    expect(await screen.findByText('Laptop One')).toBeTruthy();
    await waitFor(() => {
      expect(mocks.products).toHaveBeenCalledWith(expect.objectContaining({ category: 'lap-top', size: 12 }));
    });
  });
});
