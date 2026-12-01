package vn.novatek.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.jsonwebtoken.JwtException;
import java.util.List;
import org.junit.jupiter.api.Test;
import vn.novatek.config.AppProperties;
import vn.novatek.entity.User;
import vn.novatek.enums.Role;

class JwtServiceTest {

    private static AppProperties props(String secret) {
        return new AppProperties(30000, 500000, 24, 3, 5, 8, 5, 15, 30, "http://localhost", "./uploads",
                new AppProperties.Jwt(secret, 120), new AppProperties.Mail(false, "a@b.c"),
                new AppProperties.Cors(List.of()), new AppProperties.Seed("a@b.c", "", false),
                new AppProperties.Store("n", "h", "e", "a", "b", "c", "d"));
    }

    private static User user() {
        User u = new User();
        u.setId(7L);
        u.setRole(Role.ADMIN);
        u.setTokenVersion(3);
        return u;
    }

    @Test
    void taoVaGiaiMaToken() {
        JwtService jwt = new JwtService(props("a".repeat(40)));
        var claims = jwt.parse(jwt.create(user()));
        assertThat(claims.getSubject()).isEqualTo("7");
        assertThat(claims.get("role", String.class)).isEqualTo("ADMIN");
        assertThat(claims.get("tv", Integer.class)).isEqualTo(3);
    }

    @Test
    void tokenKyBangKhoaKhacBiTuChoi() {
        String token = new JwtService(props("a".repeat(40))).create(user());
        assertThatThrownBy(() -> new JwtService(props("b".repeat(40))).parse(token)).isInstanceOf(JwtException.class);
    }

    @Test
    void khoaBiMatQuaNganThiKhongKhoiDong() {
        assertThatThrownBy(() -> new JwtService(props("ngan"))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new JwtService(props(""))).isInstanceOf(IllegalStateException.class);
    }
}
