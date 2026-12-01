-- Bo sung cot Quan/Huyen (district) cho bang addresses va orders
ALTER TABLE addresses ADD COLUMN district VARCHAR(80) NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN district VARCHAR(80) NOT NULL DEFAULT '';
