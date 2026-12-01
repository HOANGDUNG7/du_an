import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

vi.mock('../api/index.js', () => ({
  USE_MOCK: false,
  api: {
    config: { get: vi.fn().mockResolvedValue({}) },
    catalog: {
      categories: vi.fn().mockResolvedValue([]),
      brands: vi.fn().mockResolvedValue([]),
      products: vi.fn().mockResolvedValue({ content: [], totalPages: 0, totalElements: 0 }),
    },
  },
  tokenStore: { get: () => null, clear: vi.fn() },
}));

describe('application routes', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/admin');
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the admin sign-in screen on a direct /admin visit', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị' })).toBeTruthy();
  });

  it('preserves the protected account URL when redirecting to sign-in', async () => {
    window.history.replaceState({}, '', '/tai-khoan/don-hang');
    render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/dang-nhap');
    });
    expect(new URLSearchParams(window.location.search).get('redirect')).toBe('/tai-khoan/don-hang');
  });

  it('reads and updates search parameters on the product listing route', async () => {
    window.history.replaceState({}, '', '/san-pham?q=desk');
    render(<App />);

    expect(await screen.findByText('Kết quả cho “desk”')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Xóa bộ lọc và tìm kiếm' }));

    await waitFor(() => {
      expect(window.location.pathname).toBe('/san-pham');
      expect(window.location.search).toBe('');
    });
  });

  it('hides mock Google/Facebook OAuth buttons on login and register pages and validates VN phone', async () => {
    window.history.replaceState({}, '', '/dang-nhap');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Đăng nhập' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Google/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Facebook/i })).toBeNull();

    cleanup();
    window.history.replaceState({}, '', '/dang-ky');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tạo tài khoản' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Google/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Facebook/i })).toBeNull();

    fireEvent.change(screen.getByLabelText('Họ tên'), { target: { value: 'Nguyễn Văn A' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@qubix.vn' } });
    fireEvent.change(screen.getByLabelText('Số điện thoại (không bắt buộc)'), { target: { value: '+84912345678' } });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'MatKhau123' } });
    fireEvent.change(screen.getByLabelText('Nhập lại mật khẩu'), { target: { value: 'MatKhau123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký' }));

    expect(await screen.findByText(/Số điện thoại Việt Nam phải gồm 10 chữ số/i)).toBeTruthy();
  });
});
