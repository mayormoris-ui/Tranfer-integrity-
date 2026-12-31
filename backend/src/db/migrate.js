import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const MIGRATIONS_DIR = path.join(import.meta.dirname, "../../db/migrations");

const applyMigration = async (client, fileName) => {
    const sql = await readFile(path.join(MIGRATIONS_DIR, fileName), "utf8");

    try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
            "INSERT INTO schema_migrations (file_name) VALUES ($1)",
            [fileName]
        );
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${fileName} failed: ${error.message}`, { cause: error });
    }
};

// Applies every migration that has not run yet, in file name order.
export const runMigrations = async (client) => {
    await client.query(
        `CREATE TABLE IF NOT EXISTS schema_migrations (
            file_name  VARCHAR(255) PRIMARY KEY,
            applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`
    );

    const { rows } = await client.query("SELECT file_name FROM schema_migrations");
    const applied = new Set(rows.map((row) => row.file_name));

    const files = (await readdir(MIGRATIONS_DIR)).filter((name) => name.endsWith(".sql")).sort();
    const pending = files.filter((name) => !applied.has(name));

    for (const fileName of pending) {
        await applyMigration(client, fileName);
    }

    return pending;
};
