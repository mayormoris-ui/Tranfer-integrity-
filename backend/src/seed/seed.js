import bcrypt from "bcrypt";
import { pool } from "../config/db.js";

const seedUsers = [
    {
        fullName: "Alice Johnson",
        email: "alice@example.test",
        password: process.env.SEED_ALICE_PASSWORD,
        walletNumber: "OW-ALICE-0001"
    },
    {
        fullName: "Bob Williams",
        email: "bob@example.test",
        password: process.env.SEED_BOB_PASSWORD,
        walletNumber: "OW-BOB-0001"
    },
    {
        fullName: "Mallory Smith",
        email: "mallory@example.test",
        password: process.env.SEED_MALLORY_PASSWORD,
        walletNumber: "OW-MALLORY-0001"
    }
];

const seedDatabase = async () => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        for (const user of seedUsers) {
            if (!user.password) {
                throw new Error(`Missing password for ${user.email}`);
            }

            const passwordHash = await bcrypt.hash(user.password, 12);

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

            const userId = userResult.rows[0].id;

            await client.query(
                `INSERT INTO wallets (user_id, wallet_number, currency, balance_kobo)
                 VALUES ($1, $2, 'NGN', 0)
                 ON CONFLICT (user_id) DO NOTHING`,
                [userId, user.walletNumber]
            );

            console.log(`Seeded user: ${user.email}`);
        }

        await client.query("COMMIT");

        console.log("User and wallet seeding completed successfully.");

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Seeding failed:", error.message);

        throw error;

    } finally {
        client.release();
        await pool.end();
    }
};

seedDatabase().catch(() => {
    process.exitCode = 1;
});