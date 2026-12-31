import jwt from "jsonwebtoken";
import { ApiError } from "../utils/api-error.js";

export const authenticate = (req, res, next) => {
    const authHeader = req.get("Authorization");

    if (!authHeader?.startsWith("Bearer ")) {
        throw new ApiError(401, "UNAUTHENTICATED", "Authentication required");
    }

    try {
        const decoded = jwt.verify(
            authHeader.slice("Bearer ".length),
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        req.user = { id: decoded.sub };
    } catch {
        throw new ApiError(401, "UNAUTHENTICATED", "Invalid or expired access token");
    }

    next();
};
