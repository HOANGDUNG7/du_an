import { describe, expect, it } from 'vitest';
import { storefrontCategories } from '../lib/storefrontCategories.js';
import { isNewMegaProduct } from '../components/layout/Navigation.jsx';

describe('storefront category focus', () => {
  it('keeps only the laptop, keyboard, mouse, and laptop-accessory taxonomy', () => {
    const categories = storefrontCategories([
      {
        id: 1,
        name: 'Laptop',
        slug: 'lap-top',
        children: [
          { name: 'Laptop văn phòng', slug: 'laptop-van-phong' },
          { name: 'Laptop gaming', slug: 'laptop-gaming' },
          { name: 'Laptop đồ họa', slug: 'laptop-do-hoa' },
          { name: 'Màn hình', slug: 'man-hinh' },
        ],
      },
      {
        id: 2,
        name: 'Bàn phím',
        slug: 'ban-phim',
        children: [
          { name: 'Bàn phím cơ', slug: 'ban-phim-co' },
          { name: 'Bàn phím thường', slug: 'ban-phim-thuong' },
        ],
      },
      { id: 3, name: 'Chuột', slug: 'chuot', children: [{ name: 'Chuột gaming', slug: 'chuot-gaming' }] },
      {
        id: 4,
        name: 'Phụ kiện',
        slug: 'phu-kien',
        children: [
          { name: 'Lót chuột', slug: 'lot-chuot' },
          { name: 'Túi chống sốc laptop', slug: 'tui-chong-soc-laptop' },
          { name: 'Balo laptop', slug: 'balo-laptop' },
          { name: 'Đèn bàn', slug: 'den-ban' },
        ],
      },
      { id: 5, name: 'Góc làm việc', slug: 'goc-lam-viec', children: [] },
    ]);

    expect(categories.map(({ name }) => name)).toEqual(['Laptop', 'Bàn phím', 'Chuột', 'Phụ kiện']);
    expect(categories[0].children.map(({ slug }) => slug)).toEqual(['laptop-van-phong', 'laptop-gaming', 'laptop-do-hoa']);
    expect(categories[3].children.map(({ slug }) => slug)).toEqual(['lot-chuot', 'tui-chong-soc-laptop', 'balo-laptop']);
  });

  it('includes newly created custom categories and subcategories from admin', () => {
    const categories = storefrontCategories([
      {
        id: 1,
        name: 'Laptop',
        slug: 'lap-top',
        children: [
          { name: 'Laptop gaming', slug: 'laptop-gaming' },
          { name: 'Laptop AI', slug: 'laptop-ai' },
        ],
      },
      {
        id: 6,
        name: 'Tai nghe',
        slug: 'tai-nghe',
        children: [{ name: 'Tai nghe không dây', slug: 'tai-nghe-khong-day' }],
      },
    ]);

    expect(categories.map(({ name }) => name)).toEqual(['Laptop', 'Tai nghe']);
    expect(categories[0].children.map(({ slug }) => slug)).toEqual(['laptop-gaming', 'laptop-ai']);
    expect(categories[1].children.map(({ slug }) => slug)).toEqual(['tai-nghe-khong-day']);
  });

  it('computes Mega Menu "Mới" badge strictly from createdAt within the last 30 days', () => {
    const now = Date.parse('2026-11-24T12:00:00.000Z');
    const within7Days = '2026-11-17T12:00:00.000Z';
    const exactly30Days = '2026-10-25T12:00:00.000Z';
    const olderThan30Days = '2026-10-10T12:00:00.000Z';

    expect(isNewMegaProduct(within7Days, now)).toBe(true);
    expect(isNewMegaProduct(exactly30Days, now)).toBe(true);
    expect(isNewMegaProduct(olderThan30Days, now)).toBe(false);
    expect(isNewMegaProduct(null, now)).toBe(false);
  });
});
