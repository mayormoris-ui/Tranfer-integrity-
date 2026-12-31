import { app } from "./app.js";

const PORT = process.env.PORT || 5000;
const REQUIRED_VARIABLES = ["DB_HOST", "DB_PORT", "DB_NAME", "DB_USER", "DB_PASSWORD", "JWT_SECRET"];

const missing = REQUIRED_VARIABLES.filter((name) => !process.env[name]);

if (missing.length > 0) {
    console.error(`Missing environment variables: ${missing.join(", ")}. See .env.example.`);
    process.exit(1);
}

app.listen(PORT, (error) => {
    // Express also calls this when starting fails, for example if the port is in use.
    if (error) {
        console.error(`Could not start on port ${PORT}:`, error.message);
        process.exit(1);
    }

    console.log(`OpenWallet API running on port ${PORT}`);
});
