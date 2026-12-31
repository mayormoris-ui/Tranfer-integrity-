import {
    ALICE, BOB, START, assertError, assertLedgerBalances, balances, lookUp, pool,
    sendTransfer, snapshot, transferBody, useApi
} from "./helpers/harness.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

useApi();

const AFTER_ONE_TRANSFER = { ...START, [ALICE]: 4500000, [BOB]: 1500000 };
const TIMEOUT_MS = 300;

const midTransaction = { "X-Simulate-Failure": "mid-transaction" };
const delayAfterCommit = { "X-Simulate-Failure": "delay-after-commit" };

const enableSimulation = () => {
    process.env.FAILURE_SIMULATION_ENABLED = "true";
};

const countDebits = async () => {
    const { rows } = await pool.query(
        `SELECT COUNT(*)::INT AS total FROM ledger_entries l JOIN wallets w ON w.id = l.wallet_id
         WHERE w.wallet_number = $1 AND l.direction = 'DEBIT'`,
        [ALICE]
    );
    return rows[0].total;
};

test("IDM-01 the same request sent twice moves money once and replays the reply", async () => {
    const key = randomUUID();
    const first = await sendTransfer("alice", { key });
    const second = await sendTransfer("alice", { key: key.toUpperCase() });

    assert.equal(first.headers.get("Idempotent-Replayed"), null);
    assert.equal(second.headers.get("Idempotent-Replayed"), "true");
    assert.equal(second.status, first.status);
    assert.equal(second.text, first.text);
    assert.deepEqual(await balances(), AFTER_ONE_TRANSFER);
    assert.equal(await countDebits(), 1);
});

test("IDM-01 the same payload in a different field order is still the same request", async () => {
    const key = randomUUID();
    const first = await sendTransfer("alice", { key });
    const reordered = Object.fromEntries(Object.entries(transferBody()).reverse());
    assert.equal((await sendTransfer("alice", { key, body: reordered })).text, first.text);
    assert.equal(await countDebits(), 1);
});

test("five identical requests at the same moment move money once", async () => {
    const key = randomUUID();
    const responses = await Promise.all(Array.from({ length: 5 }, () => sendTransfer("alice", { key })));

    assert.equal(new Set(responses.map((response) => response.text)).size, 1);
    assert.equal(responses.filter((response) => response.headers.get("Idempotent-Replayed")).length, 4);
    assert.deepEqual(await balances(), AFTER_ONE_TRANSFER);
    assert.equal(await countDebits(), 1);
});

test("IDM-02 the same key with a different payload is rejected", async () => {
    const key = randomUUID();
    const original = await sendTransfer("alice", { key });
    const before = await snapshot();

    for (const changes of [{ amount: 600000 }, { narration: "new" }, { recipient_wallet_number: "OW-MALLORY-0001" }]) {
        const response = await sendTransfer("alice", { key, body: transferBody(changes) });
        assertError(response, 422, "IDEMPOTENCY_KEY_MISMATCH");
        assert.ok(!response.text.includes(original.json.data.reference));
    }

    assert.deepEqual(await snapshot(), before);
});

test("IDM-03 a missing or malformed key writes nothing", async () => {
    const before = await snapshot();
    for (const key of ["", "abc", `${randomUUID()}x`]) {
        assertError(await sendTransfer("alice", { key }), 400, "IDEMPOTENCY_KEY_REQUIRED");
    }
    assert.deepEqual(await snapshot(), before);
});

test("IDM-05, STS-04 a failure after the debit rolls everything back, and a retry works once", async () => {
    enableSimulation();
    const key = randomUUID();
    const before = await snapshot();

    assertError(await sendTransfer("alice", { key, headers: midTransaction }), 500, "INTERNAL_ERROR");
    assert.deepEqual(await snapshot(), before);
    assertError(await lookUp("alice", { idempotency_key: key }), 404, "NOT_FOUND");

    const retry = await sendTransfer("alice", { key });
    assert.equal(retry.status, 200);
    assert.equal(retry.headers.get("Idempotent-Replayed"), null);
    assert.deepEqual(await balances(), AFTER_ONE_TRANSFER);
    assert.equal(await countDebits(), 1);
    await assertLedgerBalances();
});

test("IDM-06, STS-05 after a lost response, a lookup and a retry both find the original", async () => {
    enableSimulation();
    const key = randomUUID();

    await assert.rejects(
        sendTransfer("alice", { key, headers: delayAfterCommit, timeout: TIMEOUT_MS }),
        { name: "TimeoutError" }
    );

    const status = await lookUp("alice", { idempotency_key: key });
    assert.equal(status.json.data.status, "SUCCESSFUL");

    const retry = await sendTransfer("alice", { key });
    assert.equal(retry.headers.get("Idempotent-Replayed"), "true");
    assert.equal(retry.json.data.transaction_id, status.json.data.transaction_id);
    assert.deepEqual(await balances(), AFTER_ONE_TRANSFER);
    assert.equal(await countDebits(), 1);
});

test("IDM-07 two users may use the same key without seeing each other's transfer", async () => {
    const key = randomUUID();
    const alice = await sendTransfer("alice", { key });
    const bob = await sendTransfer("bob", { key, body: transferBody({ recipient_wallet_number: ALICE, amount: 100 }) });

    assert.equal(bob.status, 200);
    assert.equal(bob.headers.get("Idempotent-Replayed"), null);
    assert.notEqual(bob.json.data.reference, alice.json.data.reference);
    assert.deepEqual(await balances(), { ...START, [ALICE]: 4500100, [BOB]: 1499900 });
});

test("IDM-08 a failed outcome is replayed, even after the balance would allow it", async () => {
    const key = randomUUID();
    const body = transferBody({ recipient_wallet_number: ALICE, amount: 1000001 });
    const first = await sendTransfer("bob", { key, body });
    assertError(first, 422, "INSUFFICIENT_FUNDS");

    await sendTransfer("alice");
    const before = await snapshot();
    const second = await sendTransfer("bob", { key, body });

    assert.equal(second.status, 422);
    assert.equal(second.text, first.text);
    assert.equal(second.headers.get("Idempotent-Replayed"), "true");
    assert.deepEqual(await snapshot(), before);
});

test("STS-07 the simulation header is ignored unless enabled, and always in production", async () => {
    assert.equal((await sendTransfer("alice", { headers: midTransaction })).status, 200);

    enableSimulation();
    process.env.NODE_ENV = "production";
    assert.equal((await sendTransfer("alice", { headers: midTransaction })).status, 200);
    assert.equal(await countDebits(), 2);
});
