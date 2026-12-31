import { randomInt } from "node:crypto";

// Leaves out 0, 1, I and O, which are easy to misread.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 6;

// Produces a reference such as OS-20261227-7F3K9Q. The database's unique
// constraint is the guarantee; randomness only makes a clash very unlikely.
export const createReference = (now = new Date()) => {
    const date = now.toISOString().slice(0, 10).replaceAll("-", "");
    const code = Array.from(
        { length: CODE_LENGTH },
        () => ALPHABET[randomInt(ALPHABET.length)]
    ).join("");

    return `OS-${date}-${code}`;
};
