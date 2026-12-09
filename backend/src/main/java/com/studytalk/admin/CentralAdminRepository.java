package com.studytalk.admin;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CentralAdminRepository extends JpaRepository<CentralAdmin, Long> {
    Optional<CentralAdmin> findByEmailIgnoreCase(String email);
    Optional<CentralAdmin> findByUsernameIgnoreCase(String username);
    boolean existsByEmailIgnoreCase(String email);
}

