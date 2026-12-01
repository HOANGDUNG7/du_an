package vn.novatek.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import vn.novatek.common.ApiException;
import vn.novatek.config.AppProperties;

class FileStorageServiceTest {

    @TempDir
    Path dir;
    FileStorageService storage;

    @BeforeEach
    void setUp() throws IOException {
        var props = new AppProperties(30000, 500000, 24, 3, 5, 8, 5, 15, 30, "http://localhost", dir.toString(),
                new AppProperties.Jwt("x".repeat(32), 120), new AppProperties.Mail(false, "a@b.c"),
                new AppProperties.Cors(List.of()), new AppProperties.Seed("a@b.c", "", false),
                new AppProperties.Store("n", "h", "e", "a", "b", "c", "d"));
        storage = new FileStorageService(props);
    }

    @Test
    void nhanAnhPngTheoNoiDungKhongTheoDuoiTen() throws IOException {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0};
        String url = storage.saveImage(new MockMultipartFile("file", "anh.txt", "text/plain", png));
        assertThat(url).startsWith("/uploads/").endsWith(".png");
        assertThat(Files.exists(dir.resolve(url.substring("/uploads/".length())))).isTrue();
    }

    @Test
    void tuChoiTepKhongPhaiAnh() {
        var fake = new MockMultipartFile("file", "virus.jpg", "image/jpeg", "<?php echo 1;".getBytes());
        assertThatThrownBy(() -> storage.saveImage(fake))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus().value()).isEqualTo(415);
    }

    @Test
    void khongXoaTepNgoaiThuMucUpload() throws IOException {
        Path outside = Files.createTempFile("keep", ".txt");
        storage.delete("/uploads/../" + outside.getFileName());
        assertThat(Files.exists(outside)).isTrue();
        Files.deleteIfExists(outside);
    }
}
