ALTER TABLE product_variants
  MODIFY color_name VARCHAR(50) NULL;

CREATE TABLE product_attributes (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  product_id BIGINT NOT NULL,
  code VARCHAR(50) NOT NULL,
  name VARCHAR(100) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_product_attribute_code (product_id, code),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE TABLE product_attribute_values (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  attribute_id BIGINT NOT NULL,
  value VARCHAR(120) NOT NULL,
  color_hex VARCHAR(7),
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_product_attribute_value (attribute_id, value),
  FOREIGN KEY (attribute_id) REFERENCES product_attributes(id) ON DELETE CASCADE
);

CREATE TABLE product_attribute_value_images (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  attribute_value_id BIGINT NOT NULL,
  url VARCHAR(300) NOT NULL,
  alt VARCHAR(255),
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_attribute_value_image (attribute_value_id, url),
  FOREIGN KEY (attribute_value_id) REFERENCES product_attribute_values(id) ON DELETE CASCADE
);

CREATE TABLE product_variant_attribute_values (
  variant_id BIGINT NOT NULL,
  attribute_value_id BIGINT NOT NULL,
  PRIMARY KEY (variant_id, attribute_value_id),
  FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE,
  FOREIGN KEY (attribute_value_id) REFERENCES product_attribute_values(id) ON DELETE CASCADE
);

INSERT INTO product_attributes (product_id, code, name, sort_order)
SELECT DISTINCT product_id, 'configuration', 'Cấu hình', 0 FROM product_variants
UNION ALL
SELECT DISTINCT product_id, 'color', 'Màu sắc', 1 FROM product_variants;

INSERT INTO product_attribute_values (attribute_id, value, color_hex, sort_order)
SELECT DISTINCT a.id, v.name, NULL, 0
FROM product_variants v
JOIN product_attributes a ON a.product_id = v.product_id AND a.code = 'configuration'
WHERE v.name <> 'Mặc định'
  AND (v.color_name IS NULL OR v.color_name <> v.name);

INSERT INTO product_attribute_values (attribute_id, value, color_hex, sort_order)
SELECT a.id, v.color_name, MAX(v.color_hex), 0
FROM product_variants v
JOIN product_attributes a ON a.product_id = v.product_id AND a.code = 'color'
WHERE v.color_name IS NOT NULL AND v.color_name <> ''
  AND (v.color_name <> v.name OR v.color_hex IS NOT NULL)
GROUP BY a.id, v.color_name;

INSERT INTO product_variant_attribute_values (variant_id, attribute_value_id)
SELECT v.id, av.id
FROM product_variants v
JOIN product_attributes a ON a.product_id = v.product_id AND a.code = 'configuration'
JOIN product_attribute_values av ON av.attribute_id = a.id AND av.value = v.name
WHERE v.name <> 'Mặc định'
  AND (v.color_name IS NULL OR v.color_name <> v.name);

INSERT INTO product_variant_attribute_values (variant_id, attribute_value_id)
SELECT v.id, av.id
FROM product_variants v
JOIN product_attributes a ON a.product_id = v.product_id AND a.code = 'color'
JOIN product_attribute_values av ON av.attribute_id = a.id AND av.value = v.color_name
WHERE v.color_name IS NOT NULL AND v.color_name <> ''
  AND (v.color_name <> v.name OR v.color_hex IS NOT NULL);

INSERT IGNORE INTO product_attribute_value_images (attribute_value_id, url, alt, sort_order)
SELECT av.id, v.image_url, v.color_name, 0
FROM product_variants v
JOIN product_attributes a ON a.product_id = v.product_id AND a.code = 'color'
JOIN product_attribute_values av ON av.attribute_id = a.id AND av.value = v.color_name
WHERE v.image_url IS NOT NULL
  AND v.color_name IS NOT NULL
  AND (v.color_name <> v.name OR v.color_hex IS NOT NULL);

UPDATE product_variants
SET name = 'Mặc định'
WHERE color_name = name AND color_hex IS NOT NULL;

UPDATE product_variants
SET color_name = NULL
WHERE color_name = name AND color_hex IS NULL;
