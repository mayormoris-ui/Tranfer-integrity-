import { signIn } from "../services/auth.service.js";
import { ApiError, successBody } from "../utils/api-error.js";

export const login = async (req, res) => {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || typeof password !== "string" || email.includes("\u0000")) {
        throw new ApiError(400, "VALIDATION_ERROR", "Email and password are required");
    }

    const session = await signIn({ email: email.trim().toLowerCase(), password });

    res.status(200).json(successBody(session));
};
