package com.studytalk.call;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CallFriendRepository extends JpaRepository<CallFriend, Long> {
    boolean existsByFirstUsernameAndSecondUsername(String firstUsername, String secondUsername);
    void deleteByFirstUsernameAndSecondUsername(String firstUsername, String secondUsername);
    List<CallFriend> findByFirstUsernameOrSecondUsername(String firstUsername, String secondUsername);
}
