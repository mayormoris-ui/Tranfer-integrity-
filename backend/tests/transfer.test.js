import {
    ALICE, BOB, MALLORY, START, assertError, assertLedgerBalances, balances, lookUp, pool, request,
    sendTransfer, snapshot, tokenFor, transferBody, useApi, userId
} from "./helpers/harness.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import jwt from "jsonwebtoken";

useApi();

const assertNothingChanged = async (work) => {
    const before = await snapshot();
    const result = await work();
    assert.deepEqual(await snapshot(), before);
    return result;
};

const latestTransaction = async () =>
    (await pool.query("SELECT * FROM transactions ORDER BY id DESC LIMIT 1")).rows[0];

test("TXN-01, LED-01, LED-02 a transfer moves money once with one debit and one credit", async () => {
    const response = await sendTransfer("alice");
    const { data, error } = response.json;

    assert.equal(response.status, 200);
    assert.equal(error, null);
    assert.equal(data.status, "SUCCESSFUL");
    assert.match(data.reference, /^OS-\d{8}-[A-Z0-9]{6}$/);
    assert.deepEqual(await balances(), { ...START, [ALICE]: 4500000, [BOB]: 1500000 });

    const { rows } = await pool.query(
        `SELECT w.wallet_number, l.direction, l.amount_kobo FROM ledger_entries l
         JOIN wallets w ON w.id = l.wallet_id WHERE l.transaction_id = $1 ORDER BY l.id`,
        [data.transaction_id]
    );
    assert.deepEqual(rows, [
        { wallet_number: ALICE, direction: "DEBIT", amount_kobo: "500000" },
        { wallet_number: BOB, direction: "CREDIT", amount_kobo: "500000" }
    ]);
    assert.equal((await snapshot()).idempotencyKeys, 1);
    await assertLedgerBalances();
});

test("TXN-06 a success response has exactly the agreed fields", async () => {
    const { json } = await sendTransfer("alice");
    assert.deepEqual(Object.keys(json), ["data", "error"]);
    assert.deepEqual(Object.keys(json.data), ["transaction_id", "reference", "status", "amount", "total_debit", "created_at"]);
    assert.equal(json.data.amount, 500000);
    assert.equal(json.data.total_debit, 500000);
    assert.equal(new Date(json.data.created_at).toISOString(), json.data.created_at);
});

describe("TXN-02, TXN-03 invalid requests execute nothing", () => {
    const cases = {
        "zero amount": { amount: 0 }, "negative amount": { amount: -500 }, "fraction": { amount: 150.5 },
        "text amount": { amount: "1000" }, "over the maximum": { amount: 50000001 }, "missing amount": { amount: undefined },
        "wrong currency": { currency: "USD" }, "long narration": { narration: "n".repeat(101) },
        "no recipient": { recipient_wallet_number: undefined }
    };

    for (const [name, changes] of Object.entries(cases)) {
        test(name, async () => {
            const response = await assertNothingChanged(() => sendTransfer("alice", { body: transferBody(changes) }));
            assertError(response, 400, "VALIDATION_ERROR");
            assert.deepEqual(Object.keys(response.json.error.details), Object.keys(changes));
        });
    }

    test("malformed JSON and a missing body", async () => {
        const malformed = await assertNothingChanged(() => sendTransfer("alice", { rawBody: "{bad" }));
        assertError(malformed, 400, "VALIDATION_ERROR");
        const missing = await assertNothingChanged(async () => request("POST", "/api/transfers", {
            token: await tokenFor("alice"), headers: { "Idempotency-Key": randomUUID() }
        }));
        assertError(missing, 400, "VALIDATION_ERROR");
    });
});

test("TXN-04 a body that names a sender is rejected", async () => {
    const senderWalletId = (await pool.query("SELECT id FROM wallets WHERE wallet_number = $1", [BOB])).rows[0].id;
    for (const field of ["sender_wallet_id", "user_id"]) {
        const response = await assertNothingChanged(() =>
            sendTransfer("alice", { body: transferBody({ [field]: senderWalletId }) }));
        assertError(response, 400, "VALIDATION_ERROR");
    }
});

test("STS-02 insufficient funds is recorded as FAILED and moves nothing", async () => {
    const before = await snapshot();
    const response = await sendTransfer("bob", { body: transferBody({ recipient_wallet_number: ALICE, amount: 1000001 }) });
    assertError(response, 422, "INSUFFICIENT_FUNDS");

    const after = await snapshot();
    assert.deepEqual(after.balances, START);
    assert.equal(after.ledgerEntries, before.ledgerEntries);

    const transaction = await latestTransaction();
    assert.equal(transaction.status, "FAILED");
    assert.equal(transaction.failure_reason, "INSUFFICIENT_FUNDS");
    assert.equal(transaction.reference, response.json.error.details.reference);
});

test("the whole balance can be sent", async () => {
    assert.equal((await sendTransfer("bob", { body: transferBody({ recipient_wallet_number: ALICE, amount: 1000000 }) })).status, 200);
    assert.equal((await balances())[BOB], 0);
});

test("different transfers at the same moment cannot overspend", async () => {
    const body = transferBody({ recipient_wallet_number: ALICE, amount: 600000 });
    const responses = await Promise.all(Array.from({ length: 5 }, () => sendTransfer("bob", { body })));

    assert.deepEqual(responses.map((response) => response.status).sort(), [200, 422, 422, 422, 422]);
    assert.deepEqual(await balances(), { ...START, [ALICE]: 5600000, [BOB]: 400000 });
    await assertLedgerBalances();
});

