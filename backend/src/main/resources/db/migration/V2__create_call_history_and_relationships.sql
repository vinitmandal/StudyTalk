CREATE TABLE call_logs (
    id BIGINT NOT NULL AUTO_INCREMENT,
    first_username VARCHAR(20) NOT NULL,
    second_username VARCHAR(20) NOT NULL,
    started_at TIMESTAMP(6) NOT NULL,
    ended_at TIMESTAMP(6) NULL,
    duration_seconds BIGINT NULL,
    ended_by_username VARCHAR(20) NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_call_logs_first_student FOREIGN KEY (first_username) REFERENCES students (username),
    CONSTRAINT fk_call_logs_second_student FOREIGN KEY (second_username) REFERENCES students (username),
    CONSTRAINT fk_call_logs_ended_by_student FOREIGN KEY (ended_by_username) REFERENCES students (username),
    INDEX idx_call_logs_first_started (first_username, started_at),
    INDEX idx_call_logs_second_started (second_username, started_at)
);

CREATE TABLE call_friends (
    id BIGINT NOT NULL AUTO_INCREMENT,
    first_username VARCHAR(20) NOT NULL,
    second_username VARCHAR(20) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_call_friends_pair UNIQUE (first_username, second_username),
    CONSTRAINT ck_call_friends_order CHECK (first_username < second_username),
    CONSTRAINT fk_call_friends_first_student FOREIGN KEY (first_username) REFERENCES students (username),
    CONSTRAINT fk_call_friends_second_student FOREIGN KEY (second_username) REFERENCES students (username)
);

CREATE TABLE call_blocks (
    id BIGINT NOT NULL AUTO_INCREMENT,
    blocker_username VARCHAR(20) NOT NULL,
    blocked_username VARCHAR(20) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_call_blocks_pair UNIQUE (blocker_username, blocked_username),
    CONSTRAINT ck_call_blocks_distinct_users CHECK (blocker_username <> blocked_username),
    CONSTRAINT fk_call_blocks_blocker FOREIGN KEY (blocker_username) REFERENCES students (username),
    CONSTRAINT fk_call_blocks_blocked FOREIGN KEY (blocked_username) REFERENCES students (username)
);
