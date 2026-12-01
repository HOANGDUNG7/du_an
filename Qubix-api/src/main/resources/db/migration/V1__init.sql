-- Lược đồ Novatek. Tiền là số nguyên VND (BIGINT); thời gian lưu UTC (DATETIME(3)).

CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20),
  role VARCHAR(20) NOT NULL,
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  token_version INT NOT NULL DEFAULT 0,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_users_role_locked (role, locked)
);

CREATE TABLE addresses (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  province VARCHAR(80) NOT NULL,
  ward VARCHAR(80) NOT NULL,
  address_line VARCHAR(255) NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL,
  KEY idx_addr_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE password_reset_tokens (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE categories (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  parent_id BIGINT NULL,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  parent_key BIGINT AS (IFNULL(parent_id, 0)) STORED,      -- để UNIQUE có tác dụng khi parent_id NULL
  UNIQUE KEY uq_cat_name (parent_key, name),
  FOREIGN KEY (parent_id) REFERENCES categories(id)
);

CREATE TABLE brands (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  logo_url VARCHAR(300),
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  name_search VARCHAR(120) NOT NULL,
  created_at DATETIME(3) NOT NULL
);

CREATE TABLE products (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  category_id BIGINT NOT NULL,
  brand_id BIGINT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'HIDDEN',
  sort_order INT NOT NULL DEFAULT 0,
  name_search VARCHAR(255) NOT NULL,
  min_price BIGINT NULL,            -- cột suy ra từ phiên bản ACTIVE (ProductSyncService)
  min_list_price BIGINT NULL,
  in_stock BOOLEAN NOT NULL DEFAULT FALSE,
  sold_count INT NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  updated_by_name VARCHAR(120),
  KEY idx_prod_list (status, min_price),
  KEY idx_prod_category (category_id),
  KEY idx_prod_brand (brand_id),
  KEY idx_prod_search (name_search),
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (brand_id) REFERENCES brands(id)
);

CREATE TABLE product_images (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT NOT NULL,
  url VARCHAR(300) NOT NULL,
  alt VARCHAR(255),
  sort_order INT NOT NULL DEFAULT 0,
  KEY idx_img_product (product_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE product_specs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT NOT NULL,
  spec_name VARCHAR(120) NOT NULL,
  spec_value VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  KEY idx_spec_product (product_id),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE product_variants (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT NOT NULL,
  sku VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  color_name VARCHAR(50) NOT NULL,
  color_hex VARCHAR(7),
  image_url VARCHAR(300),
  price BIGINT NOT NULL,
  promo_price BIGINT NULL,
  stock INT NOT NULL,
  low_stock_threshold INT NULL,       -- NULL: dùng ngưỡng mặc định app.default-low-stock-threshold
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  updated_at DATETIME(3) NOT NULL,
  updated_by_name VARCHAR(120),
  UNIQUE KEY uq_variant_combo (product_id, name, color_name),
  CONSTRAINT ck_variant_price CHECK (price > 0),
  CONSTRAINT ck_variant_promo CHECK (promo_price IS NULL OR promo_price = 0 OR (promo_price > 0 AND promo_price < price)),
  CONSTRAINT ck_variant_stock CHECK (stock >= 0),     -- lớp bảo vệ cuối cùng chống tồn kho âm
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE stock_movements (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  variant_id BIGINT NOT NULL,
  type VARCHAR(20) NOT NULL,
  qty_before INT NOT NULL,
  qty_change INT NOT NULL,
  qty_after INT NOT NULL,
  order_id BIGINT NULL,
  order_code VARCHAR(20) NULL,
  actor_id BIGINT NULL,
  actor_name VARCHAR(120) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_mov_variant (variant_id, created_at),
  KEY idx_mov_order (order_code),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id)
);

CREATE TABLE cart_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL,
  variant_id BIGINT NOT NULL,
  quantity INT NOT NULL,
  updated_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_cart (user_id, variant_id),
  CONSTRAINT ck_cart_qty CHECK (quantity > 0),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE
);

CREATE TABLE orders (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,                   -- DH-YYYYMMDD-xxxx
  user_id BIGINT NOT NULL,
  recipient_name VARCHAR(120) NOT NULL,
  recipient_phone VARCHAR(20) NOT NULL,
  province VARCHAR(80) NOT NULL,
  ward VARCHAR(80) NOT NULL,
  address_line VARCHAR(255) NOT NULL,
  customer_note VARCHAR(500),
  payment_method VARCHAR(20) NOT NULL,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
  status VARCHAR(30) NOT NULL,
  goods_amount BIGINT NOT NULL,                       -- tổng tiền hàng, dùng tính doanh thu
  shipping_fee BIGINT NOT NULL,
  total_amount BIGINT NOT NULL,
  carrier VARCHAR(50),
  tracking_code VARCHAR(80),
  cancel_reason VARCHAR(500),
  stock_restored BOOLEAN NOT NULL DEFAULT FALSE,      -- cờ hoàn kho đúng một lần
  payment_due_at DATETIME(3) NULL,                    -- chỉ chuyển khoản: created_at + hạn thanh toán
  created_at DATETIME(3) NOT NULL,
  completed_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL,
  KEY idx_ord_status (status, created_at),
  KEY idx_ord_due (payment_method, payment_status, payment_due_at),
  KEY idx_ord_user (user_id, created_at),
  KEY idx_ord_done (completed_at),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE order_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  variant_id BIGINT NOT NULL,          -- không đặt khóa ngoại: dòng đơn là bản sao, độc lập với danh mục
  product_id BIGINT NOT NULL,
  product_slug VARCHAR(255),
  category_slug VARCHAR(120),
  product_name VARCHAR(255) NOT NULL,
  variant_name VARCHAR(100) NOT NULL,
  color_name VARCHAR(50),
  sku VARCHAR(50) NOT NULL,
  image_url VARCHAR(300),
  unit_price BIGINT NOT NULL,
  quantity INT NOT NULL,
  line_total BIGINT NOT NULL,
  KEY idx_oi_order (order_id),
  KEY idx_oi_product (product_id),
  KEY idx_oi_variant (variant_id),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE order_status_history (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  from_status VARCHAR(30) NULL,
  to_status VARCHAR(30) NOT NULL,
  actor_type VARCHAR(20) NOT NULL,
  actor_id BIGINT NULL,
  actor_name VARCHAR(120) NOT NULL,
  note VARCHAR(500),
  created_at DATETIME(3) NOT NULL,
  KEY idx_hist_order (order_id, created_at),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE payment_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  type VARCHAR(30) NOT NULL,
  note VARCHAR(500),
  actor_id BIGINT NULL,
  actor_name VARCHAR(120) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_pay_order (order_id),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE refunds (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL UNIQUE,                    -- tối đa một bản ghi hoàn tiền mỗi đơn
  amount BIGINT NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  created_at DATETIME(3) NOT NULL,
  processed_by BIGINT NULL,
  processed_by_name VARCHAR(120) NULL,
  processed_at DATETIME(3) NULL,
  note VARCHAR(500),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE order_notes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT NOT NULL,
  admin_id BIGINT NOT NULL,
  admin_name VARCHAR(120) NOT NULL,
  content VARCHAR(1000) NOT NULL,
  created_at DATETIME(3) NOT NULL,
  KEY idx_note_order (order_id),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

CREATE TABLE order_counters (
  day DATE PRIMARY KEY,
  last_no INT NOT NULL
);

CREATE TABLE app_settings (
  setting_key VARCHAR(60) PRIMARY KEY,
  setting_value VARCHAR(500)
);
