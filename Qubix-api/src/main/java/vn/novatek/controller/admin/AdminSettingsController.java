package vn.novatek.controller.admin;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.novatek.dto.AdminDto.StoreSettings;
import vn.novatek.dto.AdminDto.StoreSettingsRequest;
import vn.novatek.service.FileStorageService;
import vn.novatek.service.SettingsService;

/** Thông tin và logo cửa hàng hiển thị trên giao diện (qua GET /api/config/public). */
@RestController
@RequestMapping("/api/admin/settings")
@RequiredArgsConstructor
public class AdminSettingsController {
    private final SettingsService settings;
    private final FileStorageService files;

    @GetMapping
    public StoreSettings get() {
        return settings.get();
    }

    @PutMapping
    public StoreSettings update(@Valid @RequestBody StoreSettingsRequest r) {
        return settings.update(r);
    }

    @PostMapping(value = "/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public StoreSettings uploadLogo(@RequestPart("file") MultipartFile file) {
        String url = files.saveImage(file);
        String old = settings.replaceLogo(url);
        files.delete(old);
        return settings.get();
    }

    @DeleteMapping("/logo")
    public StoreSettings removeLogo() {
        files.delete(settings.replaceLogo(null));
        return settings.get();
    }
}
