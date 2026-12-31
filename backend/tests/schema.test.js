import { ALICE, BOB, START, assertLedgerBalances, balances, pool, useFreshDatabase, userId, verifyLedger } from "./helpers/harness.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { resetDatabase } from "../src/db/reset.js";

useFreshDatabase();

const CHECK = "23514";
const UNIQUE = "23505";

const walletId = async (number) =>
    (await pool.query("SELECT id FROM wallets WHERE wallet_number = $1", [number])).rows[0].id;

const insertTransaction = async ({ reference = randomUUID(), amount = 100, status = "PROCESSING" } = {}) =>
    (await pool.query(
        `INSERT INTO transactions (reference, sender_wallet_id, recipient_wallet_id, amount_kobo, status)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [reference, await walletId(ALICE), await walletId(BOB), amount, status]
    )).rows[0].id;

const insertEntry = async (transactionId, direction, number = ALICE) =>
    pool.query(
        "INSERT INTO ledger_entries (transaction_id, wallet_id, direction, amount_kobo) VALUES ($1, $2, $3, 100)",
        [transactionId, await walletId(number), direction]
    );

describe("SET-03 constraints reject bad rows", () => {
    for (const amount of [0, -500]) {
        test(`amount ${amount}`, async () => {
            await assert.rejects(insertTransaction({ amount }), { code: CHECK, constraint: "chk_transactions_amount" });
        });
    }

    test("status DONE", async () => {
        await assert.rejects(insertTransaction({ status: "DONE" }), { code: CHECK });
    });

    test("ledger direction X", async () => {
        const id = await insertTransaction();
        await assert.rejects(insertEntry(id, "X"), { code: CHECK, constraint: "chk_ledger_direction" });
    });

    test("duplicate reference", async () => {
        await insertTransaction({ reference: "SAME" });
        await assert.rejects(insertTransaction({ reference: "SAME" }), { code: UNIQUE });
    });

    test("second wallet for one user", async () => {
        const query = pool.query("INSERT INTO wallets (user_id, wallet_number) VALUES ($1, 'OW-SECOND')", [await userId("alice")]);
        await assert.rejects(query, { code: UNIQUE, constraint: "uq_wallets_user" });
    });

    test("negative balance on a user wallet", async () => {
        const query = pool.query("UPDATE wallets SET balance_kobo = -1 WHERE wallet_number = $1", [ALICE]);
        await assert.rejects(query, { code: CHECK, constraint: "chk_wallets_balance" });
    });
});

test("SET-04 starting balances come from the ledger, and the funding wallet holds the negative", async () => {
    assert.deepEqual(await balances(), START);
    await assertLedgerBalances();

    const { wallets } = await verifyLedger();
    const treasury = wallets.find((wallet) => wallet.wallet_number === "OW-TREASURY-0001");
    assert.equal(treasury.balance_kobo, "-6100000");
    assert.equal(wallets.reduce((sum, wallet) => sum + Number(wallet.balance_kobo), 0), 0);

    const { rows } = await pool.query("SELECT status FROM transactions");
    assert.deepEqual(rows.map((row) => row.status), ["SUCCESSFUL", "SUCCESSFUL", "SUCCESSFUL"]);
});

test("SET-02 the database cannot be reset in production", async () => {
    process.env.NODE_ENV = "production";
    await assert.rejects(resetDatabase(), /production/);
    assert.deepEqual(await balances(), START);
});

test("SET-05 every environment variable used in the code is in .env.example", async () => {
    const root = path.join(import.meta.dirname, "..");
    const files = (await readdir(path.join(root, "src"), { recursive: true })).filter((name) => name.endsWith(".js"));
    const sources = await Promise.all(files.map((name) => readFile(path.join(root, "src", name), "utf8")));
    const used = new Set(sources.join("\n").match(/(?<=process\.env\.)[A-Z_]+|SEED_[A-Z]+_PASSWORD/g));
    const documented = await readFile(path.join(root, ".env.example"), "utf8");

    assert.ok(used.size > 10);
    for (const name of used) {
        assert.match(documented, new RegExp(`^${name}=`, "m"), `${name} is not documented`);
    }
});

test("IDM-04 the same user and key cannot be stored twice", async () => {
    const insert = async (key) => pool.query(
        "INSERT INTO idempotency_keys (user_id, idempotency_key, request_hash) VALUES ($1, $2, 'x')",
        [await userId("alice"), key]
    );
    const key = randomUUID();
    await insert(key);
    await assert.rejects(insert(key), { code: UNIQUE, constraint: "uq_idempotency_user_key" });
});

test("LED-03 a duplicate ledger entry is rejected", async () => {
    const id = await insertTransaction();
    await insertEntry(id, "DEBIT");
    await assert.rejects(insertEntry(id, "DEBIT"), { code: UNIQUE, constraint: "uq_ledger_posting" });
});

test("LED-04 the database refuses to change or delete ledger entries", async () => {
    const before = (await pool.query("SELECT * FROM ledger_entries ORDER BY id")).rows;
    await assert.rejects(pool.query("UPDATE ledger_entries SET amount_kobo = 1"), /cannot be changed/);
    await assert.rejects(pool.query("DELETE FROM ledger_entries"), /cannot be changed/);
    await assert.rejects(pool.query("TRUNCATE ledger_entries"), /cannot be changed/);
    assert.deepEqual((await pool.query("SELECT * FROM ledger_entries ORDER BY id")).rows, before);
});

describe("STS-01 transaction statuses", () => {
    test("only the four statuses are allowed", async () => {
        const id = await insertTransaction();
        const query = pool.query("UPDATE transactions SET status = 'COMPLETED' WHERE id = $1", [id]);
        await assert.rejects(query, { code: CHECK, constraint: "chk_transactions_status" });
    });

    test("SUCCESSFUL needs both ledger entries", async () => {
        const id = await insertTransaction();
        const succeed = () => pool.query("UPDATE transactions SET status = 'SUCCESSFUL' WHERE id = $1", [id]);
        await insertEntry(id, "DEBIT");
        await assert.rejects(succeed(), /matching debit and credit/);
        await insertEntry(id, "CREDIT", BOB);
        await succeed();
    });

    test("FAILED needs a reason", async () => {
        await assert.rejects(insertTransaction({ status: "FAILED" }), { constraint: "chk_transactions_failure_reason" });
    });

    test("a final status cannot change", async () => {
        const query = pool.query("UPDATE transactions SET status = 'PENDING' WHERE reference = 'SEED-FUND-ALICE-001'");
        await assert.rejects(query, /is final/);
    });
});
