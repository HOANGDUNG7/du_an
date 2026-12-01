package vn.novatek.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AuthDto.*;
import vn.novatek.entity.PasswordResetToken;
import vn.novatek.entity.User;
import vn.novatek.enums.Role;
import vn.novatek.mapper.UserMapper;
import vn.novatek.repository.PasswordResetTokenRepository;
import vn.novatek.repository.UserRepository;
import vn.novatek.security.JwtService;

@Slf4j
@Service
public class AuthService {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Set<String> OAUTH_PROVIDERS = Set.of("GOOGLE", "FACEBOOK");

    private final UserRepository users;
    private final PasswordResetTokenRepository resetTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final MailService mail;
    private final UserMapper mapper;
    private final AppProperties props;
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordResetTokenRepository resetTokens, PasswordEncoder encoder,
                       JwtService jwt, MailService mail, UserMapper mapper, AppProperties props) {
        this.users = users;
        this.resetTokens = resetTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.mail = mail;
        this.mapper = mapper;
        this.props = props;
        this.dummyHash = encoder.encode("khong-ton-tai");
    }

    @Transactional
    public AuthResponse register(RegisterRequest r) {
        String email = normalizeEmail(r.email());
        checkPasswordLength(r.password(), "password");
        if (users.existsByEmail(email)) {
            throw ApiException.invalid("email", "Email đã được sử dụng.");
        }
        User u = new User();
        u.setEmail(email);
        u.setFullName(r.fullName().trim());
        u.setPhone(r.phone() == null || r.phone().isBlank() ? null : r.phone().trim());
        u.setRole(Role.CUSTOMER);
        u.setPasswordHash(encoder.encode(r.password()));
        users.save(u);
        return issueTokens(u);
    }

    /** noRollbackFor: số lần đăng nhập sai phải được ghi lại dù method ném lỗi 401. */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse login(LoginRequest r) {
        String email = normalizeEmail(r.email());
        User u = users.findByEmail(email).orElse(null);
        if (u == null) {
            encoder.matches(r.password(), dummyHash);
            throw ApiException.unauthorized("Email hoặc mật khẩu không đúng.");
        }
        Instant now = Instant.now();
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(now)) {
            throw ApiException.forbidden("TOO_MANY_ATTEMPTS",
                    "Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau " + props.loginLockMinutes() + " phút.");
        }
        if (!encoder.matches(r.password(), u.getPasswordHash())) {
            u.setFailedAttempts(u.getFailedAttempts() + 1);
            if (u.getFailedAttempts() >= props.loginMaxAttempts()) {
                u.setLockedUntil(now.plus(props.loginLockMinutes(), ChronoUnit.MINUTES));
                u.setFailedAttempts(0);
            }
            throw ApiException.unauthorized("Email hoặc mật khẩu không đúng.");
        }
        if (u.isLocked()) {
            throw ApiException.forbidden("ACCOUNT_LOCKED", "Tài khoản đã bị khóa. Vui lòng liên hệ cửa hàng.");
        }
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        return issueTokens(u);
    }

    @Transactional
    public AuthResponse refresh(RefreshRequest r) {
        try {
            Claims claims = jwt.parseRefreshToken(r.refreshToken().trim());
            Long userId = Long.valueOf(claims.getSubject());
            Integer tv = claims.get("tv", Integer.class);
            User u = users.findById(userId).orElseThrow(() -> ApiException.unauthorized("Phiên đăng nhập không hợp lệ."));
            if (u.isLocked()) {
                throw ApiException.forbidden("ACCOUNT_LOCKED", "Tài khoản đã bị khóa. Vui lòng liên hệ cửa hàng.");
            }
            if (tv == null || u.getTokenVersion() != tv) {
                throw ApiException.unauthorized("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
            }
            return issueTokens(u);
        } catch (JwtException | IllegalArgumentException e) {
            throw ApiException.unauthorized("Refresh token không hợp lệ hoặc đã hết hạn.");
        }
    }

    @Transactional
    public AuthResponse oauthLogin(OAuthLoginRequest r) {
        if (!props.isOauthMockEnabled()) {
            throw ApiException.forbidden("OAUTH_DISABLED", "Đăng nhập mạng xã hội hiện chưa được kích hoạt.");
        }
        String provider = r.provider() == null ? "" : r.provider().trim().toUpperCase();
        if (!OAUTH_PROVIDERS.contains(provider)) {
            throw ApiException.badRequest("Nhà cung cấp OAuth không được hỗ trợ (chỉ hỗ trợ GOOGLE, FACEBOOK).");
        }
        String email = normalizeEmail(r.email());
        String subject = r.oauthId() == null || r.oauthId().isBlank() ? email : r.oauthId().trim();
        User u = users.findByEmail(email).orElse(null);
        if (u == null) {
            u = new User();
            u.setEmail(email);
            u.setFullName(r.fullName().trim());
            u.setRole(Role.CUSTOMER);
            u.setPasswordHash(encoder.encode(UUID.randomUUID().toString()));
            u.setOauthProvider(provider);
            u.setOauthSubject(subject);
            users.save(u);
        } else {
            if (u.admin()) {
                throw ApiException.forbidden("OAUTH_ADMIN_FORBIDDEN", "Tài khoản quản trị không thể đăng nhập qua OAuth.");
            }
            if (u.isLocked()) {
                throw ApiException.forbidden("ACCOUNT_LOCKED", "Tài khoản đã bị khóa. Vui lòng liên hệ cửa hàng.");
            }
            if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(Instant.now())) {
                throw ApiException.forbidden("TOO_MANY_ATTEMPTS",
                        "Tài khoản đang bị tạm khóa do đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.");
            }
            if (u.getOauthProvider() == null || !provider.equalsIgnoreCase(u.getOauthProvider())
                    || (u.getOauthSubject() != null && !u.getOauthSubject().equals(subject))) {
                throw ApiException.conflict("OAUTH_EMAIL_EXISTS",
                        "Email này đã được đăng ký bằng mật khẩu hoặc nhà cung cấp khác. Vui lòng đăng nhập bằng mật khẩu.");
            }
        }
        return issueTokens(u);
    }

    @Transactional
    public void logout(Long userId) {
        if (userId == null) return;
        users.findById(userId).ifPresent(User::bumpTokenVersion);
    }

    @Transactional
    public void forgotPassword(String emailRaw) {
        users.findByEmail(normalizeEmail(emailRaw)).filter(u -> !u.isLocked()).ifPresent(u -> {
            byte[] b = new byte[32];
            RANDOM.nextBytes(b);
            String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
            PasswordResetToken t = new PasswordResetToken();
            t.setUser(u);
            t.setTokenHash(sha256(raw));
            t.setExpiresAt(Instant.now().plus(props.passwordResetMinutes(), ChronoUnit.MINUTES));
            resetTokens.save(t);
            mail.sendPasswordReset(u.getEmail(), u.getFullName(),
                    props.frontendUrl() + "/dat-lai-mat-khau?token=" + raw);
        });
    }

    @Transactional
    public void resetPassword(ResetRequest r) {
        PasswordResetToken t = resetTokens.findByTokenHash(sha256(r.token().trim()))
                .filter(x -> x.getUsedAt() == null && x.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> ApiException.badRequest("Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn."));
        checkPasswordLength(r.newPassword(), "newPassword");
        User u = t.getUser();
        u.setPasswordHash(encoder.encode(r.newPassword()));
        u.setMustChangePassword(false);
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        u.bumpTokenVersion();
        t.setUsedAt(Instant.now());
    }

    private AuthResponse issueTokens(User u) {
        return new AuthResponse(jwt.create(u), jwt.createRefreshToken(u), mapper.toDto(u));
    }

    private void checkPasswordLength(String pw, String field) {
        if (pw == null || pw.length() < props.passwordMinLength()) {
            throw ApiException.invalid(field, "Mật khẩu tối thiểu " + props.passwordMinLength() + " ký tự.");
        }
    }

    static String normalizeEmail(String e) {
        return e == null ? "" : e.trim().toLowerCase();
    }

    static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
