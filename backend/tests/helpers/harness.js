import "./environment.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { after, before, beforeEach } from "node:test";
import jwt from "jsonwebtoken";
import { app } from "../../src/app.js";
import { pool } from "../../src/config/db.js";
import { resetDatabase } from "../../src/db/reset.js";

const FAST_HASH_ROUNDS = 4;
const VERIFY_QUERY = path.join(import.meta.dirname, "../../db/queries/verify-ledger.sql");

export const ALICE = "OW-ALICE-0001";
export const BOB = "OW-BOB-0001";
export const MALLORY = "OW-MALLORY-0001";
export const START = { [ALICE]: 5000000, [BOB]: 1000000, [MALLORY]: 100000 };

export { pool };

let baseUrl;

// Starts the API on a free port and gives every test freshly seeded data.
export const useApi = () => {
    let server;

    before(async () => {
        await new Promise((resolve) => {
            server = app.listen(0, resolve);
        });
        baseUrl = `http://localhost:${server.address().port}`;
    });

    useFreshDatabase();

    after(() => {
        server.closeAllConnections();
        server.close();
    });
};

export const useFreshDatabase = () => {
    beforeEach(async () => {
        process.env.FAILURE_SIMULATION_ENABLED = "false";
        process.env.NODE_ENV = "test";
        await resetDatabase({ passwordHashRounds: FAST_HASH_ROUNDS });
    });

    after(() => pool.end());
};

export const userId = async (name) => {
    const { rows } = await pool.query("SELECT id FROM users WHERE email = $1", [`${name}@example.test`]);
    return rows[0].id;
};

export const tokenFor = async (name, options = { expiresIn: "5m" }) =>
    jwt.sign({}, process.env.JWT_SECRET, { subject: await userId(name), ...options });

export const request = async (method, url, { token, headers = {}, body, rawBody, timeout = 10000 } = {}) => {
    const response = await fetch(baseUrl + url, {
        method,
        headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body !== undefined || rawBody !== undefined ? { "Content-Type": "application/json" } : {}),
            ...headers
        },
        body: rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),
        signal: AbortSignal.timeout(timeout)
    });

    const text = await response.text();

    return { status: response.status, headers: response.headers, text, json: JSON.parse(text) };
};

export const transferBody = (changes = {}) => ({
    recipient_wallet_number: BOB,
    amount: 500000,
    currency: "NGN",
    ...changes
});

export const sendTransfer = async (name, { key = randomUUID(), body = transferBody(), headers = {}, ...rest } = {}) =>
    request("POST", "/api/transfers", {
        token: await tokenFor(name),
        headers: { "Idempotency-Key": key, ...headers },
        body,
        ...rest
    });

export const lookUp = async (name, query) =>
    request("GET", `/api/transfers/status?${new URLSearchParams(query)}`, { token: await tokenFor(name) });

export const balances = async () => {
    const { rows } = await pool.query("SELECT wallet_number, balance_kobo FROM wallets WHERE wallet_type = 'USER'");
    return Object.fromEntries(rows.map((row) => [row.wallet_number, Number(row.balance_kobo)]));
};

export const countRows = async (table) => {
    const { rows } = await pool.query(`SELECT COUNT(*)::INT AS total FROM ${table}`);
    return rows[0].total;
};

export const snapshot = async () => ({
    balances: await balances(),
    transactions: await countRows("transactions"),
    ledgerEntries: await countRows("ledger_entries"),
    idempotencyKeys: await countRows("idempotency_keys")
});

export const verifyLedger = async () => {
    const [wallets, totals] = await pool.query(await readFile(VERIFY_QUERY, "utf8"));
    return { wallets: wallets.rows, totals: totals.rows[0] };
};

export const assertLedgerBalances = async () => {
    const { wallets, totals } = await verifyLedger();
    assert.ok(wallets.every((wallet) => wallet.matches), "every balance equals credits minus debits");
    assert.ok(totals.matches, "total debits equal total credits");
};

export const assertError = (response, status, code) => {
    assert.equal(response.status, status, response.text);
    assert.equal(response.json.data, null);
    assert.equal(response.json.error.code, code);
    assert.equal(typeof response.json.error.message, "string");
    assert.doesNotMatch(response.text, /select |insert |update |node_modules|\.js:|constraint/i);
};
