# Hợp đồng API giữa frontend (React) và backend (Spring Boot)

Frontend gọi mọi API qua `src/api/real.js` + `src/api/http.js`. Bản giả lập `src/api/mock/mockApi.js` cài đặt **đúng cùng hình dạng** các API dưới đây nên có thể dùng làm mẫu để viết controller và DTO.

## 1. Quy ước chung

| Mục | Quy ước |
|---|---|
| Base URL | `/api` (đổi bằng `VITE_API_BASE_URL`) |
| Định dạng | JSON, camelCase, UTF-8 |
| Xác thực | `Authorization: Bearer <JWT>` cho các API cần đăng nhập |
| Tiền tệ | VND, **số nguyên** (kiểu `long`), không dùng số thực |
| Thời gian | ISO-8601, ví dụ `2026-11-02T08:30:00Z` |
| Phân trang | Giống `Page` của Spring Data: `{ content, totalElements, totalPages, number, size }`. `page` bắt đầu từ **0** |
| Giá hiệu lực | `salePrice ?? price`. Nếu có `salePrice` thì `price` là giá gạch ngang |
| Trạng thái ẩn | Backend **không trả** sản phẩm, danh mục, thương hiệu, phiên bản không ở trạng thái `ACTIVE` ra storefront |

### Lỗi

Mọi lỗi trả JSON có `message` (tiếng Việt, hiển thị thẳng cho người dùng). Hai dạng lỗi theo trường đều được frontend hiểu:

```json
{ "message": "Dữ liệu không hợp lệ", "errors": { "email": "Email đã được sử dụng." } }
{ "message": "Dữ liệu không hợp lệ", "errors": [ { "field": "email", "message": "Email đã được sử dụng." } ] }
```

| Mã | Dùng khi | Frontend xử lý |
|---|---|---|
| 400/422 | Dữ liệu không hợp lệ | Hiện `message`, gắn `errors` dưới từng ô nhập |
| 401 | Chưa đăng nhập, token sai hoặc hết hạn | Nếu request có token: tự đăng xuất; đăng nhập sai thì hiện `message` |
| 403 | Tài khoản bị khóa, không đủ quyền | Hiện `message` |
| 404 | Không thấy tài nguyên (kể cả đơn của người khác) | Trang "Không tìm thấy" |
| 409 | Xung đột nghiệp vụ (hết hàng, đơn đã đổi trạng thái, email trùng) | Hiện `message`; riêng đặt hàng đọc thêm `items` bên dưới |

## 2. Công khai (không cần đăng nhập)

### `GET /config/public`
```json
{
  "storeName": "Novatek",
  "shippingFee": 30000,
  "freeShippingThreshold": 500000,
  "bankTransferDeadlineHours": 24,
  "minPasswordLength": 8,
  "bank": { "bankName": "…", "accountNumber": "…", "accountName": "…" }
}
```
Các số này là nguồn duy nhất của phí vận chuyển, ngưỡng miễn phí, hạn chuyển khoản (tài liệu yêu cầu mục 4.8). Frontend chỉ dùng để **hiển thị ước tính**; backend luôn tự tính lại khi đặt hàng.

### `GET /categories`
Cây 2 cấp, chỉ gồm danh mục đang hiển thị.
```json
[ { "id": 1, "name": "Bàn phím & chuột", "slug": "ban-phim-va-chuot", "description": "…",
    "children": [ { "id": 11, "name": "Bàn phím cơ", "slug": "ban-phim-co", "description": "" } ] } ]
```

### `GET /brands?category={slug}`
```json
[ { "id": 1, "name": "Novatek", "slug": "novatek", "productCount": 2 } ]
```
`category` tùy chọn (slug cha hoặc con). `productCount` = số sản phẩm đang bán thuộc thương hiệu trong phạm vi đó. Dùng cho bộ lọc.

### `GET /products`
Tham số (đều tùy chọn): `q`, `category` (slug cha hoặc con), `brand` (lặp nhiều lần: `brand=a&brand=b`), `minPrice`, `maxPrice`, `inStock=true`, `sort`, `page`, `size`.

