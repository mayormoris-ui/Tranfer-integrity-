import { expect, test, vi } from "vitest";
import { ServerError } from "../src/lib/api.js";
import { LOOKUP_ATTEMPTS, findOutcome, outcomeFromError } from "../src/lib/transferOutcome.js";

const pause = () => Promise.resolve();
const notFound = new ServerError(404, { code: "NOT_FOUND", message: "Transfer not found" });
const offline = new TypeError("Failed to fetch");

test("FE-07 recovery keeps looking until the status is final", async () => {
    const lookUp = vi.fn()
        .mockRejectedValueOnce(offline)
        .mockRejectedValueOnce(notFound)
        .mockResolvedValueOnce({ status: "PROCESSING" })
        .mockResolvedValueOnce({ status: "SUCCESSFUL", reference: "OS-1" });

    expect(await findOutcome(lookUp, { pause })).toEqual({
        state: "successful", transfer: { status: "SUCCESSFUL", reference: "OS-1" }
    });
    expect(lookUp).toHaveBeenCalledTimes(4);
});

test("recovery reports a recorded failure with its reason", async () => {
    const lookUp = async () => ({ status: "FAILED", failure_reason: "INSUFFICIENT_FUNDS" });
    expect(await findOutcome(lookUp, { pause })).toEqual({
        state: "failed", reason: "Your balance is too low for this transfer."
    });
});

test("an unknown outcome is never reported as failed, and resending needs the server's answer", async () => {
    const noRecord = vi.fn().mockRejectedValue(notFound);
    expect(await findOutcome(noRecord, { pause })).toEqual({ state: "pending", canResend: true });
    expect(noRecord).toHaveBeenCalledTimes(LOOKUP_ATTEMPTS);

    const noAnswer = vi.fn().mockRejectedValue(offline);
    expect(await findOutcome(noAnswer, { pause })).toEqual({ state: "pending", canResend: false });
});

test("a timeout or a 500 while sending is unknown, and only a refusal is a failure", () => {
    expect(outcomeFromError(new DOMException("Timed out", "TimeoutError")).state).toBe("pending");
    expect(outcomeFromError(new ServerError(500, { code: "INTERNAL_ERROR", message: "" })).state).toBe("pending");
    expect(outcomeFromError(new ServerError(401, { code: "UNAUTHENTICATED", message: "" })).state).toBe("signed-out");
    expect(outcomeFromError(new ServerError(422, { code: "INVALID_RECIPIENT", message: "" })).state).toBe("failed");
});
