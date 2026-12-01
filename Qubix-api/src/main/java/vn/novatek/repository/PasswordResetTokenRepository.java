package vn.novatek.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import vn.novatek.entity.PasswordResetToken;

public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, Long> {
    Optional<PasswordResetToken> findByTokenHash(String tokenHash);
}
