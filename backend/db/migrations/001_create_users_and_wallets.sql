CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE wallets (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id       BIGINT,
    wallet_type   VARCHAR(10)  NOT NULL DEFAULT 'USER',
    wallet_number VARCHAR(20)  NOT NULL,
    currency      CHAR(3)      NOT NULL DEFAULT 'NGN',
    balance_kobo  BIGINT       NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_wallets_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT uq_wallets_user UNIQUE (user_id),
    CONSTRAINT uq_wallets_number UNIQUE (wallet_number),
    CONSTRAINT chk_wallets_currency CHECK (currency = 'NGN'),
    CONSTRAINT chk_wallets_type CHECK (wallet_type IN ('USER', 'SYSTEM')),

    -- A user wallet has an owner. The system funding wallet has none.
    CONSTRAINT chk_wallets_owner CHECK ((wallet_type = 'USER') = (user_id IS NOT NULL)),

    -- Only the system funding wallet may go below zero.
    CONSTRAINT chk_wallets_balance CHECK (wallet_type = 'SYSTEM' OR balance_kobo >= 0)
);
