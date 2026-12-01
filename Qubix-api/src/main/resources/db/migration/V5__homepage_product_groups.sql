CREATE TABLE home_product_groups (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  zone VARCHAR(24) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE home_product_group_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  group_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_home_product_group_items_group FOREIGN KEY (group_id)
    REFERENCES home_product_groups(id) ON DELETE CASCADE,
  CONSTRAINT fk_home_product_group_items_product FOREIGN KEY (product_id)
    REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT uq_home_product_group_product UNIQUE (group_id, product_id),
  KEY idx_home_product_group_order (group_id, sort_order, id)
);

INSERT INTO home_product_groups(title, zone, sort_order, active)
SELECT 'Nhóm sản phẩm', 'CONTENT_BOTTOM', 0, TRUE
WHERE EXISTS (SELECT 1 FROM products WHERE featured_on_home = TRUE);

INSERT INTO home_product_group_items(group_id, product_id, sort_order)
SELECT g.id, p.id, p.featured_sort_order
FROM home_product_groups g
CROSS JOIN products p
WHERE g.title = 'Nhóm sản phẩm'
  AND p.featured_on_home = TRUE;

DELETE FROM home_layout_modules WHERE module_key = 'FEATURED_PRODUCTS';

ALTER TABLE products
  DROP COLUMN featured_on_home,
  DROP COLUMN featured_sort_order;
