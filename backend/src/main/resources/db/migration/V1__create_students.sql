CREATE TABLE students (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(20) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(60) NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    bio VARCHAR(500) NOT NULL DEFAULT '',
    visibility VARCHAR(30) NOT NULL DEFAULT 'USERNAME',
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_students_username UNIQUE (username),
    CONSTRAINT uk_students_email UNIQUE (email)
);
