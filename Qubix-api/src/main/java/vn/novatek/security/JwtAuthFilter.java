package vn.novatek.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import vn.novatek.entity.User;
import vn.novatek.repository.UserRepository;

@Component
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository users;
    private final SecurityErrors errors;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                Claims c = jwtService.parse(header.substring(7).trim());
                if ("refresh".equals(c.get("typ", String.class))) {
                    throw new JwtException("Refresh token không được dùng để gọi API trực tiếp.");
                }
                User u = users.findById(Long.valueOf(c.getSubject())).orElse(null);
                Integer tv = c.get("tv", Integer.class);
                boolean valid = u != null && !u.isLocked() && tv != null && u.getTokenVersion() == tv;
                if (valid && u.isMustChangePassword() && !allowedWhileMustChange(req)) {
                    errors.write(res, HttpStatus.FORBIDDEN, "PASSWORD_CHANGE_REQUIRED",
                            "Bạn cần đổi mật khẩu tạm trước khi tiếp tục.");
                    return;
                }
                if (valid) {
                    var auth = new UsernamePasswordAuthenticationToken(AuthUser.of(u), null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + u.getRole().name())));
                    SecurityContextHolder.getContext().setAuthentication(auth);
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // coi như chưa đăng nhập: entry point sẽ trả 401
            }
        }
        chain.doFilter(req, res);
    }

    private boolean allowedWhileMustChange(HttpServletRequest req) {
        String uri = req.getRequestURI();
        return uri.equals("/api/me") || uri.equals("/api/me/password");
    }
}
