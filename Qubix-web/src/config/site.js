// Thông tin cửa hàng dùng chung (dùng làm giá trị dự phòng khi chưa cấu hình trong Quản trị → Cài đặt cửa hàng).
export const SITE = {
  name: 'Qubix',
  tagline: 'Laptop, bàn phím, chuột và phụ kiện',
  contact: {
    hotline: '1900 636 888',
    email: 'cskh@qubix.vn',
    hours: 'Thứ Hai đến Thứ Bảy, 8:30–20:30',
    address: 'TP. Hồ Chí Minh, Việt Nam',
  },
};

// Slug danh mục con → loại hình minh họa sản phẩm.
export const KIND_BY_CATEGORY = {
  'lap-top': 'laptop',
  'laptop-van-phong': 'laptop',
  'laptop-gaming': 'laptop',
  'laptop-do-hoa': 'laptop',
  'ban-phim-co': 'keyboard',
  'ban-phim-thuong': 'keyboard',
  chuot: 'mouse',
  'chuot-gaming': 'mouse',
  'chuot-van-phong': 'mouse',
  'lot-chuot': 'mat',
};
