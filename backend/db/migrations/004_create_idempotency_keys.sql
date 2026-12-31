CREATE TABLE idempotency_keys (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         BIGINT      NOT NULL,
    idempotency_key UUID        NOT NULL,
    request_hash    CHAR(64)    NOT NULL,
    transaction_id  BIGINT,
    response_status INTEGER,
    -- JSON, not JSONB: JSON keeps the text as written, so a replay is identical.
    response_body   JSON,
    status          VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_idempotency_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_idempotency_transaction FOREIGN KEY (transaction_id) REFERENCES transactions (id),

    -- This rule, not application code, stops one key being used twice.
    -- Its index also serves lookups by user and key.
    CONSTRAINT uq_idempotency_user_key UNIQUE (user_id, idempotency_key),

    CONSTRAINT chk_idempotency_status CHECK (status IN ('PROCESSING', 'COMPLETED')),
    CONSTRAINT chk_idempotency_completed CHECK (
        status = 'PROCESSING'
        OR (transaction_id IS NOT NULL AND response_status IS NOT NULL AND response_body IS NOT NULL)
    )
);
