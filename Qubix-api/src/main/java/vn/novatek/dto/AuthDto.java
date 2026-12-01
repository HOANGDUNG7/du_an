package vn.novatek.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import vn.novatek.enums.Role;

public final class AuthDto {
    private AuthDto() {}

    public record RegisterRequest(
            @NotBlank(message = "Vui lòng nhập họ tên.") @Size(max = 120, message = "Họ tên tối đa 120 ký tự.") String fullName,
            @NotBlank(message = "Vui lòng nhập email.") @Email(message = "Email không hợp lệ.") @Size(max = 255) String email,
            @Pattern(regexp = "^$|^0(3|5|7|8|9)\\d{8}$", message = "Số điện thoại Việt Nam phải gồm 10 chữ số hợp lệ (VD: 0912345678).") String phone,
            @NotBlank(message = "Vui lòng nhập mật khẩu.") @Size(max = 72, message = "Mật khẩu tối đa 72 ký tự.") String password) {}

    public record LoginRequest(
            @NotBlank(message = "Vui lòng nhập email.") String email,
            @NotBlank(message = "Vui lòng nhập mật khẩu.") String password) {}

    public record RefreshRequest(
            @NotBlank(message = "Thiếu refresh token.") String refreshToken) {}

    public record OAuthLoginRequest(
            @NotBlank(message = "Thiếu nhà cung cấp OAuth.") String provider,
            @NotBlank(message = "Vui lòng nhập email.") @Email(message = "Email không hợp lệ.") @Size(max = 255) String email,
            @NotBlank(message = "Vui lòng nhập họ tên.") @Size(max = 120) String fullName,
            @Size(max = 191) String oauthId) {}

    public record ForgotRequest(
            @NotBlank(message = "Vui lòng nhập email.") @Email(message = "Email không hợp lệ.") String email) {}

    public record ResetRequest(
            @NotBlank(message = "Thiếu mã đặt lại mật khẩu.") String token,
            @NotBlank(message = "Vui lòng nhập mật khẩu mới.") @Size(max = 72) String newPassword) {}

    public record UserDto(Long id, String fullName, String email, String phone, Role role, boolean mustChangePassword) {}

    public record AuthResponse(String token, String refreshToken, UserDto user) {
        public AuthResponse(String token, UserDto user) {
            this(token, null, user);
        }
    }

    public record MessageResponse(String message) {}
}
