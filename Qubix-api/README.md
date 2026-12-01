# Qubix API (Spring Boot)

Backend REST API cho hệ thống thương mại điện tử **Qubix** chuyên kinh doanh **Laptop, Bàn phím, Chuột và Phụ kiện công nghệ**, phục vụ đồng thời giao diện khách hàng (Storefront) và khu vực quản trị (Admin).

**Ngăn xếp công nghệ:** Java 21 · Spring Boot 3.3.5 · Maven · Spring Security + JWT (jjwt 0.12) · BCrypt · Spring Data JPA (Hibernate) · Hibernate Validator · MapStruct · Lombok · Spring Mail (`@Async`) · Flyway · MySQL 8.4 · Apache POI (`.xlsx`) · springdoc-openapi (Swagger UI).

---

## 1. Tính năng cốt lõi đã triển khai

- **Danh mục & Sản phẩm đa biến thể (SKU):** Quản lý cây danh mục 2 cấp, thương hiệu (kèm logo), thuộc tính động theo sản phẩm, thư viện ảnh theo sản phẩm / theo màu / override theo SKU, thông số kỹ thuật, bộ lọc nhanh động (`facets`), so sánh sản phẩm (tối đa 3 mẫu) và ghim sản phẩm nổi bật lên Mega Menu.
- **Toàn vẹn tồn kho & Chống bán âm kho:** Mọi biến động tồn kho (đặt hàng, hủy đơn, điều chỉnh, kiểm kê) đi qua một điểm kiểm soát duy nhất (`InventoryService.change`), khóa dòng bi quan `PESSIMISTIC_WRITE` theo thứ tự `ORDER BY v.id` chống deadlock, lưu vết `stock_movements` và có ràng buộc `CHECK (stock >= 0)` tại MySQL.
- **Đặt hàng & Chống trùng đơn:** Kiểm tra tồn kho/giá theo CSDL trong 1 transaction, hỗ trợ `Idempotency-Key`, lưu snapshot đầy đủ thông tin sản phẩm/thuộc tính/địa chỉ tại thời điểm đặt, hoàn kho đúng một lần (`stock_restored`), quản lý máy trạng thái đơn và tự động hủy đơn chuyển khoản/VNPay quá hạn bằng tác vụ định kỳ (`OverdueOrderJob` + `REQUIRES_NEW`).
- **Mã giảm giá (Voucher):** Hỗ trợ giảm theo `%` (có trần giảm tối đa) hoặc số tiền cố định, kiểm tra điều kiện đơn tối thiểu, khung thời gian, tổng lượt và giới hạn theo từng khách hàng; khóa dòng `PESSIMISTIC_WRITE` khi áp dụng và hoàn lượt đúng 1 lần khi hủy đơn.
- **Thanh toán đa phương thức:**
  - **COD** (tự động ghi nhận `PAID` khi hoàn tất giao hàng).
  - **Chuyển khoản nhanh VietQR 24/7** kèm API polling gọn nhẹ `GET /api/orders/{code}/payment-status` (kiểm tra quyền sở hữu theo `userId` chống IDOR).
  - **VNPay** ký và xác thực chữ ký `HMAC-SHA512` (so sánh constant-time `MessageDigest.isEqual`), xử lý IPN idempotent và đối chiếu chính xác số tiền.
- **Đánh giá sản phẩm đã mua:** Chỉ khách hàng có đơn hàng `COMPLETED` mới được gửi đánh giá và tải ảnh đính kèm; tự động cập nhật điểm trung bình và tổng số đánh giá trên sản phẩm.
- **Xác thực & Bảo mật:** Access Token + Refresh Token với cơ chế `tokenVersion` thu hồi phiên tức thì khi đăng xuất, đổi mật khẩu, đặt lại mật khẩu, khóa tài khoản hoặc đổi quyền; chống brute-force đăng nhập (khóa tạm sau 5 lần sai); kiểm tra magic bytes khi tải ảnh (`JPG`/`PNG`/`WEBP`, đổi tên UUID, chặn path traversal).
- **Email bất đồng bộ:** Gửi email đặt hàng, xác nhận thanh toán, hủy đơn và đặt lại mật khẩu bằng `@Async` + `@TransactionalEventListener(phase = AFTER_COMMIT)` kèm escape HTML — đảm bảo lỗi SMTP không ảnh hưởng giao dịch đặt hàng.
- **Dashboard & Báo cáo thống kê:** Tổng hợp doanh thu thực nhận (đã trừ voucher, không gồm phí vận chuyển) theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`), xếp hạng sản phẩm, cảnh báo tồn kho và xuất tệp **Excel (`.xlsx`)** bằng Apache POI.

---

## 2. Yêu cầu môi trường & Cách chạy cục bộ

- **JDK 21 (Bắt buộc):** Dự án biên dịch theo `<java.version>21</java.version>`. Đảm bảo biến môi trường `JAVA_HOME` và cấu hình SDK trong IDE cùng trỏ về **JDK 21** (tránh lệch phiên bản bytecode khi chạy Maven).
- **Maven 3.9+** và **MySQL 8.4** (có sẵn `docker-compose.yml` cho môi trường phát triển).

```powershell
# 1. Khởi chạy MySQL 8.4 cục bộ (tùy chọn nếu chưa cài MySQL trên máy)
docker compose up -d

