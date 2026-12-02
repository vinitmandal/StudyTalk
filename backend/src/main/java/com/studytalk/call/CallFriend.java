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
@Table(name = "call_friends", uniqueConstraints = @UniqueConstraint(
        name = "uk_call_friends_pair", columnNames = {"first_username", "second_username"}))
public class CallFriend {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "first_username", nullable = false, length = 20)
    private String firstUsername;

    @Column(name = "second_username", nullable = false, length = 20)
    private String secondUsername;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected CallFriend() {}

    public CallFriend(String firstUsername, String secondUsername) {
        this.firstUsername = firstUsername;
        this.secondUsername = secondUsername;
    }

    @PrePersist
    void setCreatedAt() { createdAt = Instant.now(); }

    public String getFirstUsername() { return firstUsername; }
    public String getSecondUsername() { return secondUsername; }
    public Instant getCreatedAt() { return createdAt; }
}