| `sort` | Ý nghĩa |
|---|---|
| `relevance` (mặc định) | Theo thứ tự biên tập; khi có `q` thì ưu tiên khớp tên |
| `newest` | `createdAt` giảm dần |
| `bestseller` | Tổng số lượng bán của các đơn **COMPLETED** (tài liệu mục 4.7) |
| `price_asc` / `price_desc` | Theo `minPrice` |

- `q`: tìm theo tên sản phẩm, thương hiệu; **không phân biệt hoa thường và dấu** ("den" tìm ra "Đèn bàn").
- `minPrice`/`maxPrice` so với `minPrice` của sản phẩm (giá hiệu lực thấp nhất).
- Chỉ trả sản phẩm `ACTIVE`, thuộc danh mục hiển thị, có ít nhất một phiên bản `ACTIVE`.

Phần tử `content` (**ProductListItem**):
```json
{
  "id": 1, "slug": "novatek-forge-75", "name": "Novatek Forge 75",
  "brandName": "Novatek", "brandSlug": "novatek",
  "categorySlug": "ban-phim-co", "parentCategorySlug": "ban-phim-va-chuot",
  "thumbnailUrl": null,
  "minPrice": 2190000, "minListPrice": null,
  "inStock": true, "soldCount": 420, "createdAt": "2026-10-21T00:00:00Z",
  "variants": [
    { "id": 101, "name": "Trắng sương", "colorName": "Trắng sương", "colorHex": "#eceff3",
      "price": 2190000, "salePrice": null, "stock": 14 }
  ]
}
```
- `minListPrice`: giá niêm yết của phiên bản rẻ nhất **khi nó đang khuyến mãi**, ngược lại `null`.
- `variants` trong danh sách là bản rút gọn, đủ cho chấm màu và công cụ Phối góc làm việc.
- `thumbnailUrl`: `null` thì frontend vẽ hình minh họa theo loại sản phẩm (xem `KIND_BY_CATEGORY` trong `src/config/site.js`).

### `GET /products/{slug}`
ProductListItem cộng thêm:
```json
{
  "description": "…",
  "brand": { "id": 1, "name": "Novatek", "slug": "novatek" },
  "category": { "name": "Bàn phím cơ", "slug": "ban-phim-co" },
  "parentCategory": { "name": "Bàn phím & chuột", "slug": "ban-phim-va-chuot" },
  "images": [ { "url": "/uploads/forge75-1.jpg", "alt": "…" } ],
  "specs": [ { "name": "Layout", "value": "75%" } ],
  "variants": [
    { "id": 101, "sku": "NVT-001-WHI", "name": "Trắng sương", "colorName": "Trắng sương", "colorHex": "#eceff3",
      "price": 2190000, "salePrice": null, "stock": 14, "status": "ACTIVE",
      "imageUrl": "/uploads/color-main.jpg", "imageOverrideUrl": null, "attributeValueIds": [201, 301] }
  ],
  "attributes": [
    { "id": 1, "code": "color", "name": "Màu sắc", "sortOrder": 0, "displayType": "color",
      "values": [{ "id": 201, "value": "Bạc", "colorHex": "#dddddd", "sortOrder": 0, "active": true,
        "images": [{ "id": 401, "url": "/uploads/color-main.jpg", "alt": "Bạc", "sortOrder": 0 }] }] },
    { "id": 2, "code": "configuration", "name": "Cấu hình", "sortOrder": 1, "displayType": "select",
      "values": [{ "id": 301, "value": "16GB / 512GB", "colorHex": null, "sortOrder": 0, "active": true, "images": [] }] }
  ]
}
```
`404` nếu không tồn tại hoặc không được phép hiển thị. Giá và tồn kho **thuộc cấp phiên bản**. Mỗi phiên bản mang nhiều `attributeValueIds`; chỉ tổ hợp thực sự có SKU được phép đặt mua. `imageOverrideUrl` có ảnh SKU riêng hoặc `null`; nếu rỗng, `imageUrl` dùng ảnh đại diện của giá trị thuộc tính màu.

### `GET /products/{slug}/related`
Mảng tối đa 4 ProductListItem cùng nhóm danh mục, loại trừ chính nó, ưu tiên bán chạy.