# 2. Cấu hình biến môi trường cần thiết
$env:DB_USER = "root"
$env:DB_PASSWORD = "<mat-khau-mysql-cua-ban>"
$env:JWT_SECRET = "thay-bang-chuoi-ngau-nhien-toi-thieu-32-ky-tu"

# 3. Chạy bộ kiểm thử tự động (Unit Tests)
mvn test

# 4. Khởi chạy ứng dụng tại http://localhost:8080
mvn spring-boot:run
```

- **Swagger UI:** `http://localhost:8080/swagger-ui.html` (tắt bằng `SWAGGER_ENABLED=false`).
- **Tài khoản quản trị ban đầu:** Khởi tạo tự động qua `DataSeeder` từ `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Nếu để trống mật khẩu, hệ thống sinh mật khẩu ngẫu nhiên một lần trong log khởi động và bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.
- **Lược đồ CSDL:** Quản lý hoàn toàn bằng Flyway (`src/main/resources/db/migration/V1..V18`). Không chỉnh sửa các tệp migration đã chạy để giữ nguyên checksum Flyway.

---

## 3. Lưu ý cấu hình bảo mật khi triển khai Production

Trước khi đưa hệ thống lên môi trường thật, **bắt buộc** thiết lập đầy đủ các biến môi trường sau (không dùng giá trị mặc định phát triển trong `application.yml`):

| Biến môi trường | Khuyến nghị Production |
|---|---|
| `JWT_SECRET` | Chuỗi ngẫu nhiên mật mã tối thiểu 32–64 byte, lưu trong secret manager. |
| `DB_PASSWORD` | Mật khẩu MySQL mạnh, không dùng mật khẩu mặc định cục bộ. |
| `VNPAY_SIMULATE` | **Bắt buộc đặt `false`** để tắt cổng mô phỏng Sandbox cục bộ. |
| `VNPAY_TMN_CODE` / `VNPAY_HASH_SECRET` | Thay bằng mã đối tác và khóa bí mật thật do VNPay cấp. |
| `OAUTH_MOCK_ENABLED` | **Giữ mặc định `false`** (tuyệt đối không bật ở môi trường thật). |
| `CORS_ORIGINS` / `FRONTEND_URL` | Trỏ đúng domain HTTPS chính thức của giao diện Qubix. |
| `SWAGGER_ENABLED` | Đặt `false` nếu không cần công khai tài liệu OpenAPI. |
| `UPLOAD_DIR` | Trỏ tới volume bền vững hoặc chuyển sang Object Storage (S3/MinIO/R2) khi chạy đa node. |

---

## 4. Cấu trúc mã nguồn

```text
src/main/java/vn/novatek
├── config      AppProperties, VnpayProperties, AppConfig (Async, Scheduling, /uploads), DataSeeder
├── common      ApiException, GlobalExceptionHandler, ErrorBody, PageResponse, Texts
├── security    SecurityConfig, JwtService, JwtAuthFilter, AuthUser, SecurityErrors
├── entity      JPA Entities (User, Address, Category, Brand, Product, ProductVariant, Order, Voucher, ProductReview...)
├── repository  Spring Data JPA Repositories + spec/ (ProductSpecs, OrderSpecs)
├── dto         Java Records + Bean Validation (AuthDto, CatalogDto, CartDto, OrderDto, VoucherDto, ReviewDto, AdminDto...)
├── mapper      MapStruct Mappers
├── service     Nghiệp vụ (Catalog, Auth, Account, Address, Cart, Order, Inventory, Voucher, Review, Vnpay, Mail, Dashboard, Report, ReportExport, ProductAdmin, Settings, FileStorage...)
├── job         OverdueOrderJob (tự hủy đơn chuyển khoản/VNPay quá hạn)
└── controller  PublicController, AuthController, MeController, AddressController, CartController, OrderController, VoucherController, ReviewController, VnpayController, admin/*
```
