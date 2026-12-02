package com.studytalk.social;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FriendRequestRepository extends JpaRepository<FriendRequest, Long> {
    List<FriendRequest> findByRecipientUsernameOrderByCreatedAtDesc(String username);
    List<FriendRequest> findByRequesterUsernameOrderByCreatedAtDesc(String username);
    Optional<FriendRequest> findByFirstUsernameAndSecondUsername(String firstUsername, String secondUsername);
    boolean existsByFirstUsernameAndSecondUsername(String firstUsername, String secondUsername);
    boolean existsByRequesterUsernameAndRecipientUsername(String requester, String recipient);
    void deleteByFirstUsernameAndSecondUsername(String firstUsername, String secondUsername);
}
