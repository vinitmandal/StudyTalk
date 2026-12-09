package com.studytalk.security;

import com.studytalk.admin.CentralAdminRepository;
import com.studytalk.user.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final CentralAdminRepository centralAdminRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository,
            CentralAdminRepository centralAdminRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.centralAdminRepository = centralAdminRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header != null && header.startsWith("Bearer ")) {
            String token = header.substring(7);
            try {
                String username = jwtService.extractUsername(token);
                String role = jwtService.extractRole(token);
                if (SecurityContextHolder.getContext().getAuthentication() == null
                        && jwtService.isValid(token, username)) {
                    UserDetails principal;
                    if ("ROLE_CENTRAL_ADMIN".equals(role)) {
                        if (centralAdminRepository.findByUsernameIgnoreCase(username)
                                .filter(com.studytalk.admin.CentralAdmin::isActive).isEmpty()) {
                            filterChain.doFilter(request, response);
                            return;
                        }
                        principal = User.withUsername(username).password("")
                                .authorities("ROLE_CENTRAL_ADMIN").build();
                    } else if ("ROLE_STUDENT".equals(role)
                            && userRepository.existsByUsernameIgnoreCase(username)) {
                        principal = User.withUsername(username).password("")
                                .authorities("ROLE_STUDENT").build();
                    } else {
                        filterChain.doFilter(request, response);
                        return;
                    }
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            } catch (JwtException | IllegalArgumentException exception) {
                SecurityContextHolder.clearContext();
                response.sendError(HttpServletResponse.SC_UNAUTHORIZED, "Invalid or expired access token.");
                return;
            }
        }
        filterChain.doFilter(request, response);
    }
}
