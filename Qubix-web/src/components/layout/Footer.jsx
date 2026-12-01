import React from 'react';
import { Link } from 'react-router-dom';
import { SITE } from '../../config/site.js';
import { useCatalog } from '../../context/CatalogContext.jsx';

export default function Footer() {
  const { categories, config } = useCatalog();
  const clean = (val, fallback) => {
    const text = String(val || '').trim();
    if (!text || /\(cập nhật\)/i.test(text)) return fallback;
    return text.replace(/novatek/gi, SITE.name);
  };
  const hotline = clean(config?.hotline, SITE.contact.hotline);
  const email = clean(config?.email, SITE.contact.email);
  const address = clean(config?.address, SITE.contact.address);
  const storeName = clean(config?.storeName, SITE.name);
  return (
    <footer>
      <div className="footer-grid">
        <div>
          <h3>Chính sách</h3>
          <Link to="/ho-tro#van-chuyen">Vận chuyển</Link>
          <Link to="/ho-tro#thanh-toan">Thanh toán</Link>
          <Link to="/ho-tro#huy-don">Hủy đơn hàng</Link>
          <Link to="/ho-tro#bao-hanh">Bảo hành</Link>
          <Link to="/ho-tro#bao-mat">Bảo vệ dữ liệu cá nhân</Link>
        </div>
        <div>
          <h3>Mua sắm</h3>
          {categories.map((c) => (
            <Link key={c.slug} to={`/danh-muc/${c.slug}`}>
              {c.name}
            </Link>
          ))}
          <Link to="/san-pham">Tất cả sản phẩm</Link>
        </div>
        <div>
          <h3>Tài khoản</h3>
          <Link to="/tai-khoan/don-hang">Đơn hàng của tôi</Link>
          <Link to="/tai-khoan/dia-chi">Sổ địa chỉ</Link>
          <Link to="/gio-hang">Giỏ hàng</Link>
          <Link to="/ho-tro">Trung tâm hỗ trợ</Link>
        </div>
        <div>
          <h3>Liên hệ với chúng tôi</h3>
          <p className="footer-contact">
            Hotline: <a href={`tel:${hotline.replace(/\s/g, '')}`}>{hotline}</a>
            <br />
            {SITE.contact.hours}
          </p>
          <p className="footer-contact">
            Email: <a href={`mailto:${email}`}>{email}</a>
          </p>
          <p className="footer-contact">{address}</p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {storeName}. Bảo lưu mọi quyền.</span>
        <span>Việt Nam / Tiếng Việt</span>
      </div>
    </footer>
  );
}
