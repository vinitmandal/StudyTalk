package com.studytalk.call;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.Duration;
import java.time.Instant;

@Entity
@Table(name = "call_logs")
public class CallLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "first_username", nullable = false, length = 20)
    private String firstUsername;

    @Column(name = "second_username", nullable = false, length = 20)
    private String secondUsername;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "duration_seconds")
    private Long durationSeconds;

    @Column(name = "ended_by_username", length = 20)
    private String endedByUsername;

    protected CallLog() {}

    public CallLog(String firstUsername, String secondUsername) {
        this.firstUsername = firstUsername;
        this.secondUsername = secondUsername;
    }

    @PrePersist
    void setStartedAt() {
        startedAt = Instant.now();
    }

    public void finish(String endedByUsername) {
        if (endedAt != null) return;
        endedAt = Instant.now();
        durationSeconds = Math.max(0, Duration.between(startedAt, endedAt).toSeconds());
        this.endedByUsername = endedByUsername;
    }

    public boolean includes(String username) {
        return firstUsername.equals(username) || secondUsername.equals(username);
    }

    public String peerOf(String username) {
        if (firstUsername.equals(username)) return secondUsername;
        if (secondUsername.equals(username)) return firstUsername;
        throw new IllegalArgumentException("Student is not a participant in this call.");
    }

    public Long getId() { return id; }
    public String getFirstUsername() { return firstUsername; }
    public String getSecondUsername() { return secondUsername; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public Long getDurationSeconds() { return durationSeconds; }
    public String getEndedByUsername() { return endedByUsername; }
}
