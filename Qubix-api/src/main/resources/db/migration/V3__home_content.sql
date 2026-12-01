ALTER TABLE products
  ADD COLUMN featured_on_home BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE home_content_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  type VARCHAR(20) NOT NULL,
  title VARCHAR(120) NOT NULL,
  subtitle VARCHAR(200),
  meta VARCHAR(200),
  description VARCHAR(500),
  image_url VARCHAR(500),
  target_url VARCHAR(500),
  art_kind VARCHAR(40),
  background_color VARCHAR(20),
  sort_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  KEY idx_home_content_active (active, type, sort_order, id)
);

INSERT INTO home_content_items(type,title,subtitle,meta,description,target_url,art_kind,background_color,sort_order,active) VALUES
  ('SHORTCUT','Bàn phím cơ',NULL,NULL,NULL,'/danh-muc/ban-phim-co','keyboard',NULL,1,TRUE),
  ('SHORTCUT','Chuột',NULL,NULL,NULL,'/danh-muc/chuot','mouse',NULL,2,TRUE),
  ('SHORTCUT','Lót chuột',NULL,NULL,NULL,'/danh-muc/lot-chuot','mat',NULL,3,TRUE),
  ('SHORTCUT','Kê tay',NULL,NULL,NULL,'/danh-muc/ke-tay','wrist',NULL,4,TRUE),
  ('SHORTCUT','Giá đỡ màn hình',NULL,NULL,NULL,'/danh-muc/gia-do-man-hinh','stand',NULL,5,TRUE),
  ('SHORTCUT','Đèn bàn',NULL,NULL,NULL,'/danh-muc/den-ban','lamp',NULL,6,TRUE),
  ('SHORTCUT','Sắp xếp dây',NULL,NULL,NULL,'/danh-muc/phu-kien-sap-xep-day','cable',NULL,7,TRUE),
  ('SHORTCUT','Phối góc làm việc',NULL,NULL,NULL,'/phoi-goc-lam-viec','desk',NULL,8,TRUE),
  ('HERO','Novatek Forge 75','Bàn phím cơ','Ba chế độ kết nối · Pin 4.000 mAh','Gõ êm, thay switch không cần hàn','/san-pham/novatek-forge-75','keyboard','#f1fafb',1,TRUE),
  ('HERO','Phối góc làm việc của bạn','Công cụ mới','Thêm cả bộ vào giỏ chỉ với một lần bấm','Chọn từng món và xem ngay trên bàn','/phoi-goc-lam-viec','scene','#fff4ea',2,TRUE),
  ('HERO','Lumio Halo','Đèn bàn','Ba mức nhiệt màu · Chỉnh sáng cảm ứng','Ánh sáng đều, không chói màn hình','/san-pham/lumio-halo','lamp','#293d53',3,TRUE),
  ('HERO','Dây gọn, bàn thoáng','Sắp xếp dây','Giấu ổ cắm và bộ sạc khỏi tầm mắt','Hộp, khay và ống bọc dây','/danh-muc/sap-xep-day','cable','#eef3ee',4,TRUE),
  ('PROMO','Phối góc làm việc',NULL,NULL,'Chọn từng món, xem ngay trên bàn rồi thêm cả bộ vào giỏ.','/phoi-goc-lam-viec','builder',NULL,1,TRUE),
  ('PROMO','Nâng màn hình, soi đúng chỗ',NULL,NULL,'Giá đỡ màn hình và đèn bàn cho tư thế ngồi thoải mái hơn.','/danh-muc/gia-do-va-den','survey',NULL,2,TRUE);
