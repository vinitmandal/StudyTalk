package com.studytalk.admin;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "central_admin_bootstrap_state")
public class CentralAdminBootstrapState {
    @Id
    private Long id;

    @Column(name = "bootstrap_used", nullable = false)
    private boolean bootstrapUsed;

    protected CentralAdminBootstrapState() {}

    public boolean isBootstrapUsed() {
        return bootstrapUsed;
    }

    public void markBootstrapUsed() {
        bootstrapUsed = true;
    }
}
