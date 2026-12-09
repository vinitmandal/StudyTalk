CREATE TABLE colleges (
    id BIGINT NOT NULL AUTO_INCREMENT,
    official_name VARCHAR(200) NOT NULL,
    short_name VARCHAR(30) NOT NULL,
    state VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    official_website VARCHAR(500) NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL,
    updated_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_colleges_official_name UNIQUE (official_name),
    CONSTRAINT uk_colleges_short_name UNIQUE (short_name)
);

CREATE TABLE college_courses (
    id BIGINT NOT NULL AUTO_INCREMENT,
    college_id BIGINT NOT NULL,
    name VARCHAR(150) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    CONSTRAINT uk_college_courses_college_name UNIQUE (college_id, name),
    CONSTRAINT fk_college_courses_college FOREIGN KEY (college_id) REFERENCES colleges (id)
);

CREATE TABLE college_departments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    college_id BIGINT NOT NULL,
    course_id BIGINT NULL,
    name VARCHAR(150) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    CONSTRAINT uk_college_departments_college_course_name
        UNIQUE (college_id, course_id, name),
    CONSTRAINT fk_college_departments_college FOREIGN KEY (college_id) REFERENCES colleges (id),
    CONSTRAINT fk_college_departments_course FOREIGN KEY (course_id) REFERENCES college_courses (id)
);

CREATE TABLE central_admin_accounts (
    id BIGINT NOT NULL AUTO_INCREMENT,
    username VARCHAR(40) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(60) NOT NULL,
    display_name VARCHAR(80) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    singleton_key BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_central_admin_accounts_username UNIQUE (username),
    CONSTRAINT uk_central_admin_accounts_email UNIQUE (email),
    CONSTRAINT uk_central_admin_accounts_singleton UNIQUE (singleton_key)
);

