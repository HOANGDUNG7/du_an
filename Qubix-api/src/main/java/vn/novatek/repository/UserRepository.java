package vn.novatek.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.novatek.entity.User;
import vn.novatek.enums.Role;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Khóa dòng toàn bộ ADMIN đang hoạt động để các thao tác khóa tài khoản chạy tuần tự. */
    @Query(value = "select * from users where role = 'ADMIN' and locked = 0 for update", nativeQuery = true)
    List<User> lockActiveAdmins();

    @Query("select u from User u where (lower(u.fullName) like :q or lower(u.email) like :q) "
            + "and (:role is null or u.role = :role) "
            + "and (:locked is null "
            + "or (:locked = true and (u.locked = true or (u.lockedUntil is not null and u.lockedUntil > :now))) "
            + "or (:locked = false and u.locked = false and (u.lockedUntil is null or u.lockedUntil <= :now)))")
    Page<User> search(@Param("q") String q, @Param("role") Role role, @Param("locked") Boolean locked,
                      @Param("now") Instant now, Pageable pageable);

    long countByRoleAndCreatedAtGreaterThanEqual(Role role, Instant from);

    long countByRole(Role role);
}
