package com.studytalk.social;

import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    @Query("""
            select message from ChatMessage message
            where (message.senderUsername = :first and message.recipientUsername = :second)
               or (message.senderUsername = :second and message.recipientUsername = :first)
            order by message.createdAt desc
            """)
    List<ChatMessage> findConversation(
            @Param("first") String first, @Param("second") String second, Pageable pageable);

    List<ChatMessage> findByGroupIdOrderByCreatedAtDescIdDesc(Long groupId, Pageable pageable);
}
