package vn.novatek.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class AccountDto {
    private AccountDto() {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Vui lòng nhập họ tên.") @Size(max = 120) String fullName,
            @Pattern(regexp = "^$|^0(3|5|7|8|9)\\d{8}$", message = "Số điện thoại Việt Nam phải gồm 10 chữ số hợp lệ (VD: 0912345678).") String phone) {}

    public record ChangePasswordRequest(
            @NotBlank(message = "Vui lòng nhập mật khẩu hiện tại.") String currentPassword,
            @NotBlank(message = "Vui lòng nhập mật khẩu mới.") @Size(max = 72) String newPassword) {}

    public record AddressRequest(
            @NotBlank(message = "Vui lòng nhập họ tên người nhận.") @Size(max = 120) String fullName,
            @NotBlank(message = "Vui lòng nhập số điện thoại.")
            @Pattern(regexp = "^0(3|5|7|8|9)\\d{8}$", message = "Số điện thoại Việt Nam phải gồm 10 chữ số hợp lệ (VD: 0912345678).") String phone,
            @NotBlank(message = "Vui lòng nhập tỉnh/thành phố.") @Size(max = 80) String province,
            @Size(max = 80) String district,
            @NotBlank(message = "Vui lòng nhập phường/xã.") @Size(max = 80) String ward,
            @NotBlank(message = "Vui lòng nhập địa chỉ chi tiết.") @Size(max = 255) String addressLine,
            Boolean isDefault) {}

    public record AddressDto(Long id, String fullName, String phone, String province, String district, String ward,
                             String addressLine, boolean isDefault) {}
}
