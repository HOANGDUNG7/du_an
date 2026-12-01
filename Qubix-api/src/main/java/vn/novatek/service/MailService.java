package vn.novatek.service;

import jakarta.mail.internet.MimeMessage;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.util.HtmlUtils;
import vn.novatek.config.AppProperties;
import vn.novatek.enums.PaymentMethod;
import vn.novatek.event.OrderCancelledEvent;
import vn.novatek.event.OrderPaymentConfirmedEvent;
import vn.novatek.event.OrderPlacedEvent;

/** Gửi thư HTML giao dịch mang nhận diện Qubix chạy bất đồng bộ (@Async); lỗi gửi thư chỉ ghi log. */
@Slf4j
@Service
public class MailService {
    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    private final ObjectProvider<JavaMailSender> sender;
    private final AppProperties props;
    private final SettingsService settings;

    public MailService(ObjectProvider<JavaMailSender> sender, AppProperties props, SettingsService settings) {
        this.sender = sender;
        this.props = props;
        this.settings = settings;
    }

    @Async
    public void sendPasswordReset(String to, String name, String link) {
        String body = "<p>Xin chào <b>" + esc(name) + "</b>,</p>"
                + "<p>Bạn vừa yêu cầu đặt lại mật khẩu tài khoản. Nhấn nút bên dưới để tạo mật khẩu mới "
                + "(có hiệu lực trong <b>" + props.passwordResetMinutes() + " phút</b>, chỉ dùng một lần):</p>"
                + "<p style=\"margin:20px 0\"><a href=\"" + esc(link) + "\" style=\"display:inline-block;background:#d70018;color:#ffffff;"
                + "padding:11px 22px;border-radius:8px;text-decoration:none;font-weight:700\">Đặt lại mật khẩu</a></p>"
                + "<p style=\"color:#64748b;font-size:13px\">Nếu không phải bạn yêu cầu, vui lòng bỏ qua email này.</p>";
        String html = buildQubixHtml("Đặt lại mật khẩu", "BẢO MẬT TÀI KHOẢN", "#1d4ed8", body);
        send(to, "Đặt lại mật khẩu " + storeNameSafe(), html);
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderPlaced(OrderPlacedEvent e) {
        StringBuilder sb = new StringBuilder();
        sb.append("<p>Xin chào <b>").append(esc(e.name())).append("</b>,</p>")
          .append("<p>Cảm ơn bạn đã đặt hàng tại <b>").append(esc(storeNameSafe())).append("</b>. ")
          .append("Mã đơn hàng của bạn là <b style=\"color:#d70018\">").append(esc(e.code())).append("</b>.</p>")
          .append("<div style=\"background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin:14px 0\">")
          .append("<p style=\"margin:0 0 8px;font-weight:700;color:#0f172a\">Sản phẩm đã đặt</p><ul style=\"margin:0;padding-left:18px\">");
        e.lines().forEach(l -> sb.append("<li style=\"margin:4px 0\">").append(esc(l)).append("</li>"));
        sb.append("</ul><p style=\"margin:12px 0 0;font-size:15px\">Tổng thanh toán: <b style=\"color:#d70018\">")
          .append(formatVnd(e.total())).append("</b></p></div>");

        if (e.method() == PaymentMethod.BANK_TRANSFER && e.deadline() != null) {
            var s = settings.get();
            sb.append("<div style=\"background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;margin:14px 0\">")
              .append("<p style=\"margin:0 0 6px;font-weight:700;color:#92400e\">Thông tin chuyển khoản ngân hàng</p>")
              .append("<p style=\"margin:0\">Ngân hàng: <b>").append(esc(s.bankName())).append("</b><br>")
              .append("Số tài khoản: <b>").append(esc(s.accountNumber())).append("</b> (").append(esc(s.accountName())).append(")<br>")
              .append("Nội dung chuyển khoản: <b>").append(esc(e.code())).append("</b><br>")
              .append("Hạn thanh toán: <b>").append(TIME.format(e.deadline())).append("</b></p></div>");
        } else if (e.method() == PaymentMethod.VNPAY) {
            sb.append("<p>Phương thức: <b>Thanh toán trực tuyến VNPay</b>. Đơn hàng sẽ tự động xác nhận ngay khi VNPay hoàn tất giao dịch.</p>");
        } else {
            sb.append("<p>Phương thức: <b>Thanh toán khi nhận hàng (COD)</b>. Chúng tôi sẽ xác nhận và giao hàng sớm nhất.</p>");
        }
        String html = buildQubixHtml("Xác nhận đơn hàng " + e.code(), "ĐẶT HÀNG THÀNH CÔNG", "#059669", sb.toString());
        send(e.email(), "[" + storeNameSafe() + "] Xác nhận đơn hàng " + e.code(), html);
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPaymentConfirmed(OrderPaymentConfirmedEvent e) {
        String methodLabel = e.method() == PaymentMethod.VNPAY ? "VNPay" : "Chuyển khoản ngân hàng";
        String body = "<p>Xin chào <b>" + esc(e.name()) + "</b>,</p>"
                + "<p>Chúng tôi đã nhận được thanh toán cho đơn hàng <b style=\"color:#d70018\">" + esc(e.code()) + "</b>.</p>"
                + "<div style=\"background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:14px 16px;margin:14px 0\">"
                + "<p style=\"margin:0\">Số tiền đã xác nhận: <b style=\"color:#047857\">" + formatVnd(e.totalAmount()) + "</b><br>"
                + "Phương thức: <b>" + methodLabel + "</b>"
                + (e.note() != null && !e.note().isBlank() ? "<br>Ghi chú: " + esc(e.note()) : "")
                + "</p></div>"
                + "<p>Đơn hàng của bạn sẽ được ưu tiên đóng gói và bàn giao vận chuyển trong thời gian sớm nhất.</p>";
        String html = buildQubixHtml("Đã xác nhận thanh toán · " + e.code(), "THANH TOÁN THÀNH CÔNG", "#059669", body);
        send(e.email(), "[" + storeNameSafe() + "] Xác nhận thanh toán đơn " + e.code(), html);
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderCancelled(OrderCancelledEvent e) {
        String body = "<p>Xin chào <b>" + esc(e.name()) + "</b>,</p>"
                + "<p>Đơn hàng <b>" + esc(e.code()) + "</b> (giá trị " + formatVnd(e.totalAmount()) + ") đã được hủy.</p>"
                + "<div style=\"background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:14px 16px;margin:14px 0\">"
                + "<p style=\"margin:0;color:#991b1b\">Lý do hủy: <b>" + esc(e.reason()) + "</b></p></div>"
                + (e.refundPending()
                ? "<p>Vì đơn hàng đã thanh toán trước, yêu cầu <b>hoàn tiền " + formatVnd(e.totalAmount())
                  + "</b> đã được tự động khởi tạo. Bộ phận CSKH sẽ liên hệ hoàn tiền trong 1–3 ngày làm việc.</p>"
                : "<p>Nếu bạn cần đặt lại hoặc đổi cấu hình sản phẩm khác, hãy ghé lại cửa hàng bất cứ lúc nào.</p>");
        String html = buildQubixHtml("Thông báo hủy đơn · " + e.code(), "ĐƠN HÀNG ĐÃ HỦY", "#dc2626", body);
        send(e.email(), "[" + storeNameSafe() + "] Thông báo hủy đơn hàng " + e.code(), html);
    }

    public String buildQubixHtml(String heading, String badge, String badgeColor, String bodyHtml) {
        var s = settings != null ? settings.get() : null;
        String store = s != null && s.name() != null ? s.name() : "Qubix";
        String hotline = s != null && s.hotline() != null ? s.hotline() : "1900 636 888";
        String email = s != null && s.email() != null ? s.email() : "cskh@qubix.vn";
        return "<!DOCTYPE html><html lang=\"vi\"><body style=\"margin:0;padding:24px;background:#f1f5f9;"
                + "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b\">"
                + "<div style=\"max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;"
                + "border:1px solid #e2e8f0\">"
                + "<div style=\"background:#0f172a;padding:22px 26px;color:#ffffff\">"
                + "<div style=\"font-size:20px;font-weight:800;letter-spacing:0.04em\">" + esc(store.toUpperCase(Locale.ROOT)) + "</div>"
                + "<div style=\"font-size:12px;color:#94a3b8;margin-top:2px\">Laptop &amp; Phụ kiện công nghệ chính hãng</div>"
                + "</div>"
                + "<div style=\"padding:24px 26px\">"
                + "<span style=\"display:inline-block;background:" + badgeColor + ";color:#ffffff;font-size:11px;"
                + "font-weight:700;padding:4px 10px;border-radius:999px;letter-spacing:0.04em\">" + esc(badge) + "</span>"
                + "<h2 style=\"margin:12px 0 14px;font-size:20px;color:#0f172a\">" + esc(heading) + "</h2>"
                + "<div style=\"font-size:14px;line-height:1.6\">" + bodyHtml + "</div>"
                + "</div>"
                + "<div style=\"background:#f8fafc;border-top:1px solid #e2e8f0;padding:14px 26px;font-size:12px;color:#64748b\">"
                + "Cần hỗ trợ? Liên hệ Hotline <b>" + esc(hotline) + "</b> hoặc email <b>" + esc(email) + "</b>."
                + "</div></div></body></html>";
    }

    private void send(String to, String subject, String html) {
        if (!props.mail().enabled()) {
            log.info("[THƯ GIẢ LẬP] tới={} | {}\n{}", to, subject, html);
            return;
        }
        JavaMailSender s = sender.getIfAvailable();
        if (s == null) {
            log.warn("Chưa cấu hình spring.mail.host, không gửi được thư tới {}", to);
            return;
        }
        try {
            MimeMessage msg = s.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, false, "UTF-8");
            h.setFrom(props.mail().from());
            h.setTo(to);
            h.setSubject(subject);
            h.setText(html, true);
            s.send(msg);
        } catch (Exception ex) {
            log.error("Gửi thư tới {} thất bại", to, ex);
        }
    }

    private String storeNameSafe() {
        return settings != null ? settings.storeName() : "Qubix";
    }

    private static String formatVnd(long amount) {
        return String.format(Locale.forLanguageTag("vi-VN"), "%,d", amount) + "₫";
    }

    private static String esc(String s) {
        return HtmlUtils.htmlEscape(s == null ? "" : s);
    }
}
