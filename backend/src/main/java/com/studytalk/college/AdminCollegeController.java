package com.studytalk.college;

import com.studytalk.college.CollegeDtos.CollegeItem;
import com.studytalk.college.CollegeDtos.CollegeRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/colleges")
@PreAuthorize("hasRole('CENTRAL_ADMIN')")
public class AdminCollegeController {
    private final CollegeService collegeService;

    public AdminCollegeController(CollegeService collegeService) {
        this.collegeService = collegeService;
    }

    @GetMapping
    public List<CollegeItem> list() {
        return collegeService.allColleges();
    }

    @GetMapping("/{collegeId}")
    public CollegeItem get(@PathVariable long collegeId) {
        return collegeService.get(collegeId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public CollegeItem create(@Valid @RequestBody CollegeRequest request) {
        return collegeService.create(request);
    }

    @PatchMapping("/{collegeId}")
    public CollegeItem update(
            @PathVariable long collegeId,
            @Valid @RequestBody CollegeRequest request) {
        return collegeService.update(collegeId, request);
    }

    @PostMapping("/{collegeId}/activate")
    public CollegeItem activate(@PathVariable long collegeId) {
        return collegeService.activate(collegeId);
    }

    @PostMapping("/{collegeId}/deactivate")
    public CollegeItem deactivate(@PathVariable long collegeId) {
        return collegeService.deactivate(collegeId);
    }
}
