package com.studytalk.user;

import com.studytalk.user.StudentDtos.PublicProfile;
import com.studytalk.user.StudentDtos.UpdateProfile;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ProfileController {
    private final UserRepository userRepository;

    public ProfileController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/me")
    @Transactional(readOnly = true)
    public PublicProfile currentProfile(Principal principal) {
        return PublicProfile.from(findStudent(principal.getName()));
    }

    @PatchMapping("/me")
    @Transactional
    public PublicProfile updateProfile(Principal principal, @Valid @RequestBody UpdateProfile update) {
        Student student = findStudent(principal.getName());
        String visibility = update.visibility().trim().toUpperCase(Locale.ROOT);
        if (!visibility.equals("USERNAME") && !visibility.equals("PUBLIC")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Visibility must be USERNAME or PUBLIC.");
        }
        student.setDisplayName(update.displayName().trim());
        student.setBio(update.bio() == null ? "" : update.bio().trim());
        student.setVisibility(visibility);
        return PublicProfile.from(student);
    }

    @GetMapping("/users")
    @Transactional(readOnly = true)
    public List<StudentDtos.SearchResult> searchUsers(
            @RequestParam("query") String query, Principal principal) {
        String normalized = query.trim().toUpperCase(Locale.ROOT);
        if (normalized.length() < 3 || normalized.length() > 20) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Search requires 3 to 20 username characters.");
        }
        return userRepository.findTop20ByUsernameStartingWithIgnoreCaseOrderByUsernameAsc(normalized).stream()
                .filter(student -> !student.getUsername().equalsIgnoreCase(principal.getName()))
                .map(StudentDtos.SearchResult::from)
                .toList();
    }

    private Student findStudent(String username) {
        return userRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Student account was not found."));
    }
}
