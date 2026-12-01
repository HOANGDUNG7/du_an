-- Cho phep tuy chinh chieu rong va chieu cao (px) cua banner trang chu
ALTER TABLE home_content_items
  ADD COLUMN banner_width INT NULL,
  ADD COLUMN banner_height INT NULL;