### `GET /setups/featured` (tùy chọn — tính năng riêng của Novatek)
Bộ phối sẵn cho trang chủ và công cụ Phối góc làm việc. Nếu chưa làm, trả 404: frontend tự ẩn mục này.
```json
[ { "id": "toi-gian-trang", "name": "Tối giản trắng", "description": "…", "theme": "light",
    "items": [ { "variantId": 117, "productSlug": "novatek-rise-riser", "productName": "Novatek Rise Riser",
                 "categorySlug": "gia-do-man-hinh", "colorHex": "#eceff3", "price": 790000 } ] } ]
```
`theme`: `light` | `dark` | `wood`. Chỉ đưa vào bộ những phiên bản đang còn hàng.

### `GET /home-product-groups`
Trả các nhóm thủ công đang bật theo bố cục trang chủ. Nhóm có `categoryId` thay nội dung của khung danh mục tương ứng; nhóm không có `categoryId` là khung riêng. Danh mục chưa có nhóm thủ công sẽ không hiển thị danh sách sản phẩm tự động.
```json
[
  { "id": 4, "title": "Bàn phím", "categoryId": 2, "products": [] },
  { "id": 5, "title": "Chuột bán chạy", "categoryId": null, "products": [] }
]
```

### `GET /home-layout`
Trả danh sách module đang bật theo vùng và thứ tự hiển thị. `CATEGORY_PRODUCTS` là vùng chứa các khung danh mục có nhóm chọn tay. Frontend dùng danh sách này để sắp xếp các phần trên trang chủ.
```json
[
  { "key": "HERO_BANNERS", "zone": "CONTENT_TOP", "sortOrder": 0, "active": true },
  { "key": "PRODUCT_GROUP_4", "title": "Bàn phím được yêu thích", "zone": "CONTENT_BOTTOM", "sortOrder": 0, "active": true }
]
```
Các key tĩnh được hỗ trợ gồm `HERO_BANNERS`, `CATEGORY_SHORTCUTS`, `PROMO_POSTS`, `CATEGORY_PRODUCTS`, `FEATURED_SETUPS`, `BENEFITS`; mỗi nhóm sản phẩm thủ công độc lập có key `PRODUCT_GROUP_{id}`. Module tự động `NEW_PRODUCTS` đã bị tắt. Vùng: `CONTENT_TOP` hoặc `CONTENT_BOTTOM`. Các module/nhóm tắt không xuất hiện trong phản hồi công khai.

## 3. Xác thực

| API | Body | Trả về |
|---|---|---|
| `POST /auth/register` | `{ fullName, email, phone?, password }` | `{ token, user }` |
| `POST /auth/login` | `{ email, password }` | `{ token, user }` |
| `POST /auth/forgot-password` | `{ email }` | `200 { message }` **luôn luôn** (không lộ email có tồn tại hay không) |
| `POST /auth/reset-password` | `{ token, newPassword }` | `200` hoặc `204`; token sai/hết hạn → 400 |
| `GET /me` | — | `user` |

`user`: `{ "id": 1, "fullName": "…", "email": "…", "phone": "…", "role": "CUSTOMER" }`.
- Đăng nhập sai: **401** với `message`. Tài khoản bị khóa: **403**.
- Email trùng: **409** hoặc 422 kèm `errors.email`. Mật khẩu tối thiểu theo `minPasswordLength`.
- Liên kết đặt lại mật khẩu gửi email trỏ về `https://<frontend>/dat-lai-mat-khau?token=<token>` (token dùng một lần, có hạn).
- Frontend lưu `token` ở `localStorage` (`novatek.token`).

## 4. Tài khoản (cần đăng nhập)

| API | Ghi chú |
|---|---|
| `PUT /me` `{ fullName, phone }` | trả `user` đã cập nhật |
| `POST /me/password` `{ currentPassword, newPassword }` | `204`; sai mật khẩu hiện tại → 422 `errors.currentPassword` |
| `GET /me/addresses` | `[ Address ]` |
| `POST /me/addresses` | tạo; địa chỉ đầu tiên tự là mặc định |
| `PUT /me/addresses/{id}` | sửa; `isDefault=true` thì bỏ mặc định của địa chỉ khác |
| `DELETE /me/addresses/{id}` | `204`; xóa không ảnh hưởng đơn đã đặt |

