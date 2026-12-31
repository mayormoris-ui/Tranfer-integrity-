import { ServerError } from "./api.js";

export const LOOKUP_ATTEMPTS = 5;
export const LOOKUP_INTERVAL_MS = 2000;

const REASONS = {
    INSUFFICIENT_FUNDS: "Your balance is too low for this transfer.",
    INVALID_RECIPIENT: "That wallet does not exist, or it is your own wallet."
};

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

const describeFailure = (code, fallback = "The transfer was not completed.") => REASONS[code] ?? fallback;

// Reads a transfer returned by the server. Only SUCCESSFUL counts as success.
export const outcomeFromTransfer = (transfer) => {
    if (transfer.status === "SUCCESSFUL") {
        return { state: "successful", transfer };
    }

    if (transfer.status === "FAILED") {
        return { state: "failed", reason: describeFailure(transfer.failure_reason) };
    }

    return { state: "pending" };
};

// Reads an error from sending a transfer. Only a definite refusal counts as failed.
// A timeout, a lost connection or a 500 means we do not know what happened.
export const outcomeFromError = (error) => {
    if (!(error instanceof ServerError) || error.httpStatus >= 500) {
        return { state: "pending" };
    }

    if (error.httpStatus === 401) {
        return { state: "signed-out" };
    }

    return { state: "failed", reason: describeFailure(error.code, error.message) };
};

// Asks the server what happened to a transfer, until the answer is final or the
// attempts run out. It only reads, so it can never move money.
//
// canResend means the server's last answer was that it has no record of this key.
// Sending again with the same key is then safe, even if the first request is still
// on its way, because the server accepts each key only once.
export const findOutcome = async (lookUpStatus, { isCancelled = () => false, pause = wait } = {}) => {
    let canResend = false;

    for (let attempt = 1; attempt <= LOOKUP_ATTEMPTS && !isCancelled(); attempt += 1) {
        try {
            const outcome = outcomeFromTransfer(await lookUpStatus());

            if (outcome.state !== "pending") {
                return outcome;
            }

            canResend = false;
        } catch (error) {
            if (error instanceof ServerError && error.httpStatus === 401) {
                return { state: "signed-out" };
            }

            canResend = error instanceof ServerError && error.httpStatus === 404;
        }

        if (attempt < LOOKUP_ATTEMPTS) {
            await pause(LOOKUP_INTERVAL_MS);
        }
    }

    return { state: "pending", canResend };
};
