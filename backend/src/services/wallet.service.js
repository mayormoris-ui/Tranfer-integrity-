import { pool } from "../config/db.js";

export const getWalletByUserId = async (userId) => {
    const query = `
        SELECT
            wallet_number,
            currency,
            balance_kobo
        FROM wallets
        WHERE user_id = $1
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0] || null;
};