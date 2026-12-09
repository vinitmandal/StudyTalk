package com.studytalk.college;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "college_courses")
public class CollegeCourse {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id", nullable = false)
    private College college;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false)
    private boolean active = true;

    protected CollegeCourse() {}

    public CollegeCourse(College college, String name, boolean active) {
        this.college = college;
        this.name = name;
        this.active = active;
    }

    public Long getId() { return id; }
    public College getCollege() { return college; }
    public String getName() { return name; }
    public boolean isActive() { return active; }

    public void update(String name, boolean active) {
        this.name = name;
        this.active = active;
    }
}

