import { ApiError, errorBody } from "../utils/api-error.js";

export const notFoundHandler = (req, res) => {
    res.status(404).json(errorBody("NOT_FOUND", "This route does not exist"));
};

// Express recognises an error handler by its four parameters, so "next" must stay.
export const errorHandler = (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error instanceof ApiError) {
        return res
            .status(error.httpStatus)
            .json(errorBody(error.code, error.message, error.details));
    }

    // Errors from the JSON parser, such as malformed JSON or a body that is too large.
    if (error.type?.startsWith("entity.") || error.type?.startsWith("encoding.") || error.type?.startsWith("charset.")) {
        return res
            .status(400)
            .json(errorBody("VALIDATION_ERROR", "The request body is not valid JSON"));
    }

    // Anything else is our fault. Log the details, but do not send them.
    console.error("Unexpected error:", error);

    return res
        .status(500)
        .json(errorBody("INTERNAL_ERROR", "Something went wrong. Please try again."));
};
