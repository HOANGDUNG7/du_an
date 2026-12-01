-- ============================================================================
-- QUBIX CATALOG CLEANUP & STANDARDIZATION SCRIPT (MySQL 8+)
-- Tệp tham khảo độc lập — KHÔNG đặt trong thư mục Flyway migration.
-- Khuyến nghị: Sao lưu DB trước khi chạy các câu lệnh UPDATE / DELETE.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PHẦN 1: KIỂM TRA DỮ LIỆU BẤT THƯỜNG (READ-ONLY SELECT — CHẠY AN TOÀN TRƯỚC)
-- ----------------------------------------------------------------------------

-- 1.1. Tìm biến thể lỗi giá (giá niêm yết <= 0, giá KM >= giá niêm yết, hoặc giảm sốc >= 90% như -100%)
SELECT
    p.id AS product_id,
    p.name AS product_name,
    v.id AS variant_id,
    v.sku,
    v.price AS list_price,
    v.promo_price,
    CASE
        WHEN v.price <= 0 THEN 'GIA_NIEM_YET_KHONG_HOP_LE'
        WHEN v.promo_price IS NOT NULL AND v.promo_price >= v.price THEN 'GIA_KM_LON_HON_HOAC_BANG_GIA_GOC'
        WHEN v.promo_price IS NOT NULL AND v.promo_price > 0 AND ((v.price - v.promo_price) / v.price) >= 0.90 THEN 'GIAM_GIA_BAT_THUONG_TREN_90_PHAN_TRAM'
        ELSE 'OK'
    END AS issue_type
FROM product_variants v
JOIN products p ON p.id = v.product_id
WHERE v.price <= 0
   OR (v.promo_price IS NOT NULL AND v.promo_price < 0)
   OR (v.promo_price IS NOT NULL AND v.promo_price >= v.price)
   OR (v.promo_price IS NOT NULL AND v.promo_price > 0 AND ((v.price - v.promo_price) / v.price) >= 0.90);

-- 1.2. Tìm biến thể đang dùng mã SKU tiền tố cũ (NVT-) hoặc sai định dạng chuẩn ^[A-Z0-9-]{3,50}$
SELECT
    p.id AS product_id,
    p.name AS product_name,
    v.id AS variant_id,
    v.sku,
    v.status
FROM product_variants v
JOIN products p ON p.id = v.product_id
WHERE v.sku LIKE 'NVT-%'
   OR v.sku NOT REGEXP '^[A-Z0-9-]{3,50}$';

-- 1.3. Tìm sản phẩm đang bán (ACTIVE) bị thiếu hình ảnh đại diện
SELECT
    p.id,
    p.slug,
    p.name,
    p.status
FROM products p
LEFT JOIN product_images img ON img.product_id = p.id
WHERE p.status = 'ACTIVE'
GROUP BY p.id, p.slug, p.name, p.status
HAVING COUNT(img.id) = 0;

-- 1.4. Kiểm tra sản phẩm nghi ngờ gán sai thương hiệu (VD tên chứa ASUS/Lenovo/Aula nhưng brand khác)
SELECT
    p.id,
    p.name AS product_name,
    b.name AS current_brand
FROM products p
JOIN brands b ON b.id = p.brand_id
WHERE (LOWER(p.name) LIKE '%asus%' AND LOWER(b.name) NOT LIKE '%asus%')
   OR (LOWER(p.name) LIKE '%lenovo%' AND LOWER(b.name) NOT LIKE '%lenovo%')
   OR (LOWER(p.name) LIKE '%aula%' AND LOWER(b.name) NOT LIKE '%aula%')
   OR (LOWER(p.name) LIKE '%logitech%' AND LOWER(b.name) NOT LIKE '%logitech%')
   OR (LOWER(p.name) LIKE '%macbook%' AND LOWER(b.name) NOT LIKE '%apple%')
   OR (LOWER(p.name) LIKE '%msi%' AND LOWER(b.name) NOT LIKE '%msi%');

-- 1.5. Kiểm tra các tên khóa thông số chưa đúng chuẩn chữ hoa/thường
SELECT
    spec_name,
    COUNT(*) AS usage_count
FROM product_specs
GROUP BY spec_name
ORDER BY usage_count DESC, spec_name ASC;


