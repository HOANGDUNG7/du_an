package vn.novatek.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;

/**
 * Lưu ảnh tải lên. Loại tệp được xác định bằng nội dung (magic bytes), không tin đuôi tên tệp;
 * tên lưu là UUID nên không thể trỏ ra ngoài thư mục upload.
 */
@Slf4j
@Service
public class FileStorageService {
    private static final long MAX_BYTES = 20L * 1024 * 1024;
    private static final String PREFIX = "/uploads/";

    private final Path root;

    public FileStorageService(AppProperties props) throws IOException {
        this.root = Path.of(props.uploadDir()).toAbsolutePath().normalize();
        Files.createDirectories(root);
    }

    public String saveImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw ApiException.invalid("file", "Vui lòng chọn ảnh.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE", "Mỗi ảnh tối đa 20 MB.", null, null);
        }
        try {
            byte[] bytes = file.getBytes();
            String ext = detectExtension(bytes);
            if (ext == null) {
                throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "UNSUPPORTED_MEDIA",
                        "Chỉ nhận ảnh JPG, PNG hoặc WEBP.", null, null);
            }
            String name = UUID.randomUUID() + "." + ext;
            Path target = root.resolve(name).normalize();
            if (!target.startsWith(root)) {
                throw ApiException.badRequest("Đường dẫn tệp không hợp lệ.");
            }
            Files.write(target, bytes);
            return PREFIX + name;
        } catch (IOException e) {
            log.error("Không lưu được ảnh", e);
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "INTERNAL_ERROR", "Không lưu được ảnh.", null, null);
        }
    }

    /** Xóa tệp do hệ thống tạo; bỏ qua URL ngoài (CDN) hoặc tên không hợp lệ. */
    public void delete(String url) {
        if (url == null || !url.startsWith(PREFIX)) return;
        String name = url.substring(PREFIX.length());
        if (name.isEmpty() || name.contains("/") || name.contains("\\") || name.contains("..")) return;
        Path target = root.resolve(name).normalize();
        if (!target.startsWith(root)) return;
        try {
            Files.deleteIfExists(target);
        } catch (IOException e) {
            log.warn("Không xóa được tệp {}", name, e);
        }
    }

    private static String detectExtension(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "jpg";
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G'
                && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) return "png";
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "webp";
        return null;
    }
}
