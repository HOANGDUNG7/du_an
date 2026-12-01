// Nội dung banner đầu trang. Đây là nội dung quảng bá do cửa hàng quyết định, nên để ở frontend;
// nếu sau này muốn quản trị từ backend, thay bằng GET /api/banners.
export const HERO_SLIDES = [
  {
    id: 'laptop',
    tint: '#f1fafb',
    eyebrow: 'Laptop',
    title: 'Tìm chiếc laptop phù hợp',
    subtitle: 'Chọn máy cho học tập, công việc và giải trí',
    meta: 'Khám phá các dòng laptop đang bán',
    to: '/danh-muc/lap-top',
    art: 'laptop',
  },
  {
    id: 'keyboards',
    tint: '#f1fafb',
    eyebrow: 'Bàn phím',
    title: 'Chọn bàn phím theo nhu cầu',
    subtitle: 'Từ bàn phím cơ đến bàn phím thường',
    meta: '',
    to: '/danh-muc/ban-phim',
    art: 'keyboard',
  },
  {
    id: 'mouse',
    tint: '#fff4ea',
    eyebrow: 'Chuột',
    title: 'Chuột gaming và văn phòng',
    subtitle: 'Tìm lựa chọn phù hợp cho công việc và giải trí',
    meta: '',
    to: '/danh-muc/chuot',
    art: 'mouse',
  },
];
