CREATE TABLE central_admin_bootstrap_state (
    id BIGINT NOT NULL PRIMARY KEY,
    bootstrap_used BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO central_admin_bootstrap_state (id, bootstrap_used)
VALUES (1, FALSE);

UPDATE central_admin_bootstrap_state
SET bootstrap_used = TRUE
WHERE id = 1
  AND EXISTS (SELECT 1 FROM central_admin_accounts);
