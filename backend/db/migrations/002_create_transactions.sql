CREATE TABLE transactions (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference           VARCHAR(50)  NOT NULL,
    sender_wallet_id    BIGINT       NOT NULL,
    recipient_wallet_id BIGINT,
    amount_kobo         BIGINT       NOT NULL,
    currency            CHAR(3)      NOT NULL DEFAULT 'NGN',
    status              VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    failure_reason      VARCHAR(50),
    narration           VARCHAR(100),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_transactions_reference UNIQUE (reference),
    CONSTRAINT fk_transactions_sender FOREIGN KEY (sender_wallet_id) REFERENCES wallets (id),
    CONSTRAINT fk_transactions_recipient FOREIGN KEY (recipient_wallet_id) REFERENCES wallets (id),
    CONSTRAINT chk_transactions_amount CHECK (amount_kobo > 0),
    CONSTRAINT chk_transactions_currency CHECK (currency = 'NGN'),
    CONSTRAINT chk_transactions_different_wallets CHECK (sender_wallet_id <> recipient_wallet_id),
    CONSTRAINT chk_transactions_status
        CHECK (status IN ('PENDING', 'PROCESSING', 'SUCCESSFUL', 'FAILED')),

    -- A reason is required for FAILED and not allowed for anything else.
    CONSTRAINT chk_transactions_failure_reason
        CHECK ((status = 'FAILED') = (failure_reason IS NOT NULL)),

    -- Only a FAILED transfer may lack a recipient, because the wallet
    -- the user typed may not exist.
    CONSTRAINT chk_transactions_recipient
        CHECK (status = 'FAILED' OR recipient_wallet_id IS NOT NULL)
);
