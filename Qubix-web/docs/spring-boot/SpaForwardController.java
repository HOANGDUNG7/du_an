package vn.novatek.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Chỉ dùng khi bạn copy thư mục `dist/` (kết quả `npm run build`) vào src/main/resources/static
 * để Spring Boot phục vụ luôn giao diện. Frontend dùng đường dẫn sạch (/san-pham/xyz) nên cần
 * chuyển mọi đường dẫn không phải API và không phải tệp tĩnh về index.html.
 */
@Controller
public class SpaForwardController {

    @GetMapping({
            "/",
            "/{path:[^\\.]*}",
            "/{p1:[^\\.]*}/{p2:[^\\.]*}",
            "/{p1:[^\\.]*}/{p2:[^\\.]*}/{p3:[^\\.]*}"
    })
    public String forward() {
        return "forward:/index.html";
    }
}
