import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { hashRequest } from "../src/services/idempotency.service.js";
import { createReference } from "../src/utils/reference.js";
import { validateTransferBody } from "../src/validators/transfer.validator.js";

const body = (changes) => ({ recipient_wallet_number: "OW-BOB-0001", amount: 500000, currency: "NGN", ...changes });

const problemsWith = (value) => {
    try {
        validateTransferBody(value);
    } catch (error) {
        assert.equal(error.code, "VALIDATION_ERROR");
        return Object.keys(error.details);
    }

    return [];
};

describe("TXN-02 amounts", () => {
    for (const amount of [0, -500, 99, 150.5, "1000", 50000001, undefined, null, NaN]) {
        test(`rejects ${JSON.stringify(amount) ?? "a missing amount"}`, () => {
            assert.deepEqual(problemsWith(body({ amount })), ["amount"]);
        });
    }

    for (const amount of [100, 50000000]) {
        test(`accepts the limit ${amount}`, () => {
            assert.equal(validateTransferBody(body({ amount })).amountKobo, amount);
        });
    }
});

describe("TXN-03 other fields", () => {
    test("reports every bad field at once", () => {
        assert.deepEqual(problemsWith({}), ["recipient_wallet_number", "amount", "currency"]);
    });

    test("rejects unusable narrations", () => {
        for (const narration of ["n".repeat(101), { a: 1 }, 5, "a\u0000b"]) {
            assert.deepEqual(problemsWith(body({ narration })), ["narration"]);
        }
    });

    test("accepts a narration of 100 characters, counting an emoji as one", () => {
        assert.deepEqual(problemsWith(body({ narration: "n".repeat(99) + "🎉" })), []);
    });

    test("rejects bodies that are not objects", () => {
        for (const value of [undefined, null, [], "text"]) {
            assert.throws(() => validateTransferBody(value), { code: "VALIDATION_ERROR" });
        }
    });
});

test("the fingerprint ignores field order but not values", () => {
    assert.equal(hashRequest({ a: 1, b: 2 }), hashRequest({ b: 2, a: 1 }));
    assert.notEqual(hashRequest({ a: 1, b: 2 }), hashRequest({ a: 1, b: 3 }));
});

test("references are readable and contain the date", () => {
    assert.match(createReference(new Date("2026-12-27T10:00:00Z")), /^OS-20261227-[2-9A-HJ-NP-Z]{6}$/);
});
