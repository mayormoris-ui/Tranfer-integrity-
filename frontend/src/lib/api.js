const BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
export const REQUEST_TIMEOUT_MS = 5000;

// The server answered, and its answer was an error.
export class ServerError extends Error {
    constructor(httpStatus, { code, message }) {
        super(message);
        this.httpStatus = httpStatus;
        this.code = code;
    }
}

// Returns the response data. Throws ServerError if the server refused the request,
// or any other error if no readable answer arrived (a timeout or lost connection).
const request = async (path, { token, ...options } = {}) => {
    const response = await fetch(BASE_URL + path, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...options.headers
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    const body = await response.json();

    if (body.error) {
        throw new ServerError(response.status, body.error);
    }

    return body.data;
};

export const signIn = (email, password) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });

export const getWallet = (token) => request("/wallets/me", { token });

export const sendTransfer = (token, { idempotencyKey, transfer, simulateFailure }) =>
    request("/transfers", {
        method: "POST",
        token,
        headers: {
            "Idempotency-Key": idempotencyKey,
            ...(simulateFailure ? { "X-Simulate-Failure": simulateFailure } : {})
        },
        body: JSON.stringify({
            recipient_wallet_number: transfer.recipient,
            amount: transfer.amountKobo,
            currency: "NGN",
            ...(transfer.narration ? { narration: transfer.narration } : {})
        })
    });

export const getStatusByKey = (token, idempotencyKey) =>
    request(`/transfers/status?idempotency_key=${encodeURIComponent(idempotencyKey)}`, { token });
