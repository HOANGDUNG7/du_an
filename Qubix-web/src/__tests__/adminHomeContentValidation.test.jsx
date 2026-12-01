import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminHomeContent from '../pages/AdminHomeContent.jsx';

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  groups: vi.fn(),
  layoutList: vi.fn(),
}));

vi.mock('../api/index.js', () => ({
  api: {
    admin: {
      homeContent: {
        list: mocks.list,
        create: mocks.create,
        update: vi.fn(),
        remove: vi.fn(),
      },
      homeProductGroups: { list: mocks.groups },
      homeLayout: { list: mocks.layoutList },
    },
  },
}));

describe('admin homepage content validation', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('opens shortcuts from the single-screen layout and shows backend field validation', async () => {
    mocks.list.mockResolvedValue([]);
    mocks.groups.mockResolvedValue([]);
    mocks.layoutList.mockResolvedValue([
      { key: 'CATEGORY_SHORTCUTS', zone: 'CONTENT_TOP', sortOrder: 0, active: true },
    ]);
    mocks.create.mockRejectedValue(Object.assign(
      new Error('Vui lòng kiểm tra lại thông tin.'),
      { fieldErrors: { backgroundColor: 'Màu nền phải có dạng #RRGGBB, ví dụ #f1fafb.' } }
    ));

    render(<AdminHomeContent />);
    fireEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    fireEvent.click(screen.getByRole('button', { name: '＋ Thêm ô danh mục' }));
    fireEvent.change(screen.getByLabelText('Tên / tiêu đề *'), { target: { value: 'Danh mục mới' } });
    fireEvent.change(screen.getByLabelText('Liên kết đích'), { target: { value: 'danh-muc/lap-top' } });
    fireEvent.change(screen.getByLabelText('Màu nền (tùy chọn)'), { target: { value: '#fff' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(await screen.findByText('Màu nền phải có dạng #RRGGBB, ví dụ #f1fafb.')).toBeTruthy();
    expect(screen.getByText('Vui lòng kiểm tra lại thông tin.')).toBeTruthy();
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ targetUrl: '/danh-muc/lap-top' }));

    fireEvent.change(screen.getByLabelText('Màu nền (tùy chọn)'), { target: { value: '#ffffff' } });
    await waitFor(() => {
      expect(screen.queryByText('Màu nền phải có dạng #RRGGBB, ví dụ #f1fafb.')).toBeNull();
    });
  });
});
