import React from 'react';
import '../styles/shop.css';
import { Link } from 'react-router-dom';
import { SITE } from '../config/site.js';
import { money } from '../lib/format.js';
import { useCatalog } from '../context/CatalogContext.jsx';
import { Breadcrumbs } from '../components/ui/common.jsx';

export default function Support() {
  const { config } = useCatalog();
  const links = [
    ['van-chuyen', 'Vận chuyển'],
    ['thanh-toan', 'Thanh toán'],
    ['huy-don', 'Hủy đơn hàng'],
    ['bao-hanh', 'Bảo hành'],
    ['bao-mat', 'Bảo vệ dữ liệu cá nhân'],
    ['lien-he', 'Liên hệ'],
  ];
  return (
    <main className="standalone-page support-page">
      <Breadcrumbs items={[{ label: 'Trang chủ', to: '/' }, { label: 'Hỗ trợ' }]} />
      <section className="standalone-heading">
        <h1>Trung tâm hỗ trợ</h1>
        <p>Chính sách mua hàng, bảo hành và kênh hỗ trợ khách hàng chính thức tại Qubix.</p>
      </section>
      <nav className="support-links" aria-label="Mục hỗ trợ">
        {links.map(([id, label]) => (
          <a key={id} href={`#${id}`}>
            <strong>{label}</strong>
            <span aria-hidden="true">↓</span>
          </a>
        ))}
      </nav>

      <section className="support-block" id="van-chuyen">
        <h2>Vận chuyển</h2>
        <p>
          Phí vận chuyển tiêu chuẩn {money(config.shippingFee)} cho mỗi đơn hàng.
          {Number(config.freeShippingThreshold) > 0 && (
            <> Đặc biệt, đơn hàng từ <b>{money(config.freeShippingThreshold)}</b> được <b>miễn phí vận chuyển toàn quốc</b>.</>
          )}{' '}
          Phí vận chuyển được tính tự động tại giỏ hàng và bước thanh toán trước khi bạn xác nhận đặt hàng.
        </p>
        <p>
          <b>Thời gian giao hàng dự kiến:</b> 1–2 ngày làm việc tại khu vực nội thành TP. Hồ Chí Minh &amp; Hà Nội; 2–5 ngày làm việc đối với các tỉnh thành khác. Quý khách được kiểm tra ngoại quan sản phẩm cùng nhân viên giao nhận trước khi thanh toán.
        </p>
      </section>

      <section className="support-block" id="thanh-toan">
        <h2>Thanh toán</h2>
        <p><b>Thanh toán khi nhận hàng (COD):</b> kiểm tra hàng và thanh toán trực tiếp bằng tiền mặt cho nhân viên giao hàng.</p>
        <p><b>Chuyển khoản ngân hàng:</b> ngay sau khi đặt hàng thành công, hệ thống hiển thị thông tin tài khoản nhận và nội dung chuyển khoản theo mã đơn hàng. Đơn chuyển khoản chưa thanh toán sau {config.bankTransferDeadlineHours} giờ kể từ thời điểm đặt sẽ tự động hủy để hoàn tồn kho.</p>
      </section>

      <section className="support-block" id="huy-don">
        <h2>Hủy đơn hàng</h2>
        <p>Bạn có thể chủ động hủy đơn trực tiếp trong mục <Link to="/tai-khoan/don-hang">Đơn hàng của tôi</Link> khi đơn đang ở trạng thái “Chờ xác nhận”. Tồn kho sản phẩm được hoàn lại hệ thống ngay lập tức.</p>
        <p>Trường hợp đơn hàng đã chuyển sang khâu đóng gói hoặc bàn giao đơn vị vận chuyển, vui lòng liên hệ trực tiếp Hotline hoặc Email CSKH bên dưới để được hỗ trợ nhanh nhất.</p>
      </section>

      <section className="support-block" id="bao-hanh">
        <h2>Bảo hành &amp; Đổi trả</h2>
        <p><b>Cam kết chính hãng:</b> 100% laptop, bàn phím, chuột và phụ kiện tại Qubix là sản phẩm chính hãng nguyên seal, đầy đủ hóa đơn VAT và tem nhà phân phối ủy quyền.</p>
        <p><b>Chính sách bảo hành:</b> hỗ trợ <b>1 đổi 1 trong 15 ngày đầu</b> nếu phát sinh lỗi phần cứng từ nhà sản xuất; bảo hành tiêu chuẩn từ <b>12–24 tháng</b> tùy dòng sản phẩm, kèm dịch vụ hỗ trợ cài đặt phần mềm cơ bản và vệ sinh máy miễn phí trọn đời tại cửa hàng.</p>
      </section>

      <section className="support-block" id="bao-mat">
        <h2>Bảo vệ dữ liệu cá nhân</h2>
        <p>Thông tin cá nhân bạn cung cấp (họ tên, số điện thoại, email, địa chỉ nhận hàng) chỉ được Qubix sử dụng cho mục đích xử lý đơn hàng, kích hoạt bảo hành điện tử và chăm sóc sau bán hàng. Mật khẩu tài khoản được mã hóa một chiều an toàn.</p>
        <p>Qubix tuân thủ nghiêm ngặt quy định về bảo vệ dữ liệu cá nhân hiện hành (Nghị định 13/2023/NĐ-CP) và cam kết không chia sẻ thông tin khách hàng cho bất kỳ bên thứ ba nào ngoài đơn vị vận chuyển thực hiện giao đơn hàng của bạn.</p>
      </section>

      <section className="support-contact" id="lien-he">
        <h2>Liên hệ với chúng tôi</h2>
        <p><b>Hotline:</b> <a href={`tel:${(config?.hotline || SITE.contact.hotline).replace(/\s/g, '')}`}>{config?.hotline || SITE.contact.hotline}</a> ({SITE.contact.hours})</p>
        <p><b>Email:</b> <a href={`mailto:${config?.email || SITE.contact.email}`}>{config?.email || SITE.contact.email}</a></p>
        <p><b>Địa chỉ:</b> {config?.address || SITE.contact.address}</p>
      </section>
    </main>
  );
}