`Address`: `{ "id": 1, "fullName": "…", "phone": "…", "province": "…", "ward": "…", "addressLine": "…", "isDefault": true }`.

## 5. Giỏ hàng

**Giỏ không giữ tồn kho.** Mỗi dòng trả về (**CartLine**):
```json
{ "variantId": 101, "quantity": 2, "productSlug": "novatek-forge-75", "productName": "Novatek Forge 75",
  "variantName": "Trắng sương", "colorName": "Trắng sương", "colorHex": "#eceff3", "sku": "NVT-001-WHI",
  "imageUrl": null, "categorySlug": "ban-phim-co",
  "unitPrice": 2190000, "listPrice": null, "stock": 14, "status": "ACTIVE", "available": true }
```
`available = sản phẩm và phiên bản ACTIVE && stock > 0`. Giá, tồn kho luôn là **giá trị hiện tại** (tài liệu mục 2.2).

| API | Mô tả | Trả về |
|---|---|---|
| `POST /cart/validate` `{ items: [{variantId, quantity}] }` | Công khai. Dùng cho giỏ tạm của khách chưa đăng nhập: tính lại giá, tồn kho. Phiên bản không còn tồn tại vẫn trả dòng với `available:false` | `{ items: [CartLine] }` |
| `GET /cart` | Giỏ của người dùng | `{ items }` |
| `PUT /cart/items/{variantId}` `{ quantity }` | Đặt **số lượng tuyệt đối**; vượt tồn kho thì hạ về `stock`; phiên bản không bán được → 409 | `{ items }` |
| `DELETE /cart/items/{variantId}` | Xóa dòng | `{ items }` |
| `POST /cart/merge` `{ items: [{variantId, quantity}] }` | Gọi ngay sau đăng nhập: cộng dồn giỏ tạm vào giỏ tài khoản (không vượt tồn kho) | `{ items }` |

## 6. Đơn hàng

### `POST /orders`
```json
{
  "items": [ { "variantId": 101, "quantity": 1 } ],
  "shippingAddress": { "fullName": "…", "phone": "0901234567", "province": "Hà Nội", "ward": "…", "addressLine": "…" },
  "paymentMethod": "COD",
  "note": "Giao giờ hành chính"
}
```
`paymentMethod`: `COD` | `BANK_TRANSFER`. Trả **201** với **Order** (bên dưới).

Backend **bắt buộc**, trong **một giao dịch** (tài liệu mục 2.4 và 4.5):
1. Kiểm tra từng phiên bản còn bán và đủ tồn kho; tự tính đơn giá (giá hiệu lực), tổng tiền hàng, phí vận chuyển (`shippingFee`, miễn phí khi tổng tiền hàng ≥ `freeShippingThreshold`). **Không tin giá từ frontend.**
2. Trừ tồn kho nguyên tử (ví dụ `UPDATE … SET stock = stock - :q WHERE id = :id AND stock >= :q`), ghi lịch sử tồn kho loại "Đặt hàng".
3. Tạo đơn `PENDING_CONFIRMATION`, thanh toán `UNPAID`; lưu **bản sao** tên sản phẩm, SKU, đơn giá, địa chỉ, phí vận chuyển; ghi lịch sử trạng thái.
4. Với `BANK_TRANSFER`: `paymentDeadline = createdAt + bankTransferDeadlineHours`.
5. Xóa các phiên bản đã đặt khỏi giỏ của người dùng.

Hết hàng/không đủ hàng → **409**:
```json
{ "message": "Một số sản phẩm không còn đủ hàng.",
  "items": [ { "variantId": 101, "reason": "EXCEEDS_STOCK", "available": 1 } ] }
```
`reason`: `OUT_OF_STOCK` | `EXCEEDS_STOCK` | `UNAVAILABLE`. Dữ liệu người nhận sai → 422 kèm `errors`.

