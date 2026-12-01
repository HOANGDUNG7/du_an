CREATE TABLE vouchers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NULL,
    discount_type VARCHAR(20) NOT NULL,
    discount_value BIGINT NOT NULL,
    max_discount_amount BIGINT NULL,
    min_order_amount BIGINT NOT NULL DEFAULT 0,
    usage_limit INT NULL,
    used_count INT NOT NULL DEFAULT 0,
    per_user_limit INT NOT NULL DEFAULT 1,
    starts_at TIMESTAMP NULL,
    ends_at TIMESTAMP NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_vouchers_code UNIQUE (code),
    CONSTRAINT chk_vouchers_value CHECK (discount_value > 0),
    CONSTRAINT chk_vouchers_min_order CHECK (min_order_amount >= 0),
    CONSTRAINT chk_vouchers_used CHECK (used_count >= 0)
);

CREATE TABLE voucher_usages (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    voucher_id BIGINT NOT NULL,
    user_id BIGINT NOT NULL,
    order_id BIGINT NOT NULL,
    discount_amount BIGINT NOT NULL,
    restored BOOLEAN NOT NULL DEFAULT FALSE,
    used_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    restored_at TIMESTAMP NULL,
    CONSTRAINT fk_voucher_usages_voucher FOREIGN KEY (voucher_id) REFERENCES vouchers(id),
    CONSTRAINT fk_voucher_usages_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_voucher_usages_order FOREIGN KEY (order_id) REFERENCES orders(id),
    CONSTRAINT uq_voucher_usages_order UNIQUE (order_id),
    KEY idx_voucher_usages_voucher_user (voucher_id, user_id, restored)
);

ALTER TABLE orders
    ADD COLUMN voucher_code VARCHAR(40) NULL AFTER goods_amount,
    ADD COLUMN discount_amount BIGINT NOT NULL DEFAULT 0 AFTER voucher_code;

INSERT INTO vouchers (code, name, description, discount_type, discount_value, max_discount_amount, min_order_amount, usage_limit, used_count, per_user_limit, active)
VALUES
    ('QUBIX10', 'Giảm 10% tối đa 500K', 'Áp dụng cho đơn hàng từ 2.000.000đ tại Qubix.', 'PERCENT', 10, 500000, 2000000, 100, 0, 2, TRUE),
    ('WELCOME100K', 'Giảm ngay 100.000đ', 'Ưu đãi chào mừng cho đơn phụ kiện & laptop từ 500.000đ.', 'FIXED', 100000, NULL, 500000, 200, 0, 1, TRUE);
