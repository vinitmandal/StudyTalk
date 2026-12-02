package com.studytalk.call;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;

@Entity
@Table(name = "call_blocks", uniqueConstraints = @UniqueConstraint(
        name = "uk_call_blocks_pair", columnNames = {"blocker_username", "blocked_username"}))
public class CallBlock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "blocker_username", nullable = false, length = 20)
    private String blockerUsername;

    @Column(name = "blocked_username", nullable = false, length = 20)
    private String blockedUsername;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected CallBlock() {}

    public CallBlock(String blockerUsername, String blockedUsername) {
        this.blockerUsername = blockerUsername;
        this.blockedUsername = blockedUsername;
    }

    @PrePersist
    void setCreatedAt() { createdAt = Instant.now(); }

    public String getBlockerUsername() { return blockerUsername; }
    public String getBlockedUsername() { return blockedUsername; }
    public Instant getCreatedAt() { return createdAt; }
}