### Order (đơn đã đặt)
```json
{
  "code": "DH-20261102-0001", "status": "PENDING_CONFIRMATION", "paymentStatus": "UNPAID",
  "paymentMethod": "BANK_TRANSFER", "createdAt": "…", "paymentDeadline": "…",
  "subtotal": 2190000, "shippingFee": 0, "totalAmount": 2190000, "note": "",
  "shippingAddress": { "fullName": "…", "phone": "…", "province": "…", "ward": "…", "addressLine": "…" },
  "items": [ { "variantId": 101, "productSlug": "…", "productName": "…", "variantName": "…", "colorName": "…",
               "sku": "…", "imageUrl": null, "categorySlug": "ban-phim-co", "unitPrice": 2190000, "quantity": 1, "lineTotal": 2190000 } ],
  "cancelReason": ""
}
```
Mã trạng thái đơn: `PENDING_CONFIRMATION`, `CONFIRMED`, `PACKING`, `SHIPPING`, `COMPLETED`, `CANCELLED`. Trạng thái thanh toán: `UNPAID`, `PENDING`, `PAID`, `FAILED`, `REFUNDED`.

| API | Mô tả |
|---|---|
| `GET /orders?status&page&size` | Đơn **của chính người dùng**, mới nhất trước → `Page<Order>` (có thể bỏ `history`) |
| `GET /orders/{code}` | Order + `history: [{ status, at, by, note }]`. Đơn của người khác → **404**. **Không trả ghi chú nội bộ của Admin** |
| `POST /orders/{code}/cancel` `{ reason }` | Chỉ khi `PENDING_CONFIRMATION`, ngược lại **409**. Hoàn tồn kho **đúng một lần** (cờ "đã hoàn kho"); nếu đã `PAID` thì tạo bản ghi hoàn tiền. Trả Order + `history` |

Frontend chỉ hiện nút "Hủy đơn" khi `status = PENDING_CONFIRMATION`; backend vẫn phải kiểm tra.

## 7. Phối góc làm việc: lưu góc (tùy chọn)

| API | Mô tả |
|---|---|
| `GET /setups/mine` | `[ { id, name, items: [variantId], createdAt } ]` |
| `POST /setups` `{ name, items: [variantId] }` | Lưu góc làm việc của người dùng |

Nếu chưa làm, nút "Lưu góc này" sẽ báo lỗi nhẹ; các phần còn lại (chia sẻ bằng liên kết `?v=id,id,…`, thêm cả bộ vào giỏ) **không phụ thuộc** vào hai API này.

## 8. Ảnh sản phẩm

`thumbnailUrl`, `images[].url`, `imageUrl` có thể là đường dẫn tương đối (`/uploads/...`, đã được proxy ở môi trường dev) hoặc URL tuyệt đối (CDN). Không có ảnh thì để `null`.

## 9. Nội dung và bố cục trang chủ (cần quyền Admin)

`GET /admin/home-product-groups` trả nhóm, nguồn dữ liệu, danh mục và danh sách sản phẩm xem trước. `POST /admin/home-product-groups` tạo nhóm; `PUT /admin/home-product-groups/{id}` sửa nhóm; `DELETE /admin/home-product-groups/{id}` xóa nhóm. Body tạo/sửa:
```json
{ "title": "Bàn phím được yêu thích", "source": "MANUAL", "categoryId": null, "productIds": [12, 8, 24] }
```
Để hiển thị sản phẩm trong khung Laptop/Bàn phím/Chuột/Phụ kiện, gửi `source: "MANUAL"` cùng `categoryId` của danh mục khung:
```json
{ "title": "Chuột", "source": "MANUAL", "categoryId": 3, "productIds": [12, 8, 24] }
```
Chỉ sản phẩm đang bán được thêm vào nhóm thủ công; thứ tự `productIds` là thứ tự sản phẩm trên trang chủ. Khung phải là danh mục gốc đang hoạt động; mỗi khung chỉ nhận một nhóm chọn tay. Xóa nhóm hoặc gỡ danh mục khỏi nhóm sẽ khiến khung danh mục đó ẩn. Nhóm gắn khung được quản lý trong module `CATEGORY_PRODUCTS`, không xuất hiện như một khung rời trong bố cục. Nhóm cũ có nguồn `CATEGORY` không còn được công khai; khi sửa nhóm cũ, chọn và lưu sản phẩm thủ công để chuyển đổi.

