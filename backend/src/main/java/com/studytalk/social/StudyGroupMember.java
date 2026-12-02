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
@Table(name = "study_group_members", uniqueConstraints = @UniqueConstraint(
        name = "uk_study_group_members_pair", columnNames = {"group_id", "username"}))
public class StudyGroupMember {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "group_id", nullable = false)
    private Long groupId;

    @Column(nullable = false, length = 20)
    private String username;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private Instant joinedAt;

    protected StudyGroupMember() {}

    public StudyGroupMember(Long groupId, String username) {
        this.groupId = groupId;
        this.username = username;
    }

    @PrePersist
    void setJoinedAt() { joinedAt = Instant.now(); }

    public Long getGroupId() { return groupId; }
    public String getUsername() { return username; }
    public Instant getJoinedAt() { return joinedAt; }
}
