import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "../src/App.jsx";
import { REQUEST_TIMEOUT_MS } from "../src/lib/api.js";
import { LOOKUP_INTERVAL_MS } from "../src/lib/transferOutcome.js";

const EMAIL = "alice@example.test";
const PENDING_NAME = `openwallet.pending.${EMAIL}`;
const SAVED = { idempotencyKey: "11111111-1111-4111-8111-111111111111", transfer: { recipient: "OW-BOB-0001", amountKobo: 500000, narration: "" } };

const success = { status: 200, body: { data: { status: "SUCCESSFUL", reference: "OS-20261231-ABC234" }, error: null } };
const withStatus = (status) => ({ status: 200, body: { data: { status }, error: null } });
const failure = (status, code) => ({ status, body: { data: null, error: { code, message: "Refused", details: {} } } });

// The mocked service. Each test sets what sending and looking up should return.
let service;
let posts;
let lookups;

const reply = async (answer) => {
    const { status, body } = await answer;
    return { status, json: async () => body };
};

const keyOf = (post) => post.headers["Idempotency-Key"];

beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    sessionStorage.setItem("openwallet.session", JSON.stringify({ token: "t", user: { full_name: "Alice Johnson", email: EMAIL } }));
    posts = [];
    lookups = [];
    service = { send: () => success, lookUp: () => success };

    vi.stubGlobal("fetch", (url, options = {}) => {
        if (url.endsWith("/wallets/me")) {
            return reply({ status: 200, body: { data: { wallet_number: "OW-ALICE-0001", balance: 5000000 }, error: null } });
        }

        if (options.method === "POST") {
            posts.push(options);
            return reply(service.send(posts.length));
        }

        lookups.push(url);
        return reply(service.lookUp(lookups.length));
    });
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const passTime = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

const open = async () => {
    render(<App />);
    await passTime();
};

const click = async (name) => {
    fireEvent.click(screen.getByRole("button", { name }));
    await passTime();
};

const fillAndContinue = async (amount = "5000") => {
    fireEvent.change(screen.getByLabelText("Recipient wallet number"), { target: { value: "OW-BOB-0001" } });
    fireEvent.change(screen.getByLabelText("Amount (₦)"), { target: { value: amount } });
    await click("Continue");
};

const expectStatus = (title) =>
    expect(within(screen.getByRole("status")).getByRole("heading").textContent).toBe(title);

test("FE-01 nothing is sent until the user confirms, and cancelling sends nothing", async () => {
    await open();
    await fillAndContinue();

    const details = screen.getByRole("region", { name: "Confirm transfer" });
    expect(details.textContent).toContain("OW-BOB-0001");
    expect(within(details).getAllByText("₦5,000.00")).toHaveLength(2);
    expect(within(details).getByText("Total debit")).toBeTruthy();

    await click("Cancel");
    expect(posts).toHaveLength(0);

    await click("Continue");
    await click("Confirm");
    expect(posts).toHaveLength(1);
    expect(JSON.parse(posts[0].body)).toEqual({ recipient_wallet_number: "OW-BOB-0001", amount: 500000, currency: "NGN" });
    expectStatus("Successful");
    expect(sessionStorage.getItem(PENDING_NAME)).toBeNull();
});

test("the form shows errors and does not continue", async () => {
    await open();
    await click("Continue");
    expect(screen.getAllByRole("alert")).toHaveLength(2);
    expect(screen.queryByText("Confirm transfer")).toBeNull();
});

test("FE-03 repeated clicks send one request, and the button shows it is busy", async () => {
    service.send = () => new Promise(() => {});
    await open();
    await fillAndContinue();

    const confirm = screen.getByRole("button", { name: "Confirm" });
    // One act, so all three clicks arrive before React redraws the screen.
    act(() => {
        confirm.click();
        confirm.click();
        confirm.click();
    });
    await passTime();

    expect(posts).toHaveLength(1);
    expectStatus("Processing");
    expect(screen.getByRole("button", { name: "Sending…" }).disabled).toBe(true);
    expect(JSON.parse(sessionStorage.getItem(PENDING_NAME)).idempotencyKey).toBe(keyOf(posts[0]));
});

