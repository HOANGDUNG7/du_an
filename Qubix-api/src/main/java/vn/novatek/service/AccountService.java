package vn.novatek.service;

import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;
import vn.novatek.dto.AccountDto.ChangePasswordRequest;
import vn.novatek.dto.AccountDto.UpdateProfileRequest;
import vn.novatek.dto.AuthDto.AuthResponse;
import vn.novatek.dto.AuthDto.UserDto;
import vn.novatek.entity.User;
import vn.novatek.mapper.UserMapper;
import vn.novatek.repository.UserRepository;
import vn.novatek.security.JwtService;

@Service
@RequiredArgsConstructor
public class AccountService {
    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final UserMapper userMapper;
    private final AppProperties props;

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        return userMapper.toDto(find(userId));
    }

    @Transactional
    public UserDto updateProfile(Long userId, UpdateProfileRequest r) {
        User u = find(userId);
        u.setFullName(r.fullName().trim());
        u.setPhone(r.phone() == null || r.phone().isBlank() ? null : r.phone().trim());
        return userMapper.toDto(u);
    }

    /**
     * Đổi mật khẩu và tăng tokenVersion để vô hiệu hóa toàn bộ Access Token + Refresh Token cũ trên các thiết bị khác,
     * đồng thời cấp cặp token mới cho phiên hiện tại.
     */
    @Transactional
    public AuthResponse changePassword(Long userId, ChangePasswordRequest r) {
        User u = find(userId);
        if (!encoder.matches(r.currentPassword(), u.getPasswordHash())) {
            throw ApiException.invalid("currentPassword", "Mật khẩu hiện tại không đúng.");
        }
        if (r.newPassword().length() < props.passwordMinLength()) {
            throw ApiException.invalid("newPassword", "Mật khẩu tối thiểu " + props.passwordMinLength() + " ký tự.");
        }
        if (encoder.matches(r.newPassword(), u.getPasswordHash())) {
            throw ApiException.invalid("newPassword", "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }
        u.setPasswordHash(encoder.encode(r.newPassword()));
        u.setMustChangePassword(false);
        u.bumpTokenVersion();
        return new AuthResponse(jwt.create(u), jwt.createRefreshToken(u), userMapper.toDto(u));
    }

    private User find(Long id) {
        return users.findById(id).orElseThrow(ApiException::notFound);
    }
}
