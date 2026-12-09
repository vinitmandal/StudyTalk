package com.studytalk.admin;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface CentralAdminBootstrapStateRepository
        extends JpaRepository<CentralAdminBootstrapState, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select state from CentralAdminBootstrapState state where state.id = 1")
    Optional<CentralAdminBootstrapState> findSingletonForUpdate();
}
