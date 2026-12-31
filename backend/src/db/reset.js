import pg from "pg";
import { connectionSettings } from "../config/db.js";
import { runMigrations } from "./migrate.js";
import { seedDatabase } from "../seed/seed.js";

const createDatabaseIfMissing = async (databaseName) => {
    const admin = new pg.Client({ ...connectionSettings, database: "postgres" });
    await admin.connect();

    try {
        const existing = await admin.query(
            "SELECT 1 FROM pg_database WHERE datname = $1",
            [databaseName]
        );

        if (existing.rowCount === 0) {
            await admin.query(`CREATE DATABASE ${pg.escapeIdentifier(databaseName)}`);
        }
    } finally {
        await admin.end();
    }
};

// Deletes everything in the database, then rebuilds and seeds it.
export const resetDatabase = async ({ passwordHashRounds } = {}) => {
    if (process.env.NODE_ENV === "production") {
        throw new Error("Refusing to reset a production database");
    }

    await createDatabaseIfMissing(connectionSettings.database);

    const client = new pg.Client(connectionSettings);
    await client.connect();

    try {
        await client.query("DROP SCHEMA public CASCADE");
        await client.query("CREATE SCHEMA public");
        const applied = await runMigrations(client);
        await seedDatabase(client, { passwordHashRounds });
        return applied;
    } finally {
        await client.end();
    }
};
