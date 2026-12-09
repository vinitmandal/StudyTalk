package com.studytalk.admin;

import com.studytalk.admin.AdminDtos.AdminAuthResponse;
import com.studytalk.admin.AdminDtos.AdminLoginRequest;
import com.studytalk.admin.AdminDtos.AdminProfile;
import com.studytalk.admin.AdminDtos.BootstrapRequest;
import com.studytalk.security.JwtService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AdminAuthService {
    private final CentralAdminRepository adminRepository;
    private final CentralAdminBootstrapStateRepository bootstrapStateRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final String setupKey;
    private final long expirationMs;

    public AdminAuthService(
            CentralAdminRepository adminRepository,
            CentralAdminBootstrapStateRepository bootstrapStateRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${studytalk.admin.setup-key:}") String setupKey,
            @Value("${studytalk.jwt.expiration}") long expirationMs) {
        this.adminRepository = adminRepository;
        this.bootstrapStateRepository = bootstrapStateRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.setupKey = setupKey;
        this.expirationMs = expirationMs;
    }

    @Transactional
    public AdminAuthResponse bootstrap(BootstrapRequest request) {
        CentralAdminBootstrapState bootstrapState = bootstrapStateRepository.findSingletonForUpdate()
                .orElseThrow(() -> new IllegalStateException("Central Admin bootstrap state is missing."));
        if (bootstrapState.isBootstrapUsed() || adminRepository.count() > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Central Admin bootstrap is already disabled.");
        }
        if (setupKey.isBlank()
                || !MessageDigest.isEqual(
                        setupKey.getBytes(StandardCharsets.UTF_8),
                        request.setupKey().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Invalid Central Admin setup key.");
        }
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (adminRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A Central Admin with this email already exists.");
        }
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must not exceed 72 UTF-8 bytes.");
        }
        CentralAdmin admin = adminRepository.save(new CentralAdmin(
                "CENTRAL_ADMIN",
                email,
                passwordEncoder.encode(request.password()),
                request.displayName().trim()));
        bootstrapState.markBootstrapUsed();
        return createResponse(admin);
    }

    @Transactional(readOnly = true)
    public AdminAuthResponse login(AdminLoginRequest request) {
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        CentralAdmin admin = adminRepository.findByEmailIgnoreCase(email)
                .filter(CentralAdmin::isActive)
                .filter(candidate -> passwordEncoder.matches(request.password(), candidate.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Email or password is incorrect."));
        return createResponse(admin);
    }

    private AdminAuthResponse createResponse(CentralAdmin admin) {
        String token = jwtService.issueToken(admin.getUsername(), "ROLE_CENTRAL_ADMIN");
        return new AdminAuthResponse(token, expirationMs / 1000, AdminProfile.from(admin));
    }
}
