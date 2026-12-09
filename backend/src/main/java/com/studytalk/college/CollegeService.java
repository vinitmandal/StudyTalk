package com.studytalk.college;

import com.studytalk.college.CollegeDtos.CollegeItem;
import com.studytalk.college.CollegeDtos.CollegeRequest;
import com.studytalk.college.CollegeDtos.CourseInput;
import com.studytalk.college.CollegeDtos.DepartmentInput;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CollegeService {
    private final CollegeRepository collegeRepository;
    private final CollegeCourseRepository courseRepository;
    private final CollegeDepartmentRepository departmentRepository;

    public CollegeService(
            CollegeRepository collegeRepository,
            CollegeCourseRepository courseRepository,
            CollegeDepartmentRepository departmentRepository) {
        this.collegeRepository = collegeRepository;
        this.courseRepository = courseRepository;
        this.departmentRepository = departmentRepository;
    }

    @Transactional(readOnly = true)
    public List<CollegeItem> activeColleges() {
        return collegeRepository.findByActiveTrueOrderByOfficialNameAsc().stream()
                .map(this::toItemWithActiveRelations)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CollegeItem> allColleges() {
        return collegeRepository.findAll().stream()
                .map(this::toItem)
                .toList();
    }

    @Transactional(readOnly = true)
    public CollegeItem get(long collegeId) {
        return toItem(requireCollege(collegeId));
    }

    @Transactional
    public CollegeItem create(CollegeRequest request) {
        College college = collegeRepository.save(new College(
                request.officialName().trim(),
                request.shortName().trim(),
                request.state().trim(),
                request.city().trim(),
                normalizeWebsite(request.officialWebsite()),
                request.active()));
        replaceRelations(college, request.courses(), request.departments(), Map.of());
        return toItem(college);
    }

    @Transactional
    public CollegeItem update(long collegeId, CollegeRequest request) {
        College college = requireCollege(collegeId);
        Map<Long, String> oldCourseNames = new LinkedHashMap<>();
        for (CollegeCourse course : courseRepository.findByCollegeIdOrderByNameAsc(collegeId)) {
            oldCourseNames.put(course.getId(), course.getName());
        }

        college.update(
                request.officialName().trim(),
                request.shortName().trim(),
                request.state().trim(),
                request.city().trim(),
                normalizeWebsite(request.officialWebsite()),
                request.active());
        collegeRepository.save(college);

        departmentRepository.deleteAll(
                departmentRepository.findByCollegeIdOrderByNameAsc(collegeId));
        courseRepository.deleteAll(courseRepository.findByCollegeIdOrderByNameAsc(collegeId));

        replaceRelations(college, request.courses(), request.departments(), oldCourseNames);
        return toItem(college);
    }

    @Transactional
    public CollegeItem activate(long collegeId) {
        College college = requireCollege(collegeId);
        college.update(college.getOfficialName(), college.getShortName(), college.getState(),
                college.getCity(), college.getOfficialWebsite(), true);
        return toItem(collegeRepository.save(college));
    }

    @Transactional
    public CollegeItem deactivate(long collegeId) {
        College college = requireCollege(collegeId);
        college.update(college.getOfficialName(), college.getShortName(), college.getState(),
                college.getCity(), college.getOfficialWebsite(), false);
        return toItem(collegeRepository.save(college));
    }

    private College requireCollege(long collegeId) {
        return collegeRepository.findById(collegeId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "College was not found."));
    }

    private void replaceRelations(
            College college,
            List<CourseInput> courseInputs,
            List<DepartmentInput> departmentInputs,
            Map<Long, String> oldCourseNames) {
        Map<String, CollegeCourse> coursesByName = new LinkedHashMap<>();
        for (CourseInput input : courseInputs == null ? List.<CourseInput>of() : courseInputs) {
            CollegeCourse course = courseRepository.save(
                    new CollegeCourse(college, input.name().trim(), input.active()));
            coursesByName.put(course.getName(), course);
        }

        for (DepartmentInput input : departmentInputs == null ? List.<DepartmentInput>of() : departmentInputs) {
            CollegeCourse course = null;
            if (input.courseId() != null) {
                String courseName = oldCourseNames.get(input.courseId());
                if (courseName == null) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Department course ID is not part of this college.");
                }
                course = coursesByName.get(courseName);
                if (course == null) {
                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Department course ID is not part of this college.");
                }
            }
            departmentRepository.save(
                    new CollegeDepartment(college, course, input.name().trim(), input.active()));
        }
    }

    private CollegeItem toItem(College college) {
        List<CollegeDtos.CourseItem> courses = courseRepository
                .findByCollegeIdOrderByNameAsc(college.getId())
                .stream()
                .map(course -> new CollegeDtos.CourseItem(
                        course.getId(), course.getName(), course.isActive()))
                .toList();
        List<CollegeDtos.DepartmentItem> departments = departmentRepository
                .findByCollegeIdOrderByNameAsc(college.getId())
                .stream()
                .map(department -> new CollegeDtos.DepartmentItem(
                        department.getId(),
                        department.getCourse() == null ? null : department.getCourse().getId(),
                        department.getName(),
                        department.isActive()))
                .toList();
        return new CollegeItem(
                college.getId(), college.getOfficialName(), college.getShortName(),
                college.getState(), college.getCity(), college.getOfficialWebsite(),
                college.isActive(), courses, departments);
    }

    private CollegeItem toItemWithActiveRelations(College college) {
        List<CollegeDtos.CourseItem> courses = courseRepository
                .findByCollegeIdAndActiveTrueOrderByNameAsc(college.getId())
                .stream()
                .map(course -> new CollegeDtos.CourseItem(
                        course.getId(), course.getName(), true))
                .toList();
        List<CollegeDtos.DepartmentItem> departments = departmentRepository
                .findByCollegeIdAndActiveTrueOrderByNameAsc(college.getId())
                .stream()
                .map(department -> new CollegeDtos.DepartmentItem(
                        department.getId(),
                        department.getCourse() == null ? null : department.getCourse().getId(),
                        department.getName(),
                        true))
                .toList();
        return new CollegeItem(
                college.getId(), college.getOfficialName(), college.getShortName(),
                college.getState(), college.getCity(), college.getOfficialWebsite(),
                true, courses, departments);
    }

    private static String normalizeWebsite(String website) {
        if (website == null) return null;
        String trimmed = website.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

