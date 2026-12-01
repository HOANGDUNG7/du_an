-- Bảng đánh giá sản phẩm sau khi mua hàng (chỉ đơn hàng COMPLETED mới được đánh giá).
ALTER TABLE products
  ADD COLUMN rating_avg DOUBLE NOT NULL DEFAULT 0,
  ADD COLUMN review_count INT NOT NULL DEFAULT 0;

CREATE TABLE product_reviews (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  order_item_id BIGINT NOT NULL UNIQUE,
  product_id BIGINT NOT NULL,
  variant_id BIGINT NULL,
  user_id BIGINT NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  variant_name TEXT NULL,
  rating INT NOT NULL,
  comment VARCHAR(1000) NULL,
  images_json TEXT NULL,
  created_at DATETIME(3) NOT NULL,
  CONSTRAINT ck_review_rating CHECK (rating >= 1 AND rating <= 5),
  KEY idx_review_product (product_id, rating, created_at),
  KEY idx_review_user (user_id, created_at),
  KEY idx_review_order (order_id),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
