-- Xóa triệt để toàn bộ sản phẩm mẫu cũ không còn liên quan (Novatek / Keyra / Norden / Tidyo / Lumio)
-- cùng các đơn hàng demo cũ phát sinh từ chúng để làm sạch danh mục, tồn kho, đơn hàng và báo cáo doanh thu.
-- Lưu ý: Chỉ xóa đúng những sản phẩm vẫn còn giữ tên mẫu cũ (tuyệt đối không đụng tới các sản phẩm Qubix thật).

-- 1. Xác định & xóa các đơn hàng demo cũ chứa sản phẩm mẫu cũ (sạch báo cáo, doanh thu, lịch sử đơn)
CREATE TEMPORARY TABLE tmp_legacy_order_ids AS
SELECT DISTINCT oi.order_id AS id
FROM order_items oi
WHERE oi.product_name IN (
    'Novatek Forge 75', 'Novatek Forge 98', 'Keyra K1 TKL', 'Keyra Lite 65', 'Keyra Pro 60',
    'Novatek Glide M1', 'Novatek Glide M2 Pro', 'Keyra Orbit', 'Keyra Pulse',
    'Norden Desk Mat da PU', 'Norden Felt Mat', 'Novatek Grid Mat XL', 'Novatek Mini Mat',
    'Novatek Cloud Rest', 'Norden Walnut Rest', 'Keyra Gel Rest',
    'Novatek Rise Riser', 'Novatek Rise Dual', 'Norden Oak Riser', 'Tidyo Arm Mount',
    'Lumio Halo', 'Lumio Bar', 'Novatek Beam', 'Lumio Arc',
    'Tidyo Cable Box', 'Tidyo Sleeve 2 m', 'Novatek Under-desk Tray', 'Tidyo Clip Set'
);

DELETE FROM voucher_usages
WHERE order_id IN (SELECT id FROM tmp_legacy_order_ids);

DELETE FROM product_reviews
WHERE order_id IN (SELECT id FROM tmp_legacy_order_ids);

DELETE FROM stock_movements
WHERE order_id IN (SELECT id FROM tmp_legacy_order_ids);

DELETE FROM orders
WHERE id IN (SELECT id FROM tmp_legacy_order_ids);

-- 2. Xác định & xóa các sản phẩm mẫu cũ chưa được thay thế thành sản phẩm thật
CREATE TEMPORARY TABLE tmp_legacy_product_ids AS
SELECT p.id
FROM products p
WHERE p.name IN (
    'Novatek Forge 75', 'Novatek Forge 98', 'Keyra K1 TKL', 'Keyra Lite 65', 'Keyra Pro 60',
    'Novatek Glide M1', 'Novatek Glide M2 Pro', 'Keyra Orbit', 'Keyra Pulse',
    'Norden Desk Mat da PU', 'Norden Felt Mat', 'Novatek Grid Mat XL', 'Novatek Mini Mat',
    'Novatek Cloud Rest', 'Norden Walnut Rest', 'Keyra Gel Rest',
    'Novatek Rise Riser', 'Novatek Rise Dual', 'Norden Oak Riser', 'Tidyo Arm Mount',
    'Lumio Halo', 'Lumio Bar', 'Novatek Beam', 'Lumio Arc',
    'Tidyo Cable Box', 'Tidyo Sleeve 2 m', 'Novatek Under-desk Tray', 'Tidyo Clip Set'
);

CREATE TEMPORARY TABLE tmp_legacy_variant_ids AS
SELECT v.id
FROM product_variants v
WHERE v.product_id IN (SELECT id FROM tmp_legacy_product_ids);

DELETE FROM home_product_group_items
WHERE product_id IN (SELECT id FROM tmp_legacy_product_ids);

DELETE FROM product_reviews
WHERE product_id IN (SELECT id FROM tmp_legacy_product_ids);

DELETE FROM cart_items
WHERE variant_id IN (SELECT id FROM tmp_legacy_variant_ids);

DELETE FROM stock_movements
WHERE variant_id IN (SELECT id FROM tmp_legacy_variant_ids);

DELETE FROM product_variant_attribute_values
WHERE variant_id IN (SELECT id FROM tmp_legacy_variant_ids);

DELETE FROM product_attribute_value_images
WHERE attribute_value_id IN (
    SELECT av.id
    FROM product_attribute_values av
    INNER JOIN product_attributes a ON a.id = av.attribute_id
    WHERE a.product_id IN (SELECT id FROM tmp_legacy_product_ids)
);

DELETE FROM product_attribute_values
WHERE attribute_id IN (
    SELECT a.id
    FROM product_attributes a
    WHERE a.product_id IN (SELECT id FROM tmp_legacy_product_ids)
);

DELETE FROM product_attributes
WHERE product_id IN (SELECT id FROM tmp_legacy_product_ids);

DELETE FROM product_variants
WHERE id IN (SELECT id FROM tmp_legacy_variant_ids);

DELETE FROM product_specs
WHERE product_id IN (SELECT id FROM tmp_legacy_product_ids);

DELETE FROM product_images
WHERE product_id IN (SELECT id FROM tmp_legacy_product_ids);

DELETE FROM products
WHERE id IN (SELECT id FROM tmp_legacy_product_ids);

-- 3. Đồng bộ lại sold_count cho toàn bộ sản phẩm thật còn lại theo đơn COMPLETED thực tế
UPDATE products p
SET p.sold_count = COALESCE((
    SELECT SUM(oi.quantity)
    FROM order_items oi
    INNER JOIN orders o ON o.id = oi.order_id
    WHERE oi.product_id = p.id
      AND o.status = 'COMPLETED'
), 0);

DROP TEMPORARY TABLE IF EXISTS tmp_legacy_variant_ids;
DROP TEMPORARY TABLE IF EXISTS tmp_legacy_product_ids;
DROP TEMPORARY TABLE IF EXISTS tmp_legacy_order_ids;
