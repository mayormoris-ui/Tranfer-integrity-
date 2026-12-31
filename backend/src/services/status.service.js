import { pool } from "../config/db.js";
import { ApiError } from "../utils/api-error.js";

// Fixed SQL conditions. User input only ever travels as $1 and $2.
const LOOKUP_CONDITIONS = {
    transaction_id: "t.id = $2",
    reference: "t.reference = $2",
    idempotency_key: `t.id = (
        SELECT transaction_id FROM idempotency_keys
        WHERE user_id = $1 AND idempotency_key = $2
    )`
};

// Finds a transfer that this user sent or received. A transfer between other
// people gives the same 404 as one that does not exist.
export const getTransferStatus = async ({ userId, field, value }) => {
    const { rows } = await pool.query(
        `SELECT t.id, t.reference, t.status, t.amount_kobo,
                t.failure_reason, t.created_at, t.updated_at
         FROM transactions t
         JOIN wallets sender ON sender.id = t.sender_wallet_id
         LEFT JOIN wallets recipient ON recipient.id = t.recipient_wallet_id
         WHERE (sender.user_id = $1 OR recipient.user_id = $1)
           AND ${LOOKUP_CONDITIONS[field]}`,
        [userId, value]
    );

    if (rows.length === 0) {
        throw new ApiError(404, "NOT_FOUND", "Transfer not found");
    }

    const [transaction] = rows;
    const amount = Number(transaction.amount_kobo);

    return {
        transaction_id: transaction.id,
        reference: transaction.reference,
        status: transaction.status,
        amount,
        total_debit: amount,
        failure_reason: transaction.failure_reason,
        created_at: transaction.created_at.toISOString(),
        updated_at: transaction.updated_at.toISOString()
    };
};
