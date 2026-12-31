import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { ApiError } from "../utils/api-error.js";

const TOKEN_LIFETIME = "1h";

// Compared against when the email is unknown, so both cases take the same time.
const UNKNOWN_USER_HASH = bcrypt.hashSync("no user has this password", 12);

export const signIn = async ({ email, password }) => {
    const { rows } = await pool.query(
        "SELECT id, full_name, email, password_hash FROM users WHERE email = $1",
        [email]
    );

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user?.password_hash ?? UNKNOWN_USER_HASH);

    // One message for both cases, so it does not reveal which emails exist.
    if (!user || !isMatch) {
        throw new ApiError(401, "UNAUTHENTICATED", "Email or password is incorrect");
    }

    const token = jwt.sign({}, process.env.JWT_SECRET, {
        subject: user.id,
        expiresIn: TOKEN_LIFETIME
    });

    return { token, user: { full_name: user.full_name, email: user.email } };
};
