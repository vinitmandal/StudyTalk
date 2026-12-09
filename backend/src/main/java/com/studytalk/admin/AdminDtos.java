package com.studytalk.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class AdminDtos {
    private AdminDtos() {}

    public record BootstrapRequest(
            @NotBlank @Size(max = 255) String setupKey,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 12, max = 72) String password,
            @NotBlank @Size(max = 80) String displayName) {}

    public record AdminLoginRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 72) String password) {}

    public record AdminProfile(
            Long id, String username, String email, String displayName, boolean active, Instant createdAt) {
        public static AdminProfile from(CentralAdmin admin) {
            return new AdminProfile(
                    admin.getId(), admin.getUsername(), admin.getEmail(),
                    admin.getDisplayName(), admin.isActive(), admin.getCreatedAt());
        }
    }

    public record AdminAuthResponse(String accessToken, long expiresInSeconds, AdminProfile admin) {}
}

