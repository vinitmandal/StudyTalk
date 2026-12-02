package com.studytalk.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.studytalk.user.StudentDtos.PublicProfile;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 12, max = 72) String password,
            @NotBlank @Size(max = 80) String displayName) {}

    public record LoginRequest(@NotBlank @Email @Size(max = 254) String email, @NotBlank String password) {}

    public record AuthResponse(String accessToken, long expiresInSeconds, PublicProfile student) {}
}
