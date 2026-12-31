import { formatKobo, parseNairaToKobo } from "./money.js";

// These mirror the server's rules to give quick feedback. The server still decides.
const MIN_AMOUNT_KOBO = 100;
const MAX_AMOUNT_KOBO = 50000000;
const MAX_NARRATION_LENGTH = 100;
const MAX_WALLET_NUMBER_LENGTH = 20;

const checkRecipient = (recipient, ownWalletNumber) => {
    if (recipient === "") {
        return "Enter the recipient's wallet number";
    }

    if (recipient.length > MAX_WALLET_NUMBER_LENGTH) {
        return "This wallet number is too long";
    }

    return recipient === ownWalletNumber ? "You cannot send money to your own wallet" : null;
};

const checkAmount = (amountKobo) => {
    if (amountKobo === null) {
        return "Enter an amount in naira, such as 1500 or 1,500.50";
    }

    if (amountKobo < MIN_AMOUNT_KOBO || amountKobo > MAX_AMOUNT_KOBO) {
        return `Enter an amount from ${formatKobo(MIN_AMOUNT_KOBO)} to ${formatKobo(MAX_AMOUNT_KOBO)}`;
    }

    return null;
};

// Returns the transfer ready to confirm, plus a message for each invalid field.
export const validateForm = ({ recipient, amount, narration }, ownWalletNumber) => {
    const transfer = {
        recipient: recipient.trim(),
        amountKobo: parseNairaToKobo(amount),
        narration: narration.trim()
    };

    const checks = {
        recipient: checkRecipient(transfer.recipient, ownWalletNumber),
        amount: checkAmount(transfer.amountKobo),
        narration: [...transfer.narration].length > MAX_NARRATION_LENGTH
            ? `Use at most ${MAX_NARRATION_LENGTH} characters`
            : null
    };

    const errors = Object.fromEntries(Object.entries(checks).filter(([, message]) => message));

    return { transfer, errors, isValid: Object.keys(errors).length === 0 };
};
