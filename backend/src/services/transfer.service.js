import { pool } from "../config/db.js";
import { errorBody, successBody } from "../utils/api-error.js";
import { MID_TRANSACTION } from "../utils/failure-simulation.js";
import { createReference } from "../utils/reference.js";
import {
    claimIdempotencyKey,
    hashRequest,
    loadOriginalResponse,
    saveResponse
} from "./idempotency.service.js";
import { postDoubleEntry } from "./ledger.service.js";

const REJECTION_MESSAGES = {
    INVALID_RECIPIENT: "The recipient wallet does not exist or is your own wallet",
    INSUFFICIENT_FUNDS: "Your balance is too low for this transfer"
};

// Locks both wallets until the transaction ends. Always locking in id order means
// two transfers in opposite directions cannot each hold the wallet the other needs.
const lockWallets = async (client, { senderUserId, recipientWalletNumber }) => {
    const { rows } = await client.query(
        `SELECT id, user_id, wallet_number, balance_kobo
         FROM wallets
         WHERE wallet_type = 'USER' AND (user_id = $1 OR wallet_number = $2)
         ORDER BY id
         FOR UPDATE`,
        [senderUserId, recipientWalletNumber]
    );

    const sender = rows.find((wallet) => wallet.user_id === String(senderUserId));
    const recipient = rows.find((wallet) => wallet.wallet_number === recipientWalletNumber);

    if (!sender) {
        throw new Error("The signed-in user has no wallet");
    }

    return { sender, recipient };
};

// Returns the reason a transfer must be refused, or null if it may go ahead.
const findRejection = ({ sender, recipient, amountKobo }) => {
    if (!recipient || recipient.id === sender.id) {
        return "INVALID_RECIPIENT";
    }

    // PostgreSQL returns BIGINT as text, so compare as BigInt rather than as text.
    if (BigInt(sender.balance_kobo) < BigInt(amountKobo)) {
        return "INSUFFICIENT_FUNDS";
    }

    return null;
};

const insertTransaction = async (client, { sender, recipientId, transfer, status, failureReason }) => {
    const { rows } = await client.query(
        `INSERT INTO transactions
            (reference, sender_wallet_id, recipient_wallet_id,
             amount_kobo, currency, status, failure_reason, narration)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, reference, created_at`,
        [
            createReference(),
            sender.id,
            recipientId,
            transfer.amountKobo,
            transfer.currency,
            status,
            failureReason,
            transfer.narration
        ]
    );

    return rows[0];
};

// Records a refused transfer. No ledger entry is written and no balance changes.
const recordRejection = async (client, { sender, recipient, transfer, reason }) => {
    const transaction = await insertTransaction(client, {
        sender,
        recipientId: reason === "INVALID_RECIPIENT" ? null : recipient.id,
        transfer,
        status: "FAILED",
        failureReason: reason
    });

    return {
        transactionId: transaction.id,
        httpStatus: 422,
        body: errorBody(reason, REJECTION_MESSAGES[reason], {
            transaction_id: transaction.id,
            reference: transaction.reference,
            status: "FAILED"
        })
    };
};

const moveMoney = async (client, { sender, recipient, transfer, simulatedFailure }) => {
    const transaction = await insertTransaction(client, {
        sender,
        recipientId: recipient.id,
        transfer,
        status: "PROCESSING",
        failureReason: null
    });

    await postDoubleEntry(client, {
        transactionId: transaction.id,
        senderWalletId: sender.id,
        recipientWalletId: recipient.id,
        amountKobo: transfer.amountKobo,
        afterDebitEntry: () => {
            if (simulatedFailure === MID_TRANSACTION) {
                throw new Error("Simulated failure after the debit entry");
            }
        }
    });

    await client.query(
        "UPDATE transactions SET status = 'SUCCESSFUL', updated_at = NOW() WHERE id = $1",
        [transaction.id]
    );

    return {
        transactionId: transaction.id,
        httpStatus: 200,
        body: successBody({
            transaction_id: transaction.id,
            reference: transaction.reference,
            status: "SUCCESSFUL",
            amount: transfer.amountKobo,
            total_debit: transfer.amountKobo,
            created_at: transaction.created_at.toISOString()
        })
    };
};

const executeTransfer = async (client, { senderUserId, transfer, simulatedFailure }) => {
    const { sender, recipient } = await lockWallets(client, {
        senderUserId,
        recipientWalletNumber: transfer.recipientWalletNumber
    });

    // The balance is checked after the lock, so no other transfer can change it
    // between this check and the debit.
    const reason = findRejection({ sender, recipient, amountKobo: transfer.amountKobo });

    return reason
        ? recordRejection(client, { sender, recipient, transfer, reason })
        : moveMoney(client, { sender, recipient, transfer, simulatedFailure });
};

// Undoes the open transaction. Returns an error if the connection itself is broken.
const rollback = async (client) => {
    try {
        await client.query("ROLLBACK");
        return undefined;
    } catch (error) {
        return error;
    }
};

// Performs a transfer at most once per idempotency key.
// Everything between BEGIN and COMMIT is saved together or not at all.
export const transferMoney = async ({ senderUserId, transfer, idempotencyKey, simulatedFailure }) => {
    const requestHash = hashRequest(transfer);
    const keyDetails = { userId: senderUserId, idempotencyKey, requestHash };

    const client = await pool.connect();
    let connectionError;

    try {
        await client.query("BEGIN");

        const keyId = await claimIdempotencyKey(client, keyDetails);

        if (keyId === null) {
            const original = await loadOriginalResponse(client, keyDetails);
            await client.query("COMMIT");
            return { ...original, isReplay: true };
        }

        const { transactionId, httpStatus, body } = await executeTransfer(client, {
            senderUserId,
            transfer,
            simulatedFailure
        });

        await saveResponse(client, { keyId, transactionId, httpStatus, body });
        await client.query("COMMIT");

        return { httpStatus, body, isReplay: false };
    } catch (error) {
        connectionError = await rollback(client);
        throw error;
    } finally {
        // Passing an error makes the pool discard a broken connection.
        client.release(connectionError);
    }
};
