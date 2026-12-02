CREATE TABLE friend_requests (
    id BIGINT NOT NULL AUTO_INCREMENT,
    first_username VARCHAR(20) NOT NULL,
    second_username VARCHAR(20) NOT NULL,
    requester_username VARCHAR(20) NOT NULL,
    recipient_username VARCHAR(20) NOT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_friend_requests_pair UNIQUE (first_username, second_username),
    CONSTRAINT ck_friend_requests_order CHECK (first_username < second_username),
    CONSTRAINT ck_friend_requests_distinct CHECK (requester_username <> recipient_username),
    CONSTRAINT fk_friend_requests_first FOREIGN KEY (first_username) REFERENCES students (username),
    CONSTRAINT fk_friend_requests_second FOREIGN KEY (second_username) REFERENCES students (username),
    CONSTRAINT fk_friend_requests_requester FOREIGN KEY (requester_username) REFERENCES students (username),
    CONSTRAINT fk_friend_requests_recipient FOREIGN KEY (recipient_username) REFERENCES students (username),
    INDEX idx_friend_requests_recipient (recipient_username, created_at),
    INDEX idx_friend_requests_requester (requester_username, created_at)
);

CREATE TABLE chat_messages (
    id BIGINT NOT NULL AUTO_INCREMENT,
    sender_username VARCHAR(20) NOT NULL,
    recipient_username VARCHAR(20) NOT NULL,
    message_text VARCHAR(4000) NULL,
    attachment_name VARCHAR(255) NULL,
    attachment_content_type VARCHAR(100) NULL,
    attachment_size BIGINT NULL,
    created_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT ck_chat_messages_distinct CHECK (sender_username <> recipient_username),
    CONSTRAINT ck_chat_messages_content CHECK (
        (message_text IS NOT NULL AND message_text <> '') OR attachment_name IS NOT NULL
    ),
    CONSTRAINT fk_chat_messages_sender FOREIGN KEY (sender_username) REFERENCES students (username),
    CONSTRAINT fk_chat_messages_recipient FOREIGN KEY (recipient_username) REFERENCES students (username),
    INDEX idx_chat_messages_sender_recipient_created (sender_username, recipient_username, created_at),
    INDEX idx_chat_messages_recipient_sender_created (recipient_username, sender_username, created_at)
);

CREATE TABLE chat_attachments (
    id BIGINT NOT NULL AUTO_INCREMENT,
    message_id BIGINT NOT NULL,
    attachment_data MEDIUMBLOB NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT uk_chat_attachments_message UNIQUE (message_id),
    CONSTRAINT fk_chat_attachments_message FOREIGN KEY (message_id) REFERENCES chat_messages (id)
);
