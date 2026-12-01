import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import Listing from '../pages/Listing.jsx';

const mocks = vi.hoisted(() => ({
  productGroups: vi.fn(),
  products: vi.fn(),
  brands: vi.fn(),
}));

vi.mock('../api/index.js', () => ({
  api: {
    home: { productGroups: mocks.productGroups },
    catalog: { products: mocks.products, brands: mocks.brands },
  },
}));

vi.mock('../context/CatalogContext.jsx', () => ({
  useCatalog: () => ({ categories: [] }),
}));

vi.mock('../context/CartContext.jsx', () => ({
  useCart: () => ({ add: vi.fn() }),
}));

describe('product-group listing', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('shows only products from the requested group instead of the full catalog', async () => {
    mocks.productGroups.mockResolvedValue([{
      id: 13,
      title: 'Gaming gear',
      products: [{
        id: 46,
        slug: 'group-keyboard',
        name: 'Bàn phím trong nhóm',
        categorySlug: 'ban-phim',
        thumbnailUrl: null,
        minPrice: 1000000,
        minListPrice: null,
        inStock: true,
        variants: [],
      }],
    }]);
    mocks.products.mockResolvedValue({
      content: [{ slug: 'unrelated-product', name: 'Sản phẩm ngoài nhóm' }],
      totalPages: 1,
      totalElements: 1,
    });

    render(
      <MemoryRouter initialEntries={['/san-pham?group=13']}>
        <Listing />
      </MemoryRouter>
    );

    expect(await screen.findByText('Bàn phím trong nhóm')).toBeTruthy();
    expect(screen.getByText('1 sản phẩm trong nhóm')).toBeTruthy();
    expect(screen.queryByText('Sản phẩm ngoài nhóm')).toBeNull();
    expect(mocks.products).not.toHaveBeenCalled();
  });
});
