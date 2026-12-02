package com.studytalk.social;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudyGroupMemberRepository extends JpaRepository<StudyGroupMember, Long> {
    boolean existsByGroupIdAndUsername(Long groupId, String username);
    List<StudyGroupMember> findByGroupIdOrderByJoinedAtAsc(Long groupId);
    List<StudyGroupMember> findByUsernameOrderByJoinedAtDesc(String username);
    long countByGroupId(Long groupId);
    long deleteByGroupIdAndUsername(Long groupId, String username);
}
