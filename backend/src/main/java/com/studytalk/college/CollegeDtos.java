package com.studytalk.college;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public final class CollegeDtos {
    private CollegeDtos() {}

    public record CourseInput(
            Long id,
            @NotBlank @Size(max = 150) String name,
            @NotNull Boolean active) {}

    public record DepartmentInput(
            Long id,
            Long courseId,
            @NotBlank @Size(max = 150) String name,
            @NotNull Boolean active) {}

    public record CollegeRequest(
            @NotBlank @Size(max = 200) String officialName,
            @NotBlank @Size(max = 30) String shortName,
            @NotBlank @Size(max = 100) String state,
            @NotBlank @Size(max = 100) String city,
            @Size(max = 500) String officialWebsite,
            @NotNull Boolean active,
            @Valid List<CourseInput> courses,
            @Valid List<DepartmentInput> departments) {}

    public record CourseItem(Long id, String name, boolean active) {}

    public record DepartmentItem(Long id, Long courseId, String name, boolean active) {}

    public record CollegeItem(
            Long id, String officialName, String shortName, String state, String city,
            String officialWebsite, boolean active,
            List<CourseItem> courses, List<DepartmentItem> departments) {}
}

