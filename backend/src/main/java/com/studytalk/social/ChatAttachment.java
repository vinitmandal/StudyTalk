package com.studytalk.social;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "chat_attachments", uniqueConstraints = @UniqueConstraint(
        name = "uk_chat_attachments_message", columnNames = "message_id"))
public class ChatAttachment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "message_id", nullable = false, unique = true)
    private Long messageId;

    @Lob
    @Column(name = "attachment_data", nullable = false)
    private byte[] data;

    protected ChatAttachment() {}

    public ChatAttachment(Long messageId, byte[] data) {
        this.messageId = messageId;
        this.data = data;
    }

    public byte[] getData() { return data; }
}
