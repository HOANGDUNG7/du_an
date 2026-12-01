package vn.novatek.config;

import java.security.SecureRandom;
import java.util.Base64;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import vn.novatek.entity.User;
import vn.novatek.enums.Role;
import vn.novatek.repository.UserRepository;

/** Tạo ADMIN đầu tiên (bắt đổi mật khẩu khi đăng nhập lần đầu) và, tùy chọn, tài khoản khách demo. */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements ApplicationRunner {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    @Override
    public void run(ApplicationArguments args) {
        if (users.countByRole(Role.ADMIN) == 0) {
            String pw = props.seed().adminPassword();
            boolean generated = pw == null || pw.isBlank();
            if (generated) {
                byte[] b = new byte[12];
                new SecureRandom().nextBytes(b);
                pw = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
            }
            User admin = new User();
            admin.setEmail(props.seed().adminEmail().toLowerCase());
            admin.setFullName("Quản trị viên");
            admin.setRole(Role.ADMIN);
            admin.setPasswordHash(encoder.encode(pw));
            admin.setMustChangePassword(true);
            users.save(admin);
            if (generated) {
                log.warn("Đã tạo ADMIN {} với mật khẩu tạm: {} (chỉ hiện một lần, bắt buộc đổi khi đăng nhập)",
                        admin.getEmail(), pw);
            } else {
                log.info("Đã tạo ADMIN {} (bắt buộc đổi mật khẩu khi đăng nhập lần đầu)", admin.getEmail());
            }
        }
        if (props.seed().demo() && !users.existsByEmail("demo@qubix.example")) {
            User demo = new User();
            demo.setEmail("demo@qubix.example");
            demo.setFullName("Khách Demo");
            demo.setPhone("0901234567");
            demo.setRole(Role.CUSTOMER);
            demo.setPasswordHash(encoder.encode("Demo12345"));
            users.save(demo);
            log.info("Đã tạo tài khoản demo: demo@qubix.example / Demo12345");
        }
    }
}
