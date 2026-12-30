import express from "express";
import { pool } from "./config/db.js";
import walletRoutes from "./routes/wallet.routes.js";

const app = express();

const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use("/api/wallets", walletRoutes);

// Basic API route
app.get("/", (req, res) => {
    res.status(200).json({
        message: "OpenWallet API is running"
    });
});

// Database health check
app.get("/health/db", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT current_database() AS database, NOW() AS server_time"
        );

        res.status(200).json({
            message: "Database connection successful",
            database: result.rows[0].database,
            server_time: result.rows[0].server_time
        });

    } catch (error) {
        console.error("Database connection error:", error.message);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`OpenWallet API running on port ${PORT}`);
});