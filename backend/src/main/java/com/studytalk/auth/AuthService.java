package com.studytalk.auth;

import com.studytalk.auth.AuthDtos.AuthResponse;
import com.studytalk.auth.AuthDtos.LoginRequest;
import com.studytalk.auth.AuthDtos.RegisterRequest;
import com.studytalk.security.JwtService;
import com.studytalk.user.Student;
import com.studytalk.user.UserRepository;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private static final char[] USERNAME_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ".toCharArray();
    private final SecureRandom random = new SecureRandom();
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final long expirationMs;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${studytalk.jwt.expiration}") long expirationMs) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.expirationMs = expirationMs;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        validateBcryptPassword(request.password());
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }
        String username = generateUsername();
        Student student = userRepository.save(new Student(
                username, email, passwordEncoder.encode(request.password()), request.displayName().trim()));
        return createResponse(student);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        validateBcryptPassword(request.password());
        Student student = userRepository.findByEmailIgnoreCase(request.email().trim())
                .filter(candidate -> passwordEncoder.matches(request.password(), candidate.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect."));
        return createResponse(student);
    }

    private void validateBcryptPassword(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must not exceed 72 UTF-8 bytes.");
        }
    }

    private String generateUsername() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder username = new StringBuilder("ST-");
            for (int i = 0; i < 8; i++) {
                username.append(USERNAME_ALPHABET[random.nextInt(USERNAME_ALPHABET.length)]);
            }
            if (!userRepository.existsByUsernameIgnoreCase(username.toString())) {
                return username.toString();
            }
        }
        throw new IllegalStateException("Could not allocate a unique student username.");
    }

    private AuthResponse createResponse(Student student) {
        return new AuthResponse(jwtService.issueToken(student.getUsername()),
                expirationMs / 1000, com.studytalk.user.StudentDtos.PublicProfile.from(student));
    }
}