`GET /admin/home-layout` trả các module và nhóm thủ công độc lập, bao gồm cả mục đang tắt; không trả khung danh mục đã gán sản phẩm hoặc nhóm tự động cũ. `PUT /admin/home-layout` nhận toàn bộ danh sách để lưu vùng, thứ tự và trạng thái:
```json
{
  "modules": [
    { "key": "HERO_BANNERS", "zone": "CONTENT_TOP", "sortOrder": 0, "active": true },
    { "key": "PRODUCT_GROUP_4", "zone": "CONTENT_BOTTOM", "sortOrder": 0, "active": true }
  ]
}
```

## 10. Thuộc tính và SKU sản phẩm (cần quyền Admin)

Nhóm thuộc tính là độc lập theo sản phẩm; mỗi SKU tham chiếu tối đa một giá trị từ mỗi nhóm qua `attributeValueIds`. Các giá trị màu và cấu hình không bị gắn cặp cố định. `displayType` là kiểu trình bày giao diện (ví dụ `select`, `color`, `image`); `code` nhận diện thuộc tính tương thích, với `color` dùng cho mã màu/ảnh màu mặc định.

| API | Body / mô tả |
|---|---|
| `POST /admin/products/{id}/attributes` | `{ code, name, sortOrder, displayType }` tạo nhóm |
| `PUT /admin/products/{id}/attributes/{code}` | Cập nhật nhóm; body có `code`, `name`, `sortOrder`, `displayType` |
| `DELETE /admin/products/{id}/attributes/{code}` | Chỉ xóa nhóm chưa có giá trị được SKU sử dụng |
| `PUT /admin/products/{id}/attributes/order` | `{ attributeIds: [id, ...] }` |
| `POST /admin/products/{id}/attributes/{code}/values` | `{ value, colorHex?, sortOrder?, active? }` |
| `PUT /admin/products/{id}/attributes/{code}/values/{valueId}` | Cập nhật giá trị/trạng thái hoạt động |
| `DELETE /admin/products/{id}/attributes/{code}/values/{valueId}` | Từ chối nếu giá trị còn được SKU sử dụng |
| `POST /admin/products/{id}/variants/bulk` | Tạo hàng loạt SKU trong một transaction |

Body bulk:
```json
{
  "variants": [
    { "sku": "MBA-SL-16-512", "attributeValueIds": [201, 301], "price": 31990000,
      "promoPrice": null, "stock": 5 }
  ]
}
```

Bulk API từ chối SKU trùng, ID giá trị không thuộc sản phẩm, nhiều giá trị cùng một nhóm hoặc tổ hợp đã tồn tại; không ghi đè SKU cũ. Tạo/sửa một SKU cũng nhận `attributeValueIds` (khi có mặt, kể cả mảng rỗng, là nguồn dữ liệu chính). Các trường legacy `configurationValueId` và `colorValueId` vẫn được hỗ trợ cho client cũ. SKU code duy nhất toàn hệ thống; tổ hợp duy nhất trong một sản phẩm được bảo vệ bằng unique key tại database.

Ảnh thuộc về giá trị thuộc tính, không thuộc SKU; sửa ảnh màu sẽ có hiệu lực với các SKU cùng màu. Có thể đặt ảnh ghi đè riêng bằng `POST /admin/variants/{id}/image` và gỡ bằng `DELETE /admin/variants/{id}/image`; nếu không có ghi đè thì dùng ảnh đại diện của màu. Giỏ hàng và đơn hàng lưu `variantId`, vì vậy giá/tồn kho và thuộc tính hiển thị được lấy từ đúng SKU.
Mỗi module tĩnh và từng nhóm sản phẩm độc lập phải xuất hiện đúng một lần; `sortOrder` là số không âm và không được trùng trong cùng vùng. Banner/bài quảng cáo và ô danh mục được quản lý riêng; nhóm sản phẩm không gắn khung là module có thể đặt vùng và thứ tự độc lập.
