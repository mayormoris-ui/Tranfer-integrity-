import dotenv from "dotenv";
import pg from "pg";

dotenv.config({ quiet: true });

const { Pool } = pg;

export const connectionSettings = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
};

export const pool = new Pool({
    ...connectionSettings,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

// Without this handler, losing an idle connection would crash the server.
pool.on("error", (error) => {
    console.error("Idle database connection failed:", error.message);
});
