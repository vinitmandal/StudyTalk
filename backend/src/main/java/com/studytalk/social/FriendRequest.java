package com.studytalk.social;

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
@Table(name = "friend_requests", uniqueConstraints = @UniqueConstraint(
        name = "uk_friend_requests_pair", columnNames = {"first_username", "second_username"}))
public class FriendRequest {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "first_username", nullable = false, length = 20)
    private String firstUsername;

    @Column(name = "second_username", nullable = false, length = 20)
    private String secondUsername;

    @Column(name = "requester_username", nullable = false, length = 20)
    private String requesterUsername;

    @Column(name = "recipient_username", nullable = false, length = 20)
    private String recipientUsername;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected FriendRequest() {}

    public FriendRequest(String requesterUsername, String recipientUsername) {
        this.firstUsername = requesterUsername.compareTo(recipientUsername) < 0
                ? requesterUsername : recipientUsername;
        this.secondUsername = requesterUsername.compareTo(recipientUsername) < 0
                ? recipientUsername : requesterUsername;
        this.requesterUsername = requesterUsername;
        this.recipientUsername = recipientUsername;
    }

    @PrePersist
    void setCreatedAt() {
        createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public String getFirstUsername() { return firstUsername; }
    public String getSecondUsername() { return secondUsername; }
    public String getRequesterUsername() { return requesterUsername; }
    public String getRecipientUsername() { return recipientUsername; }
    public Instant getCreatedAt() { return createdAt; }
}
