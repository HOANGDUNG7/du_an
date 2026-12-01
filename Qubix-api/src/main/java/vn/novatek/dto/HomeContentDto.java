package vn.novatek.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import vn.novatek.entity.HomeContentItem;

public final class HomeContentDto {
    private HomeContentDto() {}

    public record Item(Long id, HomeContentItem.Type type, String title, String subtitle, String meta, String description,
                       String imageUrl, String targetUrl, String artKind, String backgroundColor,
                       Integer bannerWidth, Integer bannerHeight,
                       int sortOrder, boolean active) {
        public static Item from(HomeContentItem item) {
            return new Item(item.getId(), item.getType(), item.getTitle(), item.getSubtitle(), item.getMeta(), item.getDescription(),
                    item.getImageUrl(), item.getTargetUrl(), item.getArtKind(), item.getBackgroundColor(),
                    item.getBannerWidth(), item.getBannerHeight(),
                    item.getSortOrder(), item.isActive());
        }
    }

    public record Request(
            @NotNull(message = "Vui lòng chọn loại nội dung.") HomeContentItem.Type type,
            @NotBlank(message = "Vui lòng nhập tên hoặc tiêu đề.")
            @Size(max = 120, message = "Tên hoặc tiêu đề tối đa 120 ký tự.") String title,
            @Size(max = 200, message = "Dòng phụ tối đa 200 ký tự.") String subtitle,
            @Size(max = 200, message = "Thông tin phụ tối đa 200 ký tự.") String meta,
            @Size(max = 500, message = "Mô tả tối đa 500 ký tự.") String description,
            @Size(max = 500, message = "Đường dẫn ảnh tối đa 500 ký tự.") String imageUrl,
            @Size(max = 500, message = "Liên kết đích tối đa 500 ký tự.") String targetUrl,
            @Pattern(regexp = "^$|^[a-zA-Z0-9_-]{1,40}$",
                    message = "Kiểu minh họa chỉ được gồm chữ, số, dấu gạch ngang hoặc gạch dưới (tối đa 40 ký tự).") String artKind,
            @Pattern(regexp = "^$|^#[0-9a-fA-F]{6}$",
                    message = "Màu nền phải có dạng #RRGGBB, ví dụ #f1fafb.") String backgroundColor,
            @Min(value = 200, message = "Chiều rộng banner tối thiểu 200 px.")
            @Max(value = 3840, message = "Chiều rộng banner tối đa 3840 px.") Integer bannerWidth,
            @Min(value = 120, message = "Chiều cao banner tối thiểu 120 px.")
            @Max(value = 1400, message = "Chiều cao banner tối đa 1400 px.") Integer bannerHeight,
            @Min(value = 0, message = "Thứ tự hiển thị không được âm.") Integer sortOrder,
            Boolean active) {}
}
