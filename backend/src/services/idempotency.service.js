import { createHash } from "node:crypto";
import { ApiError } from "../utils/api-error.js";

// A fingerprint of the request. Sorting the field names means the same request
// always gives the same hash, whatever order its fields arrived in.
export const hashRequest = (request) => {
    const canonical = JSON.stringify(request, Object.keys(request).sort());
    return createHash("sha256").update(canonical).digest("hex");
};

// Tries to claim the key. Returns the new row's id, or null if it is already used.
//
// If another request holding the same key is still running, this INSERT waits for
// it. If that request commits, we get null. If it rolls back, we get the key.
export const claimIdempotencyKey = async (client, { userId, idempotencyKey, requestHash }) => {
    const result = await client.query(
        `INSERT INTO idempotency_keys (user_id, idempotency_key, request_hash, status)
         VALUES ($1, $2, $3, 'PROCESSING')
         ON CONFLICT (user_id, idempotency_key) DO NOTHING
         RETURNING id`,
        [userId, idempotencyKey, requestHash]
    );

    return result.rows[0]?.id ?? null;
};

// Returns the response saved for a used key, or rejects a different request.
export const loadOriginalResponse = async (client, { userId, idempotencyKey, requestHash }) => {
    const result = await client.query(
        `SELECT request_hash, response_status, response_body
         FROM idempotency_keys
         WHERE user_id = $1 AND idempotency_key = $2`,
        [userId, idempotencyKey]
    );

    const original = result.rows[0];

    if (original.request_hash !== requestHash) {
        throw new ApiError(
            422,
            "IDEMPOTENCY_KEY_MISMATCH",
            "This idempotency key was already used for a different transfer"
        );
    }

    return { httpStatus: original.response_status, body: original.response_body };
};

export const saveResponse = async (client, { keyId, transactionId, httpStatus, body }) => {
    await client.query(
        `UPDATE idempotency_keys
         SET status = 'COMPLETED',
             transaction_id = $2,
             response_status = $3,
             response_body = $4,
             updated_at = NOW()
         WHERE id = $1`,
        [keyId, transactionId, httpStatus, JSON.stringify(body)]
    );
};
