package com.studytalk.call;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CallLogRepository extends JpaRepository<CallLog, Long> {
    @Query("""
            select log from CallLog log
            where log.firstUsername = :username or log.secondUsername = :username
            order by log.startedAt desc
            """)
    List<CallLog> findRecentForUsername(@Param("username") String username,
                                        org.springframework.data.domain.Pageable pageable);
}
