import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

const mockUpdateProfile = vi.fn().mockResolvedValue({
  id: 1,
  email: 'gg@novatek.vn',
  fullName: 'Nguyễn Minh',
  phone: '0901234567',
  role: 'CUSTOMER',
});
const mockChangePassword = vi.fn().mockResolvedValue({});
const mockCreateReview = vi.fn().mockResolvedValue({
  id: 501,
  orderItemId: 101,
  rating: 5,
  comment: 'Sản phẩm cực kỳ chất lượng, đóng gói cẩn thận!',
  images: [],
  createdAt: '2026-04-20T10:00:00Z',
});

let completedOrderReviewed = false;

vi.mock('../api/index.js', () => ({
  USE_MOCK: false,
  api: {
    config: { get: vi.fn().mockResolvedValue({}) },
    auth: {
      me: vi.fn().mockResolvedValue({
        id: 1,
        email: 'gg@novatek.vn',
        fullName: 'gg',
        phone: '0901234567',
        role: 'CUSTOMER',
      }),
    },
    me: {
      updateProfile: (...args) => mockUpdateProfile(...args),
      changePassword: (...args) => mockChangePassword(...args),
      addresses: {
        list: vi.fn().mockResolvedValue([
          {
            id: 10,
            fullName: 'gg',
            phone: '0901234567',
            province: 'TP. Hồ Chí Minh',
            ward: 'Phường Bến Nghé',
            addressLine: '123 Lê Lợi',
            isDefault: true,
          },
        ]),
        create: vi.fn().mockResolvedValue({ id: 11 }),
        update: vi.fn().mockResolvedValue({ id: 10 }),
        remove: vi.fn().mockResolvedValue({}),
      },
    },
    orders: {
      list: vi.fn().mockImplementation(() =>
        Promise.resolve({
          totalElements: 1,
          totalPages: 1,
          content: [
            {
              code: 'NVT-2026-0001',
              status: 'COMPLETED',
              paymentMethod: 'COD',
              paymentStatus: 'PAID',
              totalAmount: 3290000,
              createdAt: '2026-04-15T08:30:00Z',
              items: [
                {
                  id: 101,
                  productId: 1,
                  productName: 'Bàn phím cơ NovaTek Air75 V2',
                  productSlug: 'novatek-air75-v2',
                  variantId: 201,
                  variantName: 'Màu Đen / Brown Switch',
                  imageUrl: '/images/products/air75.jpg',
                  unitPrice: 3290000,
                  quantity: 1,
                  lineTotal: 3290000,
                  reviewed: completedOrderReviewed,
                  reviewId: completedOrderReviewed ? 501 : null,
                  reviewRating: completedOrderReviewed ? 5 : null,
                  reviewComment: completedOrderReviewed ? 'Sản phẩm cực kỳ chất lượng, đóng gói cẩn thận!' : null,
                  reviewImages: [],
                },
              ],
            },
          ],
        })
      ),
      get: vi.fn().mockResolvedValue({
        code: 'NVT-2026-0001',
        status: 'COMPLETED',
        paymentMethod: 'COD',
        paymentStatus: 'PAID',
        subtotal: 3290000,
        shippingFee: 0,
        discountAmount: 0,
        totalAmount: 3290000,
        createdAt: '2026-04-15T08:30:00Z',
        shippingAddress: {
          fullName: 'gg',
          phone: '0901234567',
          province: 'TP. Hồ Chí Minh',
          ward: 'Phường Bến Nghé',
          addressLine: '123 Lê Lợi',
        },
        statusHistory: [],
        items: [
          {
            id: 101,
            productId: 1,
            productName: 'Bàn phím cơ NovaTek Air75 V2',
            productSlug: 'novatek-air75-v2',
            variantId: 201,
            variantName: 'Màu Đen / Brown Switch',
            imageUrl: '/images/products/air75.jpg',
            unitPrice: 3290000,
            quantity: 1,
            lineTotal: 3290000,
            reviewed: false,
          },
        ],
      }),
    },
    reviews: {
      pending: vi.fn().mockImplementation(() =>
        Promise.resolve(
          completedOrderReviewed
            ? []
            : [
                {
                  orderItemId: 101,
                  orderCode: 'NVT-2026-0001',
                  orderCompletedAt: '2026-04-15T08:30:00Z',
                  productId: 1,
                  productName: 'Bàn phím cơ NovaTek Air75 V2',
                  productSlug: 'novatek-air75-v2',
                  variantName: 'Màu Đen / Brown Switch',
                  imageUrl: '/images/products/air75.jpg',
                  unitPrice: 3290000,
                  quantity: 1,
                },
              ]
        )
      ),
      mine: vi.fn().mockImplementation(() =>
        Promise.resolve(
          completedOrderReviewed
            ? [
                {
                  id: 501,
                  orderItemId: 101,
                  orderCode: 'NVT-2026-0001',
                  productId: 1,
                  productName: 'Bàn phím cơ NovaTek Air75 V2',
                  productSlug: 'novatek-air75-v2',
                  productImageUrl: '/images/products/air75.jpg',
                  authorName: 'gg',
                  variantName: 'Màu Đen / Brown Switch',
                  rating: 5,
                  comment: 'Sản phẩm cực kỳ chất lượng, đóng gói cẩn thận!',
                  images: [],
                  verifiedPurchase: true,
                  createdAt: '2026-04-20T10:00:00Z',
                },
              ]
            : []
        )
      ),
      create: (...args) => {
        completedOrderReviewed = true;
        return mockCreateReview(...args);
      },
      byProduct: vi.fn().mockResolvedValue({
        summary: {
          averageRating: 4.9,
          totalReviews: 12,
          starCounts: { 5: 11, 4: 1, 3: 0, 2: 0, 1: 0 },
          withCommentCount: 12,
          withImagesCount: 4,
        },
        reviews: {
          content: [],
          totalPages: 1,
          totalElements: 0,
          page: 0,
          size: 5,
        },
      }),
    },
    cart: {
      get: vi.fn().mockResolvedValue({ items: [] }),
    },
    catalog: {
      categories: vi.fn().mockResolvedValue([]),
      brands: vi.fn().mockResolvedValue([]),
      products: vi.fn().mockResolvedValue({ content: [], totalPages: 0, totalElements: 0 }),
    },
  },
  tokenStore: { get: () => 'fake-jwt-token', clear: vi.fn() },
}));