-- ----------------------------------------------------------------------------
-- PHẦN 2: CHUẨN HÓA TÊN DANH MỤC CON (AN TOÀN, KHÔNG ĐỔI SLUG)
-- ----------------------------------------------------------------------------
START TRANSACTION;

UPDATE categories SET name = 'Laptop Gaming'        WHERE slug = 'laptop-gaming';
UPDATE categories SET name = 'Laptop Văn phòng'     WHERE slug = 'laptop-van-phong';
UPDATE categories SET name = 'Laptop Đồ họa'        WHERE slug = 'laptop-do-hoa';
UPDATE categories SET name = 'Bàn phím Cơ'          WHERE slug = 'ban-phim-co';
UPDATE categories SET name = 'Bàn phím Thường'      WHERE slug = 'ban-phim-thuong';
UPDATE categories SET name = 'Chuột Gaming'         WHERE slug = 'chuot-gaming';
UPDATE categories SET name = 'Chuột Văn phòng'      WHERE slug = 'chuot-van-phong';
UPDATE categories SET name = 'Túi chống sốc Laptop' WHERE slug = 'tui-chong-soc-laptop';
UPDATE categories SET name = 'Balo Laptop'          WHERE slug = 'balo-laptop';
UPDATE categories SET name = 'Lót chuột'            WHERE slug = 'lot-chuot';

COMMIT;


-- ----------------------------------------------------------------------------
-- PHẦN 3: CHUẨN HÓA TIỀN TỐ SKU TỪ NVT- SANG QBX- (TRÁNH TRÙNG SKU ĐÍCH)
-- ----------------------------------------------------------------------------
START TRANSACTION;

UPDATE product_variants v
LEFT JOIN product_variants dup
       ON dup.sku = CONCAT('QBX-', SUBSTRING(UPPER(TRIM(v.sku)), 5))
SET v.sku = CONCAT('QBX-', SUBSTRING(UPPER(TRIM(v.sku)), 5))
WHERE UPPER(TRIM(v.sku)) LIKE 'NVT-%'
  AND dup.id IS NULL;

COMMIT;


-- ----------------------------------------------------------------------------
-- PHẦN 4: CHUẨN HÓA MỘT SỐ KHÓA THÔNG SỐ CŨ (TÙY CHỌN)
-- ----------------------------------------------------------------------------
-- Bỏ comment khi muốn đồng bộ tên khóa trong bảng product_specs về chuẩn Qubix:
--
-- START TRANSACTION;
-- UPDATE product_specs SET spec_name = 'CPU'            WHERE LOWER(TRIM(spec_name)) IN ('loại cpu', 'vi xử lý');
-- UPDATE product_specs SET spec_name = 'Dung lượng RAM' WHERE LOWER(TRIM(spec_name)) IN ('dung lượng ram', 'ram');
-- UPDATE product_specs SET spec_name = 'Loại RAM'       WHERE LOWER(TRIM(spec_name)) = 'loại ram';
-- UPDATE product_specs SET spec_name = 'Ổ cứng'         WHERE LOWER(TRIM(spec_name)) IN ('ổ cứng', 'ssd');
-- UPDATE product_specs SET spec_name = 'Card đồ họa'    WHERE LOWER(TRIM(spec_name)) IN ('card đồ họa', 'vga', 'gpu');
-- UPDATE product_specs SET spec_name = 'Màn hình'       WHERE LOWER(TRIM(spec_name)) = 'màn hình';
-- COMMIT;


-- ----------------------------------------------------------------------------
-- PHẦN 5: TẠM ẨN HOẶC XÓA SẢN PHẨM MẪU LỖI CHƯA PHÁT SINH ĐƠN HÀNG (TÙY CHỌN)
-- ----------------------------------------------------------------------------
-- Khuyến nghị chuyển sang HIDDEN trước để kiểm tra lại trên trang Admin:
--
-- UPDATE products p
-- SET p.status = 'HIDDEN'
-- WHERE p.id IN (/* điền danh sách product_id lỗi từ Phần 1, VD: 12, 15 */);
--
-- Chỉ xóa cứng các sản phẩm test hoàn toàn chưa phát sinh đơn hàng:
-- DELETE p
-- FROM products p
-- LEFT JOIN order_items oi ON oi.product_id = p.id
-- WHERE oi.id IS NULL
--   AND p.id IN (/* điền danh sách product_id test cần xóa */);
