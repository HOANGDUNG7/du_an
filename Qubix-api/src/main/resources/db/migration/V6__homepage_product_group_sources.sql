ALTER TABLE home_product_groups
  ADD COLUMN source_type VARCHAR(16) NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN category_id BIGINT NULL,
  ADD CONSTRAINT fk_home_product_groups_category FOREIGN KEY (category_id)
    REFERENCES categories(id) ON DELETE SET NULL;
