package com.studytalk.call;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CallBlockRepository extends JpaRepository<CallBlock, Long> {
    boolean existsByBlockerUsernameAndBlockedUsername(String blockerUsername, String blockedUsername);
    boolean existsByBlockerUsernameAndBlockedUsernameOrBlockerUsernameAndBlockedUsername(
            String firstBlocker, String firstBlocked, String secondBlocker, String secondBlocked);
    List<CallBlock> findByBlockerUsernameOrderByCreatedAtDesc(String blockerUsername);
    void deleteByBlockerUsernameAndBlockedUsername(String blockerUsername, String blockedUsername);
}