test("transfers in opposite directions at the same moment do not deadlock", async () => {
    const responses = await Promise.all(Array.from({ length: 8 }, (_, index) => (index % 2 === 0
        ? sendTransfer("alice", { body: transferBody({ amount: 100 }) })
        : sendTransfer("bob", { body: transferBody({ amount: 100, recipient_wallet_number: ALICE }) }))));

    assert.ok(responses.every((response) => response.status === 200));
    assert.deepEqual(await balances(), START);
});

test("STS-03 an unknown wallet, your own wallet and the funding wallet are invalid recipients", async () => {
    const { ledgerEntries } = await snapshot();
    for (const recipient of ["OW-NOBODY", ALICE, "OW-TREASURY-0001"]) {
        const response = await sendTransfer("alice", { body: transferBody({ recipient_wallet_number: recipient }) });
        assertError(response, 422, "INVALID_RECIPIENT");
        const transaction = await latestTransaction();
        assert.equal(transaction.status, "FAILED");
        assert.equal(transaction.failure_reason, "INVALID_RECIPIENT");
        assert.equal(transaction.recipient_wallet_id, null);
    }
    const after = await snapshot();
    assert.deepEqual(after.balances, START);
    assert.equal(after.ledgerEntries, ledgerEntries);
});

test("STS-06 only the sender and recipient can look up a transfer", async () => {
    const key = randomUUID();
    const { data } = (await sendTransfer("alice", { key })).json;
    const byId = { transaction_id: data.transaction_id };

    for (const response of [
        await lookUp("alice", byId),
        await lookUp("alice", { reference: data.reference }),
        await lookUp("alice", { idempotency_key: key }),
        await lookUp("bob", byId)
    ]) {
        assert.equal(response.status, 200);
        assert.deepEqual(response.json.data, { ...data, failure_reason: null, updated_at: response.json.data.updated_at });
    }

    for (const response of [
        await lookUp("mallory", byId),
        await lookUp("mallory", { reference: data.reference }),
        await lookUp("mallory", { idempotency_key: key }),
        await lookUp("bob", { idempotency_key: key }),
        await lookUp("alice", { idempotency_key: randomUUID() })
    ]) {
        assertError(response, 404, "NOT_FOUND");
    }
});

test("a failed transfer's status includes its reason", async () => {
    const key = randomUUID();
    await sendTransfer("bob", { key, body: transferBody({ recipient_wallet_number: ALICE, amount: 1000001 }) });
    const { data } = (await lookUp("bob", { idempotency_key: key })).json;
    assert.equal(data.status, "FAILED");
    assert.equal(data.failure_reason, "INSUFFICIENT_FUNDS");
});

test("a status lookup needs exactly one valid parameter", async () => {
    for (const query of [{}, { transaction_id: "abc" }, { transaction_id: "1", reference: "X" }, { idempotency_key: "abc" }, { reference: "a\u0000" }]) {
        assertError(await lookUp("alice", query), 400, "VALIDATION_ERROR");
    }
});

test("SEC-01 both endpoints refuse missing, tampered and expired tokens", async () => {
    const valid = await tokenFor("alice");
    const expired = await tokenFor("alice", { expiresIn: -10 });
    const forged = jwt.sign({}, "another-secret", { subject: await userId("alice") });
    const unsigned = jwt.sign({}, "", { subject: await userId("alice"), algorithm: "none" });
    const tampered = `${valid.slice(0, -10)}${"A".repeat(10)}`;

    for (const token of [undefined, expired, forged, unsigned, tampered]) {
        await assertNothingChanged(async () => {
            const options = { token, headers: { "Idempotency-Key": randomUUID() } };
            assertError(await request("POST", "/api/transfers", { ...options, body: transferBody() }), 401, "UNAUTHENTICATED");
            assertError(await request("GET", "/api/transfers/status?reference=X", options), 401, "UNAUTHENTICATED");
        });
    }
});

test("SEC-02, SEC-03, SEC-04, LED-04 no other route writes balances or ledger entries", async () => {
    const token = await tokenFor("alice");
    const urls = ["/api/wallets/me", "/api/wallets", "/api/ledger-entries", "/api/ledger-entries/1", "/api/transactions/1", "/api/transfers/1", "/api/transfers/status"];
    await assertNothingChanged(async () => {
        for (const url of urls) {
            for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
                assertError(await request(method, url, { token, body: { balance: 1, amount: 1, sender: BOB } }), 404, "NOT_FOUND");
            }
        }
    });
});

test("SEC-05 a user sees only their own wallet", async () => {
    const mine = await request("GET", "/api/wallets/me", { token: await tokenFor("mallory") });
    assert.deepEqual(mine.json.data, { wallet_number: MALLORY, currency: "NGN", balance: 100000 });
    assertError(await request("GET", `/api/wallets/${ALICE}`, { token: await tokenFor("mallory") }), 404, "NOT_FOUND");
});

test("sign-in returns a working token and hides which part was wrong", async () => {
    const signIn = (email, password) => request("POST", "/api/auth/login", { body: { email, password } });
    const { json } = await signIn("alice@example.test", process.env.SEED_ALICE_PASSWORD);
    assert.equal((await request("GET", "/api/wallets/me", { token: json.data.token })).json.data.wallet_number, ALICE);

    const wrongPassword = await signIn("alice@example.test", "wrong");
    const unknownEmail = await signIn("nobody@example.test", "wrong");
    assertError(wrongPassword, 401, "UNAUTHENTICATED");
    assert.equal(wrongPassword.text, unknownEmail.text);
    assertError(await request("POST", "/api/auth/login", {}), 400, "VALIDATION_ERROR");
});
