package com.studytalk.college;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "colleges")
public class College {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 200)
    private String officialName;

    @Column(nullable = false, unique = true, length = 30)
    private String shortName;

    @Column(nullable = false, length = 100)
    private String state;

    @Column(nullable = false, length = 100)
    private String city;

    @Column(length = 500)
    private String officialWebsite;

    @Column(nullable = false)
    private boolean active = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void setCreatedAt() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void setUpdatedAt() {
        updatedAt = Instant.now();
    }

    protected College() {}

    public College(String officialName, String shortName, String state, String city,
                   String officialWebsite, boolean active) {
        this.officialName = officialName;
        this.shortName = shortName;
        this.state = state;
        this.city = city;
        this.officialWebsite = officialWebsite;
        this.active = active;
    }

    public Long getId() { return id; }
    public String getOfficialName() { return officialName; }
    public String getShortName() { return shortName; }
    public String getState() { return state; }
    public String getCity() { return city; }
    public String getOfficialWebsite() { return officialWebsite; }
    public boolean isActive() { return active; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(String officialName, String shortName, String state, String city,
                       String officialWebsite, boolean active) {
        this.officialName = officialName;
        this.shortName = shortName;
        this.state = state;
        this.city = city;
        this.officialWebsite = officialWebsite;
        this.active = active;
    }
}

