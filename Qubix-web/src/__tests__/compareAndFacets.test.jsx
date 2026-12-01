import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CompareProvider, useCompare } from '../context/CompareContext.jsx';
import CompareBar from '../components/product/CompareBar.jsx';
import ComparePage from '../pages/Compare.jsx';
import Listing from '../pages/Listing.jsx';

function CompareTrigger({ product }) {
  const { toggleCompare } = useCompare();
  return (
    <button type="button" onClick={() => toggleCompare(product)}>
      + So sánh {product.name}
    </button>
  );
}

const mocks = vi.hoisted(() => ({
  products: vi.fn(),
  brands: vi.fn(),
  facets: vi.fn(),
  compare: vi.fn(),
  addCart: vi.fn(),
}));

vi.mock('../api/index.js', () => ({
  USE_MOCK: false,
  api: {
    catalog: {
      products: (...args) => mocks.products(...args),
      brands: (...args) => mocks.brands(...args),
      facets: (...args) => mocks.facets(...args),
      compare: (...args) => mocks.compare(...args),
    },
    home: { productGroups: vi.fn().mockResolvedValue([]) },
  },
  tokenStore: { get: () => null, clear: vi.fn() },
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({
    categories: [
      { id: 1, name: 'Laptop', slug: 'laptop', children: [] },
      { id: 2, name: 'Chuột', slug: 'chuot', children: [] },
    ],
    find: (slug) =>
      slug === 'laptop'
        ? { name: 'Laptop', slug: 'laptop' }
        : slug === 'chuot'
        ? { name: 'Chuột', slug: 'chuot' }
        : null,
  }),
}));

vi.mock('../context/CartContext.jsx', () => ({
  useCart: () => ({ add: mocks.addCart, setSelected: vi.fn() }),
}));

vi.mock('../context/ToastContext.jsx', () => ({
  useToast: () => vi.fn(),
}));

describe('CellphoneS-style Multi-Category Compare & Dynamic Spec Facets', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(cleanup);

  it('locks comparison to same root category and prompts confirmation when switching categories', async () => {
    const mouse = {
      id: 1,
      slug: 'chuot-g-pro',
      name: 'Chuột G Pro X',
      brandName: 'Logitech',
      categorySlug: 'chuot',
      minPrice: 2500000,
      inStock: true,
      variants: [{ id: 11, price: 2500000, stock: 5 }],
    };
    const laptop = {
      id: 2,
      slug: 'macbook-air-m3',
      name: 'MacBook Air M3',
      brandName: 'Apple',
      categorySlug: 'laptop',
      minPrice: 27990000,
      inStock: true,
      variants: [{ id: 22, price: 27990000, stock: 3 }],
    };

    render(
      <MemoryRouter>
        <CompareProvider>
          <CompareTrigger product={mouse} />
          <CompareTrigger product={laptop} />
          <CompareBar />
        </CompareProvider>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: '+ So sánh Chuột G Pro X' }));
    expect(await screen.findByText('So sánh ngay (1)')).toBeTruthy();

    // Bấm + So sánh sang sản phẩm thuộc danh mục Laptop -> bật hộp thoại xác nhận đổi danh mục
    fireEvent.click(screen.getByRole('button', { name: '+ So sánh MacBook Air M3' }));
    expect(await screen.findByText(/Danh sách đang so sánh/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Xóa & chuyển danh mục/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Xóa MacBook Air M3 khỏi so sánh' })).toBeTruthy());
  });

  it('renders dynamic union spec table on /so-sanh and filters identical rows with "Chỉ hiện điểm khác biệt"', async () => {
    mocks.compare.mockResolvedValue([
      {
        id: 1,
        slug: 'lap-a',
        name: 'Laptop Qubix A',
        brandName: 'Qubix',
        categorySlug: 'laptop',
        minPrice: 20000000,
        inStock: true,
        ratingAvg: 4.8,
        reviewCount: 12,
        variants: [{ id: 101, status: 'ACTIVE', stock: 4, price: 20000000 }],
        specs: [
          { name: 'CPU', value: 'Core i5-13420H' },
          { name: 'RAM', value: '16GB DDR5' },
          { name: 'Pin', value: '56Wh' },
        ],
        attributes: [],
      },
      {
        id: 2,
        slug: 'lap-b',
        name: 'Laptop Qubix B',
        brandName: 'Qubix',
        categorySlug: 'laptop',
        minPrice: 26000000,
        inStock: true,
        ratingAvg: 4.9,
        reviewCount: 8,
        variants: [{ id: 102, status: 'ACTIVE', stock: 2, price: 26000000 }],
        specs: [
          { name: 'CPU', value: 'Core i7-13700H' },
          { name: 'RAM', value: '16GB DDR5' },
          { name: 'VGA', value: 'RTX 4060 8GB' },
        ],
        attributes: [],
      },
    ]);

    render(
      <MemoryRouter initialEntries={['/so-sanh?slugs=lap-a,lap-b']}>
        <CompareProvider>
          <Routes>
            <Route path="/so-sanh" element={<ComparePage />} />
          </Routes>
        </CompareProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Core i5-13420H')).toBeTruthy();
    expect(screen.getByText('RTX 4060 8GB')).toBeTruthy();
    // Dòng RAM giống nhau xuất hiện ban đầu
    expect(screen.getByText('RAM')).toBeTruthy();

    // Bật "Chỉ hiện điểm khác biệt" -> ẩn dòng RAM giống nhau, giữ lại CPU / Pin / VGA khác nhau
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect(screen.queryByText('RAM')).toBeNull());
    expect(screen.getByText('CPU')).toBeTruthy();
    expect(screen.getByText('VGA')).toBeTruthy();
  });

  it('loads dynamic category facets on Listing, applies spec filter chips and supports clear all', async () => {
    mocks.brands.mockResolvedValue([{ id: 1, name: 'Qubix', slug: 'qubix', productCount: 2 }]);
    mocks.facets.mockResolvedValue([
      { name: 'RAM', values: ['16GB DDR5', '32GB DDR5'] },
      { name: 'CPU', values: ['Core i5', 'Core i7'] },
    ]);
    mocks.products.mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
    });

    render(
      <MemoryRouter initialEntries={['/danh-muc/laptop']}>
        <CompareProvider>
          <Listing category={{ id: 1, name: 'Laptop', slug: 'laptop' }} />
        </CompareProvider>
      </MemoryRouter>
    );

    const ramSelect = await screen.findByLabelText('Lọc theo RAM');
    fireEvent.change(ramSelect, { target: { value: '16GB DDR5' } });

    expect(await screen.findByText('RAM: 16GB DDR5')).toBeTruthy();
    await waitFor(() =>
      expect(mocks.products).toHaveBeenLastCalledWith(
        expect.objectContaining({ spec: ['RAM:16GB DDR5'] })
      )
    );

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ chọn tất cả' }));
    await waitFor(() => expect(screen.queryByText('RAM: 16GB DDR5')).toBeNull());
  });

  it('hides category-specific spec facets on the All Products page when no category is selected', async () => {
    mocks.brands.mockResolvedValue([{ id: 1, name: 'Qubix', slug: 'qubix', productCount: 5 }]);
    mocks.products.mockResolvedValue({
      content: [],
      totalElements: 0,
      totalPages: 0,
    });

    render(
      <MemoryRouter initialEntries={['/san-pham']}>
        <CompareProvider>
          <Listing category={null} />
        </CompareProvider>
      </MemoryRouter>
    );

    await waitFor(() => expect(mocks.products).toHaveBeenCalled());
    expect(mocks.facets).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Bộ lọc thông số kỹ thuật')).toBeNull();
  });
});
