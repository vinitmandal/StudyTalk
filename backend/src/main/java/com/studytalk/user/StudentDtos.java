package com.studytalk.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;

public final class StudentDtos {
    private StudentDtos() {}

    public record PublicProfile(String username, String displayName, String bio, String visibility, Instant joinedAt) {
        public static PublicProfile from(Student student) {
            return new PublicProfile(student.getUsername(), student.getDisplayName(),
                    student.getBio(), student.getVisibility(), student.getCreatedAt());
        }
    }

    public record UpdateProfile(
            @NotBlank @Size(max = 80) String displayName,
            @Size(max = 500) String bio,
            @NotBlank String visibility) {}

    public record SearchResult(String username, String displayName, String bio) {
        public static SearchResult from(Student student) {
            return new SearchResult(student.getUsername(),
                    "PUBLIC".equals(student.getVisibility()) ? student.getDisplayName() : null,
                    "PUBLIC".equals(student.getVisibility()) ? student.getBio() : null);
        }
    }
}
