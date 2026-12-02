CREATE TABLE study_groups (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(60) NOT NULL,
    owner_username VARCHAR(20) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_study_groups_owner FOREIGN KEY (owner_username) REFERENCES students (username)
);

CREATE TABLE study_group_members (
    id BIGINT NOT NULL AUTO_INCREMENT,
    group_id BIGINT NOT NULL,
    username VARCHAR(20) NOT NULL,
    joined_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_study_group_members_pair UNIQUE (group_id, username),
    CONSTRAINT fk_study_group_members_group FOREIGN KEY (group_id) REFERENCES study_groups (id),
    CONSTRAINT fk_study_group_members_student FOREIGN KEY (username) REFERENCES students (username),
    INDEX idx_study_group_members_username (username, joined_at)
);

ALTER TABLE chat_messages DROP CONSTRAINT ck_chat_messages_distinct;

ALTER TABLE chat_messages ADD COLUMN group_id BIGINT NULL;

ALTER TABLE chat_messages
    ADD CONSTRAINT fk_chat_messages_group FOREIGN KEY (group_id) REFERENCES study_groups (id);

CREATE INDEX idx_chat_messages_group_created ON chat_messages (group_id, created_at);
