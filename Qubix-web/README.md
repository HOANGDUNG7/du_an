# Qubix Web (React + Vite)

Giao diện thương mại điện tử **Qubix** chuyên kinh doanh **Laptop, Bàn phím, Chuột và Phụ kiện công nghệ**, tích hợp trọn bộ **Cửa hàng khách hàng (Storefront)** và **Khu vực Quản trị (Admin)** trong một ứng dụng SPA hiện đại.

**Ngăn xếp công nghệ:** React 18 · Vite 6 · React Router v6 (Code-splitting với `React.lazy`) · Vitest + React Testing Library.

---

## 1. Tính năng nổi bật

### Cửa hàng khách hàng (Storefront)
- **Trang chủ & Điều hướng:** Banner chiến dịch, nhóm sản phẩm động cấu hình từ Admin, Mega Menu hiển thị nhanh Top sản phẩm nổi bật/ghim thủ công theo từng danh mục.
- **Tìm kiếm, Lọc nhanh & So sánh:** Lọc theo danh mục, thương hiệu, khoảng giá, tình trạng còn hàng và bộ lọc thông số kỹ thuật động (`CPU`, `Card đồ họa`, `Dung lượng RAM`, `Ổ cứng`, `Layout`, `Cảm biến`...); so sánh chi tiết tối đa 3 sản phẩm song song tại `/so-sanh`.
- **Chi tiết sản phẩm & Đánh giá:** Chọn biến thể theo màu sắc/thuộc tính, đồng bộ gallery ảnh và tiêu đề theo phiên bản đang chọn, xem và gửi đánh giá kèm ảnh thực tế sau khi đơn hàng hoàn thành.
- **Giỏ hàng & Thanh toán:** Đồng bộ giỏ tạm (guest) vào giỏ tài khoản khi đăng nhập, quản lý sổ địa chỉ Việt Nam, áp dụng mã giảm giá (Voucher) tính lại theo thời gian thực, bảo vệ đặt đơn bằng `Idempotency-Key`.
- **Thanh toán đa phương thức & Hóa đơn A4:**
  - **COD**, **Chuyển khoản nhanh VietQR 24/7** (mã QR động, sao chép nhanh thông tin, đếm ngược hạn thanh toán và tự động đối soát trạng thái mỗi 4 giây) và **VNPay**.
  - **In hóa đơn A4** trực tiếp từ snapshot đơn hàng bằng iframe ẩn (không bị chặn popup, chống XSS).
- **Tài khoản khách hàng:** Đăng ký/đăng nhập bảo mật bằng Email & Mật khẩu chuẩn (tự động làm mới Access Token khi hết hạn 401), quên/đặt lại mật khẩu, quản lý sổ địa chỉ, theo dõi và hủy đơn hàng.

### Khu vực Quản trị (`/admin`)
- **Bảng điều khiển & Báo cáo:** Biểu đồ doanh thu thực nhận, tỷ lệ trạng thái đơn hàng, cảnh báo tồn kho thấp/hết hàng và **xuất báo cáo Excel (`.xlsx`)**.
- **Quản lý vận hành:** Sản phẩm & biến thể SKU (sinh mã chuẩn Qubix, kiểm tra inline giá niêm yết/khuyến mãi, quản lý ảnh và thông số), Danh mục, Thương hiệu, Tồn kho & lịch sử biến động, Đơn hàng (chuyển trạng thái, xác nhận thanh toán, hoàn tiền, ghi chú nội bộ), Mã giảm giá, Đánh giá sản phẩm, Nội dung/Bố cục trang chủ, Tài khoản và Cài đặt cửa hàng.

---

## 2. Yêu cầu môi trường & Cách chạy cục bộ

- **Node.js 18+** (khuyến nghị Node.js 20 LTS).
- **Backend Qubix API** đang chạy trên **JDK 21** tại `http://localhost:8080`.

```bash
# 1. Cài đặt thư viện
npm install

# 2. Sao chép cấu hình môi trường mẫu (.env.example -> .env)
#    VITE_USE_MOCK=false
#    VITE_API_BASE_URL=/api
#    VITE_DEV_PROXY_TARGET=http://localhost:8080

# 3. Chạy môi trường phát triển tại http://localhost:5173
npm run dev
```

`vite.config.js` tự động proxy `/api` và `/uploads` sang `VITE_DEV_PROXY_TARGET` (mặc định `http://localhost:8080`).

---

## 3. Kiểm thử & Đóng gói Production

```bash
# Chạy toàn bộ bộ kiểm thử tự động (Vitest + React Testing Library)
npx vitest run

# Đóng gói bản build production vào thư mục dist/
npm run build

# Xem trước bản build production
npm run preview
```

### Lưu ý khi triển khai Production
- Cấu hình web server (Nginx/Caddy) fallback SPA: mọi đường dẫn không phải tệp tĩnh trả về `index.html` (`try_files $uri /index.html;`) và reverse proxy `/api/` cùng `/uploads/` sang Backend.
- Đảm bảo Backend đã đặt `VNPAY_SIMULATE=false`, `OAUTH_MOCK_ENABLED=false`, cùng `JWT_SECRET`, `VNPAY_HASH_SECRET` và `DB_PASSWORD` dành riêng cho Production.

---

## 4. Cấu trúc mã nguồn

```text
src/
├── api/            http.js (JWT + auto-refresh + chuẩn hóa lỗi) · real.js · index.js
├── config/         site.js (thông tin cửa hàng mặc định & ánh xạ danh mục)
├── context/        Auth, Cart, Catalog, Compare, Toast, UI
├── lib/            format.js · invoice.js · catalogStandards.js · storefrontCategories.js · useAsync.js
├── components/     layout/, product/, payment/ (VietQrPaymentPanel), address/, art/, ui/
├── pages/          Storefront pages + Admin pages (AdminProducts, AdminProductEditor, AdminOrders, AdminReports...)
├── styles/         base.css · shop.css · flow.css · admin.css
└── __tests__/      Bộ kiểm thử tự động (Vitest + Testing Library)
```
