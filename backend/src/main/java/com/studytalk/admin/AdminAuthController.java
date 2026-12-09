package com.studytalk.admin;

import com.studytalk.admin.AdminDtos.AdminAuthResponse;
import com.studytalk.admin.AdminDtos.AdminLoginRequest;
import com.studytalk.admin.AdminDtos.BootstrapRequest;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin")
public class AdminAuthController {
    private final AdminAuthService adminAuthService;
    private final AdminAuthRateLimiter rateLimiter;

    public AdminAuthController(AdminAuthService adminAuthService, AdminAuthRateLimiter rateLimiter) {
        this.adminAuthService = adminAuthService;
        this.rateLimiter = rateLimiter;
    }

    @PostMapping("/bootstrap")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminAuthResponse bootstrap(
            @Valid @RequestBody BootstrapRequest request, HttpServletRequest httpRequest) {
        rateLimiter.checkBootstrap(httpRequest.getRemoteAddr());
        return adminAuthService.bootstrap(request);
    }

    @PostMapping("/auth/login")
    public AdminAuthResponse login(
            @Valid @RequestBody AdminLoginRequest request, HttpServletRequest httpRequest) {
        rateLimiter.checkLogin(httpRequest.getRemoteAddr(), request.email());
        return adminAuthService.login(request);
    }
}
