package com.studytalk.social;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatAttachmentRepository extends JpaRepository<ChatAttachment, Long> {
    Optional<ChatAttachment> findByMessageId(Long messageId);
}
