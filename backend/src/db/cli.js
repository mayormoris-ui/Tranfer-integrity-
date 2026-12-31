// Database commands: node src/db/cli.js <migrate | seed | reset | verify>
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { connectionSettings } from "../config/db.js";
import { runMigrations } from "./migrate.js";
import { resetDatabase } from "./reset.js";
import { seedDatabase } from "../seed/seed.js";

const VERIFY_QUERY = path.join(import.meta.dirname, "../../db/queries/verify-ledger.sql");

const withClient = async (work) => {
    const client = new pg.Client(connectionSettings);
    await client.connect();

    try {
        return await work(client);
    } finally {
        await client.end();
    }
};

const commands = {
    migrate: async () => {
        const applied = await withClient(runMigrations);
        console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Already up to date.");
    },

    seed: async () => {
        await withClient((client) => seedDatabase(client));
        console.log("Users created and wallets funded.");
    },

    reset: async () => {
        const applied = await resetDatabase();
        console.log(`Applied: ${applied.join(", ")}`);
        console.log(`Database "${connectionSettings.database}" was reset and seeded.`);
    },

    verify: async () => {
        const sql = await readFile(VERIFY_QUERY, "utf8");
        const [wallets, totals] = await withClient((client) => client.query(sql));
        console.table(wallets.rows);
        console.table(totals.rows);

        if (![...wallets.rows, ...totals.rows].every((row) => row.matches)) {
            throw new Error("The ledger does not balance");
        }

        console.log("The ledger balances.");
    }
};

const command = commands[process.argv[2]];

if (!command) {
    console.error(`Usage: node src/db/cli.js <${Object.keys(commands).join(" | ")}>`);
    process.exitCode = 1;
} else {
    command().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}
