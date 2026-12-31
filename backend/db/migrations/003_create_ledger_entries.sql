CREATE TABLE ledger_entries (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id BIGINT      NOT NULL,
    wallet_id      BIGINT      NOT NULL,
    direction      VARCHAR(6)  NOT NULL,
    amount_kobo    BIGINT      NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_ledger_transaction FOREIGN KEY (transaction_id) REFERENCES transactions (id),
    CONSTRAINT fk_ledger_wallet FOREIGN KEY (wallet_id) REFERENCES wallets (id),
    CONSTRAINT chk_ledger_amount CHECK (amount_kobo > 0),
    CONSTRAINT chk_ledger_direction CHECK (direction IN ('DEBIT', 'CREDIT')),
    CONSTRAINT uq_ledger_posting UNIQUE (transaction_id, wallet_id, direction)
);

-- Used when adding up one wallet's entries.
CREATE INDEX idx_ledger_entries_wallet ON ledger_entries (wallet_id);

-- Ledger entries are permanent. A mistake is corrected with new entries.
CREATE FUNCTION reject_ledger_change() RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'ledger entries cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_ledger_immutable
    BEFORE UPDATE OR DELETE OR TRUNCATE ON ledger_entries
    FOR EACH STATEMENT EXECUTE FUNCTION reject_ledger_change();

-- SUCCESSFUL and FAILED are final, and SUCCESSFUL needs both ledger entries.
CREATE FUNCTION check_transaction_status() RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.status IN ('SUCCESSFUL', 'FAILED') THEN
        RAISE EXCEPTION 'a % transaction is final', OLD.status
            USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.status = 'SUCCESSFUL' AND NOT (
        EXISTS (SELECT 1 FROM ledger_entries
                WHERE transaction_id = NEW.id AND direction = 'DEBIT'
                  AND wallet_id = NEW.sender_wallet_id AND amount_kobo = NEW.amount_kobo)
        AND
        EXISTS (SELECT 1 FROM ledger_entries
                WHERE transaction_id = NEW.id AND direction = 'CREDIT'
                  AND wallet_id = NEW.recipient_wallet_id AND amount_kobo = NEW.amount_kobo)
    ) THEN
        RAISE EXCEPTION 'a SUCCESSFUL transaction needs a matching debit and credit'
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_transactions_status
    BEFORE INSERT OR UPDATE ON transactions
    FOR EACH ROW EXECUTE FUNCTION check_transaction_status();
