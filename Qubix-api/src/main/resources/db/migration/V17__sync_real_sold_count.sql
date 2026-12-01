-- Đồng bộ lại cột products.sold_count theo đúng tổng số lượng thực tế từ các đơn hàng đã hoàn thành (COMPLETED),
-- loại bỏ toàn bộ số liệu đã bán ảo được seed ban đầu trong V2__seed_catalog.sql.
UPDATE products p
SET p.sold_count = COALESCE((
    SELECT SUM(oi.quantity)
    FROM order_items oi
    INNER JOIN orders o ON o.id = oi.order_id
    WHERE oi.product_id = p.id
      AND o.status = 'COMPLETED'
), 0);
