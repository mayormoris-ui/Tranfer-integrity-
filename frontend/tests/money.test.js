import { describe, expect, test } from "vitest";
import { formatKobo, parseNairaToKobo } from "../src/lib/money.js";
import { validateForm } from "../src/lib/validation.js";

describe("FE-02 naira parsing and formatting", () => {
    test.each([
        ["1500.5", 150050], ["1,500.50", 150050], ["0.1", 10], ["19.99", 1999],
        ["5000", 500000], [" 5,000 ", 500000], ["500,000.00", 50000000]
    ])("%s is %i kobo", (input, kobo) => {
        expect(parseNairaToKobo(input)).toBe(kobo);
    });

    test.each(["abc", "1.234", "", "-5", "1e3", "1,50", "1.", ".5", "0x10", "9".repeat(30)])("rejects %j", (input) => {
        expect(parseNairaToKobo(input)).toBeNull();
    });

    test.each([
        [150050, "₦1,500.50"], [1, "₦0.01"], [100, "₦1.00"], [50000000, "₦500,000.00"], [0, "₦0.00"], [123456789, "₦1,234,567.89"]
    ])("%i kobo shows as %s", (kobo, text) => {
        expect(formatKobo(kobo)).toBe(text);
    });
});

test("the form mirrors the server's limits", () => {
    const errorsFor = (changes) =>
        Object.keys(validateForm({ recipient: "OW-BOB-0001", amount: "5000", narration: "", ...changes }, "OW-ALICE-0001").errors);

    expect(errorsFor({})).toEqual([]);
    expect(errorsFor({ amount: "0.99" })).toEqual(["amount"]);
    expect(errorsFor({ amount: "500000.01" })).toEqual(["amount"]);
    expect(errorsFor({ recipient: " " })).toEqual(["recipient"]);
    expect(errorsFor({ recipient: "OW-ALICE-0001" })).toEqual(["recipient"]);
    expect(errorsFor({ narration: "n".repeat(101) })).toEqual(["narration"]);
});
