-- 1. Every wallet: the stored balance must equal credits minus debits.
SELECT
    w.wallet_number,
    w.balance_kobo,
    COALESCE(SUM(CASE l.direction WHEN 'CREDIT' THEN l.amount_kobo
                                  WHEN 'DEBIT' THEN -l.amount_kobo END), 0)::BIGINT AS ledger_kobo,
    w.balance_kobo = COALESCE(SUM(CASE l.direction WHEN 'CREDIT' THEN l.amount_kobo
                                                   WHEN 'DEBIT' THEN -l.amount_kobo END), 0) AS matches
FROM wallets w
LEFT JOIN ledger_entries l ON l.wallet_id = w.id
GROUP BY w.id
ORDER BY w.id;

-- 2. The whole system: total debits must equal total credits.
SELECT
    COALESCE(SUM(amount_kobo) FILTER (WHERE direction = 'DEBIT'), 0)::BIGINT AS total_debits,
    COALESCE(SUM(amount_kobo) FILTER (WHERE direction = 'CREDIT'), 0)::BIGINT AS total_credits,
    COALESCE(SUM(amount_kobo) FILTER (WHERE direction = 'DEBIT'), 0)
        = COALESCE(SUM(amount_kobo) FILTER (WHERE direction = 'CREDIT'), 0) AS matches
FROM ledger_entries;
