package com.studytalk.college;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CollegeCourseRepository extends JpaRepository<CollegeCourse, Long> {
    List<CollegeCourse> findByCollegeIdOrderByNameAsc(Long collegeId);
    List<CollegeCourse> findByCollegeIdAndActiveTrueOrderByNameAsc(Long collegeId);
}