describe('Account sections and E-commerce Product Reviews', () => {
  beforeEach(() => {
    completedOrderReviewed = false;
    mockUpdateProfile.mockClear();
    mockChangePassword.mockClear();
    mockCreateReview.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the Profile page on /tai-khoan with stats and allows saving profile info', async () => {
    window.history.replaceState({}, '', '/tai-khoan');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeTruthy();
    expect(screen.getByText('Đơn hàng đã đặt')).toBeTruthy();
    expect(screen.getByText('Chờ đánh giá')).toBeTruthy();

    const nameInput = screen.getByLabelText(/Họ và tên/i);
    fireEvent.change(nameInput, { target: { value: 'Nguyễn Minh' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    await waitFor(() => {
      expect(mockUpdateProfile).toHaveBeenCalledWith({
        fullName: 'Nguyễn Minh',
        phone: '0901234567',
      });
    });
  });

  it('renders Address Book (/tai-khoan/dia-chi), Change Password (/tai-khoan/mat-khau), and Order History (/tai-khoan/don-hang)', async () => {
    window.history.replaceState({}, '', '/tai-khoan/dia-chi');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Sổ địa chỉ nhận hàng' })).toBeTruthy();
    expect(await screen.findByText(/123 Lê Lợi/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Đổi mật khẩu' }));
    expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu' })).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: 'Đơn hàng' }));
    expect(await screen.findByRole('heading', { name: 'Đơn hàng của tôi' })).toBeTruthy();
    expect(await screen.findByText('#NVT-2026-0001')).toBeTruthy();
    expect(screen.getByRole('button', { name: /★ Đánh giá/i })).toBeTruthy();
  });

  it('allows submitting a verified product review from a COMPLETED order item', async () => {
    window.history.replaceState({}, '', '/tai-khoan/don-hang');
    render(<App />);

    const reviewBtn = await screen.findByRole('button', { name: /★ Đánh giá/i });
    fireEvent.click(reviewBtn);

    expect(await screen.findByRole('heading', { name: 'Đánh giá sản phẩm' })).toBeTruthy();
    const textarea = screen.getByLabelText('Nhận xét chi tiết');
    fireEvent.change(textarea, {
      target: { value: 'Sản phẩm cực kỳ chất lượng, đóng gói cẩn thận!' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành đánh giá' }));

    await waitFor(() => {
      expect(mockCreateReview).toHaveBeenCalledWith({
        orderItemId: 101,
        rating: 5,
        comment: 'Sản phẩm cực kỳ chất lượng, đóng gói cẩn thận!',
        images: [],
      });
    });

    expect(await screen.findByText('✓ Đã đánh giá')).toBeTruthy();
  });
});
