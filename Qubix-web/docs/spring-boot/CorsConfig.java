package vn.novatek.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Chỉ cần khi frontend và backend chạy khác domain/cổng và KHÔNG dùng proxy của Vite.
 * Ở môi trường dev, `npm run dev` đã proxy /api sang http://localhost:8080 nên không cần CORS.
 *
 * application.yml:
 *   novatek:
 *     cors-origins: http://localhost:5173,https://novatek.vn
 */
@Configuration
public class CorsConfig {

    @Bean
    public WebMvcConfigurer corsConfigurer(@Value("${novatek.cors-origins:http://localhost:5173}") String[] origins) {
        return new WebMvcConfigurer() {
            @Override
            public void addCorsMappings(CorsRegistry registry) {
                registry.addMapping("/api/**")
                        .allowedOrigins(origins)
                        .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                        .allowedHeaders("Authorization", "Content-Type", "Accept")
                        .maxAge(3600);
            }
        };
    }
}
