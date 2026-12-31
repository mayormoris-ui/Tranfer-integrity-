import { useCallback, useEffect, useRef, useState } from "react";
import { getStatusByKey, sendTransfer } from "./lib/api.js";
import { clearPending, loadPending, savePending } from "./lib/pendingTransfer.js";
import { findOutcome, outcomeFromError, outcomeFromTransfer } from "./lib/transferOutcome.js";

// Runs one transfer from Confirm to a final status.
// view.state is one of: idle, processing, pending, successful, failed.
export const useTransfer = ({ token, email, onSignedOut }) => {
    const [pending, setPending] = useState(() => loadPending(email));
    const [view, setView] = useState(() => ({ state: pending ? "pending" : "idle", isChecking: true }));

    // A ref changes immediately, unlike state. A second click that arrives before
    // React has redrawn the button is therefore still ignored.
    const isBusy = useRef(false);

    // Each check gets a number. When a newer check starts, or the screen closes,
    // the older one stops and its result is ignored.
    const latestCheck = useRef(0);

    const finish = useCallback((outcome) => {
        if (outcome.state === "signed-out") {
            // Keep the pending transfer. It is recovered after signing in again.
            onSignedOut();
            return;
        }

        if (outcome.state !== "pending") {
            clearPending(email);
        }

        setView(outcome);
    }, [email, onSignedOut]);

    const check = useCallback(async (idempotencyKey) => {
        latestCheck.current += 1;
        const thisCheck = latestCheck.current;
        const isCancelled = () => thisCheck !== latestCheck.current;

        setView({ state: "pending", isChecking: true });
        const outcome = await findOutcome(() => getStatusByKey(token, idempotencyKey), { isCancelled });

        if (!isCancelled()) {
            finish(outcome);
        }
    }, [token, finish]);

    const send = useCallback(async (attempt, simulateFailure) => {
        if (isBusy.current) {
            return;
        }

        isBusy.current = true;
        setView({ state: "processing" });

        try {
            const outcome = await sendTransfer(token, { ...attempt, simulateFailure })
                .then(outcomeFromTransfer, outcomeFromError);

            if (outcome.state === "pending") {
                await check(attempt.idempotencyKey);
            } else {
                finish(outcome);
            }
        } finally {
            isBusy.current = false;
        }
    }, [token, check, finish]);

    // The user confirmed a new transfer, so this is the one place a key is created.
    // It is saved before sending, so it exists even if the page closes straight after.
    const confirm = (transfer, simulateFailure) => {
        if (isBusy.current) {
            return;
        }

        const attempt = { idempotencyKey: crypto.randomUUID(), transfer };
        savePending(email, attempt);
        setPending(attempt);
        send(attempt, simulateFailure);
    };

    // After a refresh, find out what happened to an unfinished transfer.
    useEffect(() => {
        const unfinished = loadPending(email);

        if (unfinished && !isBusy.current) {
            check(unfinished.idempotencyKey);
        }

        return () => {
            latestCheck.current += 1;
        };
    }, [email, check]);

    return {
        view,
        transfer: pending?.transfer,
        confirm,
        checkAgain: () => check(pending.idempotencyKey),
        sendAgain: () => send(pending),
        startNew: () => {
            setPending(null);
            setView({ state: "idle" });
        }
    };
};
