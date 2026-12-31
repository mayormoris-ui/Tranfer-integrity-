// Points the app at the test database. This must be imported before anything
// that reads the database settings.
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const testDatabase = process.env.TEST_DB_NAME || "transfer_integrity_test";

if (testDatabase === process.env.DB_NAME) {
    throw new Error("TEST_DB_NAME must differ from DB_NAME, because the tests erase it");
}

process.env.DB_NAME = testDatabase;
process.env.NODE_ENV = "test";
process.env.FAILURE_SIMULATION_ENABLED = "false";
process.env.SIMULATED_DELAY_MS = "1000";
