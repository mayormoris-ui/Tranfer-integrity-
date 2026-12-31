import bcrypt from "bcrypt";
import { createTreasury } from "./treasury.js";
import { fundWallets } from "./fund-wallets.js";

const DEFAULT_HASH_ROUNDS = 12;

const seedUsers = [
    {
        fullName: "Alice Johnson",
        email: "alice@example.test",
        passwordVariable: "SEED_ALICE_PASSWORD",
        walletNumber: "OW-ALICE-0001"
    },
    {
        fullName: "Bob Williams",
        email: "bob@example.test",
        passwordVariable: "SEED_BOB_PASSWORD",
        walletNumber: "OW-BOB-0001"
    },
    {
        fullName: "Mallory Smith",
        email: "mallory@example.test",
        passwordVariable: "SEED_MALLORY_PASSWORD",
        walletNumber: "OW-MALLORY-0001"
    }
];

const createUserWithWallet = async (client, user, hashRounds) => {
    const password = process.env[user.passwordVariable];

    if (!password) {
        throw new Error(`${user.passwordVariable} is not set`);
    }

    const passwordHash = await bcrypt.hash(password, hashRounds);

    const userResult = await client.query(
        `INSERT INTO users (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT (email)
         DO UPDATE SET
            full_name = EXCLUDED.full_name,
            password_hash = EXCLUDED.password_hash
         RETURNING id`,
        [user.fullName, user.email, passwordHash]
    );

    await client.query(
        `INSERT INTO wallets (user_id, wallet_number)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO NOTHING`,
        [userResult.rows[0].id, user.walletNumber]
    );
};

// Creates the users, the funding wallet and the starting balances.
// It is one transaction, so a failed seed leaves nothing behind.
export const seedDatabase = async (client, { passwordHashRounds = DEFAULT_HASH_ROUNDS } = {}) => {
    try {
        await client.query("BEGIN");

        for (const user of seedUsers) {
            await createUserWithWallet(client, user, passwordHashRounds);
        }

        await createTreasury(client);
        await fundWallets(client);

        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
};
