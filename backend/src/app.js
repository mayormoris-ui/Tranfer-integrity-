import cors from "cors";
import express from "express";
import { pool } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import transferRoutes from "./routes/transfer.routes.js";
import walletRoutes from "./routes/wallet.routes.js";

const DEFAULT_FRONTEND_ORIGIN = "http://localhost:5173";

// Builds the app without starting it, so the tests can run it on their own port.
export const app = express();

app.disable("x-powered-by");

// Only our own screen may call this API from a browser.
app.use(cors({
    origin: process.env.FRONTEND_ORIGIN || DEFAULT_FRONTEND_ORIGIN,
    exposedHeaders: ["Idempotent-Replayed"]
}));

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/wallets", walletRoutes);
app.use("/api/transfers", transferRoutes);

// Basic API route
app.get("/", (req, res) => {
    res.status(200).json({ message: "OpenWallet API is running" });
});

// Database health check. A failure goes to the error handler.
app.get("/health/db", async (req, res) => {
    await pool.query("SELECT 1");
    res.status(200).json({ message: "Database connection successful" });
});

app.use(notFoundHandler);
app.use(errorHandler);
