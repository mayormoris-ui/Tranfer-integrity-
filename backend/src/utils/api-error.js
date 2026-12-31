// An error whose code and message are safe to show to the client.
export class ApiError extends Error {
    constructor(httpStatus, code, message, details = {}) {
        super(message);
        this.httpStatus = httpStatus;
        this.code = code;
        this.details = details;
    }
}

export const successBody = (data) => ({ data, error: null });

export const errorBody = (code, message, details = {}) => ({
    data: null,
    error: { code, message, details }
});
