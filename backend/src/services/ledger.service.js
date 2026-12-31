// Moves money between two wallets: one debit entry, one credit entry and both
// balances. The caller must already have opened a database transaction on this
// client, so these writes commit or roll back together with everything else.
export const postDoubleEntry = async (client, {
    transactionId,
    senderWalletId,
    recipientWalletId,
    amountKobo,
    afterDebitEntry = () => {}
}) => {
    await client.query(
        `INSERT INTO ledger_entries (transaction_id, wallet_id, direction, amount_kobo)
         VALUES ($1, $2, 'DEBIT', $3)`,
        [transactionId, senderWalletId, amountKobo]
    );

    // The failure simulation throws here, when the transfer is half written.
    afterDebitEntry();

    await client.query(
        `INSERT INTO ledger_entries (transaction_id, wallet_id, direction, amount_kobo)
         VALUES ($1, $2, 'CREDIT', $3)`,
        [transactionId, recipientWalletId, amountKobo]
    );

    await client.query(
        "UPDATE wallets SET balance_kobo = balance_kobo - $1 WHERE id = $2",
        [amountKobo, senderWalletId]
    );

    await client.query(
        "UPDATE wallets SET balance_kobo = balance_kobo + $1 WHERE id = $2",
        [amountKobo, recipientWalletId]
    );
};
