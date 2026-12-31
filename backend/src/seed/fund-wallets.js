import { postDoubleEntry } from "../services/ledger.service.js";
import { TREASURY_WALLET_NUMBER } from "./treasury.js";

const fundingRecords = [
    { walletNumber: "OW-ALICE-0001", amountKobo: 5000000, reference: "SEED-FUND-ALICE-001" },
    { walletNumber: "OW-BOB-0001", amountKobo: 1000000, reference: "SEED-FUND-BOB-001" },
    { walletNumber: "OW-MALLORY-0001", amountKobo: 100000, reference: "SEED-FUND-MALLORY-001" }
];

const findWalletId = async (client, walletNumber) => {
    const result = await client.query(
        "SELECT id FROM wallets WHERE wallet_number = $1",
        [walletNumber]
    );

    if (result.rowCount === 0) {
        throw new Error(`Wallet ${walletNumber} not found`);
    }

    return result.rows[0].id;
};

const fundWallet = async (client, treasuryId, funding) => {
    const recipientId = await findWalletId(client, funding.walletNumber);

    // The unique reference means running the seed again funds nobody twice.
    const inserted = await client.query(
        `INSERT INTO transactions
            (reference, sender_wallet_id, recipient_wallet_id, amount_kobo, status, narration)
         VALUES ($1, $2, $3, $4, 'PROCESSING', 'Initial funding')
         ON CONFLICT (reference) DO NOTHING
         RETURNING id`,
        [funding.reference, treasuryId, recipientId, funding.amountKobo]
    );

    if (inserted.rowCount === 0) {
        return;
    }

    const transactionId = inserted.rows[0].id;

    await postDoubleEntry(client, {
        transactionId,
        senderWalletId: treasuryId,
        recipientWalletId: recipientId,
        amountKobo: funding.amountKobo
    });

    await client.query(
        "UPDATE transactions SET status = 'SUCCESSFUL', updated_at = NOW() WHERE id = $1",
        [transactionId]
    );
};

export const fundWallets = async (client) => {
    const treasuryId = await findWalletId(client, TREASURY_WALLET_NUMBER);

    for (const funding of fundingRecords) {
        await fundWallet(client, treasuryId, funding);
    }
};
