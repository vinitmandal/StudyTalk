package com.studytalk.college;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CollegeDepartmentRepository extends JpaRepository<CollegeDepartment, Long> {
    List<CollegeDepartment> findByCollegeIdOrderByNameAsc(Long collegeId);
    List<CollegeDepartment> findByCollegeIdAndActiveTrueOrderByNameAsc(Long collegeId);
}

