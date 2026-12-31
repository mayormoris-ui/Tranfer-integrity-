import { getTransferStatus } from "../services/status.service.js";
import { transferMoney } from "../services/transfer.service.js";
import { successBody } from "../utils/api-error.js";
import {
    DELAY_AFTER_COMMIT,
    getSimulatedFailure,
    waitForSimulatedDelay
} from "../utils/failure-simulation.js";
import {
    validateIdempotencyKey,
    validateStatusQuery,
    validateTransferBody
} from "../validators/transfer.validator.js";

// Express 5 passes any error thrown here to the error handler in
// error.middleware.js, so these functions do not need their own try/catch.

export const createTransfer = async (req, res) => {
    const idempotencyKey = validateIdempotencyKey(req.get("Idempotency-Key"));
    const transfer = validateTransferBody(req.body);
    const simulatedFailure = getSimulatedFailure(req);

    const result = await transferMoney({
        // The sender always comes from the token, never from the request body.
        senderUserId: req.user.id,
        transfer,
        idempotencyKey,
        simulatedFailure
    });

    if (result.isReplay) {
        res.set("Idempotent-Replayed", "true");
    } else if (simulatedFailure === DELAY_AFTER_COMMIT) {
        await waitForSimulatedDelay();
    }

    res.status(result.httpStatus).json(result.body);
};

export const readTransferStatus = async (req, res) => {
    const { field, value } = validateStatusQuery(req.query);
    const status = await getTransferStatus({ userId: req.user.id, field, value });

    res.status(200).json(successBody(status));
};
