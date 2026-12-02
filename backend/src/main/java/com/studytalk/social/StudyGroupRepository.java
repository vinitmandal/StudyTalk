package com.studytalk.social;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StudyGroupRepository extends JpaRepository<StudyGroup, Long> {
    @Query("""
            select studyGroup from StudyGroup studyGroup
            join StudyGroupMember member on member.groupId = studyGroup.id
            where member.username = :username
            order by studyGroup.createdAt desc
            """)
    List<StudyGroup> findGroupsForMember(@Param("username") String username);
}
