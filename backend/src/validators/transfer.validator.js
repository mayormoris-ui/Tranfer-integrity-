import { ApiError } from "../utils/api-error.js";

export const MIN_AMOUNT_KOBO = 100;
export const MAX_AMOUNT_KOBO = 50000000;
export const MAX_NARRATION_LENGTH = 100;
const MAX_WALLET_NUMBER_LENGTH = 20;

const ALLOWED_FIELDS = ["recipient_wallet_number", "amount", "currency", "narration"];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REFERENCE_PATTERN = /^[A-Z0-9-]{1,50}$/i;
const TRANSACTION_ID_PATTERN = /^\d{1,18}$/;

// PostgreSQL text cannot hold this character.
const NULL_CHARACTER = "\u0000";

const isPlainObject = (value) =>
    typeof value === "object" && value !== null && !Array.isArray(value);

const checkRecipient = (value) => {
    if (typeof value !== "string" || value.trim() === "") {
        return "Recipient wallet number is required";
    }

    if (value.trim().length > MAX_WALLET_NUMBER_LENGTH || value.includes(NULL_CHARACTER)) {
        return "Recipient wallet number is not valid";
    }

    return null;
};

const checkAmount = (value) => {
    if (!Number.isSafeInteger(value)) {
        return "Amount must be a whole number of kobo";
    }

    if (value < MIN_AMOUNT_KOBO || value > MAX_AMOUNT_KOBO) {
        return `Amount must be between ${MIN_AMOUNT_KOBO} and ${MAX_AMOUNT_KOBO} kobo`;
    }

    return null;
};

const checkNarration = (value) => {
    if (value === undefined || value === null) {
        return null;
    }

    if (typeof value !== "string" || value.includes(NULL_CHARACTER)) {
        return "Narration must be text";
    }

    // Spreading counts characters the way PostgreSQL does, so an emoji counts as one.
    if ([...value.trim()].length > MAX_NARRATION_LENGTH) {
        return `Narration must be at most ${MAX_NARRATION_LENGTH} characters`;
    }

    return null;
};

// Returns the transfer in one standard form, or throws VALIDATION_ERROR
// listing every field that is wrong.
export const validateTransferBody = (body) => {
    if (!isPlainObject(body)) {
        throw new ApiError(400, "VALIDATION_ERROR", "The request body must be a JSON object");
    }

    const checks = {
        recipient_wallet_number: checkRecipient(body.recipient_wallet_number),
        amount: checkAmount(body.amount),
        currency: body.currency === "NGN" ? null : "Currency must be NGN",
        narration: checkNarration(body.narration)
    };

    // Rejecting unknown fields means a request can never appear to name its own sender.
    const unknownFields = Object.keys(body)
        .filter((field) => !ALLOWED_FIELDS.includes(field))
        .map((field) => [field, "This field is not allowed"]);

    const problems = [
        ...Object.entries(checks).filter(([, problem]) => problem !== null),
        ...unknownFields
    ];

    if (problems.length > 0) {
        throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "Some fields are not valid",
            Object.fromEntries(problems)
        );
    }

    return {
        recipientWalletNumber: body.recipient_wallet_number.trim(),
        amountKobo: body.amount,
        currency: body.currency,
        narration: body.narration?.trim() || null
    };
};

export const validateIdempotencyKey = (key) => {
    if (typeof key !== "string" || !UUID_PATTERN.test(key)) {
        throw new ApiError(
            400,
            "IDEMPOTENCY_KEY_REQUIRED",
            "An Idempotency-Key header containing a UUID is required"
        );
    }

    return key.toLowerCase();
};

const LOOKUP_PATTERNS = {
    transaction_id: TRANSACTION_ID_PATTERN,
    reference: REFERENCE_PATTERN,
    idempotency_key: UUID_PATTERN
};

// The status endpoint is searched by exactly one of the three parameters.
export const validateStatusQuery = (query) => {
    const fields = Object.keys(LOOKUP_PATTERNS).filter((field) => query[field] !== undefined);

    if (fields.length !== 1) {
        throw new ApiError(
            400,
            "VALIDATION_ERROR",
            "Provide exactly one of transaction_id, reference or idempotency_key"
        );
    }

    const [field] = fields;
    const value = query[field];

    if (typeof value !== "string" || !LOOKUP_PATTERNS[field].test(value)) {
        throw new ApiError(400, "VALIDATION_ERROR", "Some fields are not valid", {
            [field]: "This value is not valid"
        });
    }

    return { field, value };
};
