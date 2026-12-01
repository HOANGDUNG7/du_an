-- OpenCart-style 3-layer homepage architecture:
-- 1) Content data (home_content_items, home_product_groups)
-- 2) Reusable Module Instances (home_module_instances)
-- 3) Layout Placements (home_layout_placements)

CREATE TABLE IF NOT EXISTS home_module_instances (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    config_json TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS home_layout_placements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    layout_key VARCHAR(40) NOT NULL DEFAULT 'HOME',
    zone VARCHAR(24) NOT NULL,
    module_key VARCHAR(64) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX idx_home_layout_placements_layout_zone
    ON home_layout_placements (layout_key, zone, sort_order);