test("FE-04 Successful appears only after the server says SUCCESSFUL", async () => {
    service.send = () => new Promise((resolve) => { setTimeout(() => resolve(withStatus("PENDING")), 1000); });
    service.lookUp = (count) => (count < 3 ? withStatus("PENDING") : success);
    await open();
    await fillAndContinue();
    await click("Confirm");

    expectStatus("Processing");
    await passTime(1000);
    expectStatus("Pending confirmation");
    await passTime(LOOKUP_INTERVAL_MS);
    expectStatus("Pending confirmation");
    await passTime(LOOKUP_INTERVAL_MS);
    expectStatus("Successful");
    expect(posts).toHaveLength(1);
});

test("FE-05 a timeout becomes Pending confirmation and is settled by a lookup with the same key", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(new DOMException("Timed out", "TimeoutError")), ms);
        return controller.signal;
    });
    service.send = () => new Promise((resolve, reject) => {
        posts.at(-1).signal.addEventListener("abort", () => reject(posts.at(-1).signal.reason));
    });
    service.lookUp = (count) => (count < 2 ? failure(404, "NOT_FOUND") : success);

    await open();
    await fillAndContinue();
    await click("Confirm");
    await passTime(REQUEST_TIMEOUT_MS - 1);
    expectStatus("Processing");
    await passTime(1);
    expectStatus("Pending confirmation");
    await passTime(LOOKUP_INTERVAL_MS);
    expectStatus("Successful");

    expect(posts).toHaveLength(1);
    expect(lookups.every((url) => url.endsWith(`idempotency_key=${keyOf(posts[0])}`))).toBe(true);
});

test("FE-07 after a refresh the transfer is recovered by its key without sending it again", async () => {
    sessionStorage.setItem(PENDING_NAME, JSON.stringify(SAVED));
    await open();
    expectStatus("Successful");
    expect(posts).toHaveLength(0);
    expect(lookups[0]).toContain(SAVED.idempotencyKey);
});

test("an outdated check cannot affect a newer transfer", async () => {
    let answerFirstLookup;
    sessionStorage.setItem(PENDING_NAME, JSON.stringify(SAVED));
    service.lookUp = (count) => (count === 1 ? new Promise((resolve) => { answerFirstLookup = resolve; }) : success);
    service.send = () => new Promise(() => {});

    // Strict mode starts the recovery twice, so the first check becomes outdated.
    render(<StrictMode><App /></StrictMode>);
    await passTime();
    expectStatus("Successful");

    await click("New transfer");
    await fillAndContinue();
    await click("Confirm");
    answerFirstLookup(success);
    await passTime();

    expectStatus("Processing");
    expect(JSON.parse(sessionStorage.getItem(PENDING_NAME)).idempotencyKey).toBe(keyOf(posts[0]));
});

test("sending again after a rolled-back transfer reuses the same key", async () => {
    service.send = (count) => (count === 1 ? failure(500, "INTERNAL_ERROR") : success);
    service.lookUp = () => failure(404, "NOT_FOUND");
    await open();
    await fillAndContinue();
    await click("Confirm");
    expectStatus("Pending confirmation");
    expect(screen.queryByRole("button", { name: "Send again safely" })).toBeNull();

    await passTime(LOOKUP_INTERVAL_MS * 5);
    await click("Send again safely");
    expectStatus("Successful");
    expect(posts).toHaveLength(2);
    expect(keyOf(posts[1])).toBe(keyOf(posts[0]));
    expect(posts[1].body).toBe(posts[0].body);
});

test("FE-08 a failure shows its reason, and trying again uses a new key", async () => {
    service.send = (count) => (count === 1 ? failure(422, "INSUFFICIENT_FUNDS") : success);
    await open();
    await fillAndContinue("60000");
    await click("Confirm");
    expectStatus("Failed");
    expect(screen.getByRole("status").textContent).toContain("Your balance is too low");

    await click("Edit and try again");
    expect(screen.getByLabelText("Amount (₦)").value).toBe("60,000.00");
    await fillAndContinue("50");
    await click("Confirm");
    expectStatus("Successful");
    expect(keyOf(posts[1])).not.toBe(keyOf(posts[0]));
});

test("an expired session keeps the unfinished transfer for after signing in", async () => {
    sessionStorage.setItem(PENDING_NAME, JSON.stringify(SAVED));
    service.lookUp = () => failure(401, "UNAUTHENTICATED");
    await open();
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
    expect(JSON.parse(sessionStorage.getItem(PENDING_NAME))).toEqual(SAVED);
});
