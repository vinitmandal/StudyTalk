package com.studytalk.social;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "chat_messages")
public class ChatMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sender_username", nullable = false, length = 20)
    private String senderUsername;

    @Column(name = "recipient_username", nullable = false, length = 20)
    private String recipientUsername;

    @Column(name = "group_id")
    private Long groupId;

    @Column(name = "message_text", length = 4000)
    private String text;

    @Column(name = "attachment_name", length = 255)
    private String attachmentName;

    @Column(name = "attachment_content_type", length = 100)
    private String attachmentContentType;

    @Column(name = "attachment_size")
    private Long attachmentSize;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected ChatMessage() {}

    public ChatMessage(
            String senderUsername, String recipientUsername, String text,
            String attachmentName, String attachmentContentType, Long attachmentSize) {
        this.senderUsername = senderUsername;
        this.recipientUsername = recipientUsername;
        this.groupId = null;
        this.text = text;
        this.attachmentName = attachmentName;
        this.attachmentContentType = attachmentContentType;
        this.attachmentSize = attachmentSize;
    }

    public ChatMessage(
            String senderUsername, Long groupId, String text,
            String attachmentName, String attachmentContentType, Long attachmentSize) {
        this.senderUsername = senderUsername;
        this.recipientUsername = senderUsername;
        this.groupId = groupId;
        this.text = text;
        this.attachmentName = attachmentName;
        this.attachmentContentType = attachmentContentType;
        this.attachmentSize = attachmentSize;
    }

    @PrePersist
    void setCreatedAt() {
        createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getSenderUsername() { return senderUsername; }
    public String getRecipientUsername() { return recipientUsername; }
    public Long getGroupId() { return groupId; }
    public String getText() { return text; }
    public String getAttachmentName() { return attachmentName; }
    public String getAttachmentContentType() { return attachmentContentType; }
    public Long getAttachmentSize() { return attachmentSize; }
    public Instant getCreatedAt() { return createdAt; }
}
