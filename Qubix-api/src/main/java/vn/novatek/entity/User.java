package vn.novatek.entity;

import jakarta.persistence.*;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import vn.novatek.enums.*;

@Entity
@Table(name = "users")
@Getter @Setter @NoArgsConstructor
public class User {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String email;
    @Column(nullable = false)
    private String passwordHash;
    @Column(nullable = false)
    private String fullName;
    private String phone;
    @Enumerated(EnumType.STRING) @Column(nullable = false)
    private Role role;
    private boolean locked;
    private boolean mustChangePassword;
    private int tokenVersion;
    private int failedAttempts;
    private Instant lockedUntil;
    private String oauthProvider;
    private String oauthSubject;
    @Column(nullable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() { if (createdAt == null) createdAt = Instant.now(); }

    public boolean admin() { return role == Role.ADMIN; }
    public void bumpTokenVersion() { tokenVersion++; }
}
