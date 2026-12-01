ALTER TABLE product_attributes
  ADD COLUMN display_type VARCHAR(30) NOT NULL DEFAULT 'select';

UPDATE product_attributes
SET display_type = 'color'
WHERE code = 'color';

ALTER TABLE product_attribute_values
  ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE product_variants
  ADD COLUMN attribute_combination_key VARCHAR(64) NULL,
  ADD COLUMN image_override_url VARCHAR(300) NULL;

INSERT IGNORE INTO product_attribute_values (attribute_id, value, color_hex, sort_order)
SELECT a.id, v.name, NULL, 0
FROM product_variants v
JOIN product_attributes a
  ON a.product_id = v.product_id AND a.code = 'configuration'
WHERE v.name <> 'Mặc định';

INSERT IGNORE INTO product_variant_attribute_values (variant_id, attribute_value_id)
SELECT v.id, av.id
FROM product_variants v
JOIN product_attributes a
  ON a.product_id = v.product_id AND a.code = 'configuration'
JOIN product_attribute_values av
  ON av.attribute_id = a.id AND av.value = v.name
WHERE v.name <> 'Mặc định';

INSERT IGNORE INTO product_attribute_values (attribute_id, value, color_hex, sort_order)
SELECT a.id, v.color_name, MAX(v.color_hex), 0
FROM product_variants v
JOIN product_attributes a
  ON a.product_id = v.product_id AND a.code = 'color'
WHERE v.color_name IS NOT NULL AND v.color_name <> ''
GROUP BY a.id, v.color_name;

INSERT IGNORE INTO product_variant_attribute_values (variant_id, attribute_value_id)
SELECT v.id, av.id
FROM product_variants v
JOIN product_attributes a
  ON a.product_id = v.product_id AND a.code = 'color'
JOIN product_attribute_values av
  ON av.attribute_id = a.id AND av.value = v.color_name
WHERE v.color_name IS NOT NULL AND v.color_name <> '';

SET SESSION group_concat_max_len = @@max_allowed_packet;

UPDATE product_variants v
SET v.attribute_combination_key = SHA2(
  CONCAT(
    '[',
    COALESCE((
      SELECT GROUP_CONCAT(av.id ORDER BY av.id SEPARATOR ',')
      FROM product_variant_attribute_values pvav
      JOIN product_attribute_values av ON av.id = pvav.attribute_value_id
      WHERE pvav.variant_id = v.id
    ), ''),
    ']'
  ),
  256
);

UPDATE product_variants v
SET v.image_override_url = v.image_url
WHERE v.image_url IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM product_variant_attribute_values pvav
    JOIN product_attribute_values av ON av.id = pvav.attribute_value_id
    JOIN product_attribute_value_images img ON img.attribute_value_id = av.id
    WHERE pvav.variant_id = v.id
      AND img.url = v.image_url
  );

ALTER TABLE product_variants
  MODIFY COLUMN attribute_combination_key VARCHAR(64) NOT NULL,
  DROP INDEX uq_variant_combo,
  ADD UNIQUE KEY uq_variant_attribute_combo (product_id, attribute_combination_key);
