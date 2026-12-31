// Naira as typed by a person: 1500, 1500.5 or 1,500.50.
const NAIRA_PATTERN = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/;

// Turns typed naira into whole kobo, or returns null if it is not a valid amount.
// It joins digits as text ("19" + "99" = 1999) and never multiplies a decimal,
// because in JavaScript 19.99 * 100 is 1998.9999999999998.
export const parseNairaToKobo = (input) => {
    const match = NAIRA_PATTERN.exec(input.trim());

    if (!match) {
        return null;
    }

    const [, naira, kobo = ""] = match;
    const total = Number(naira.replaceAll(",", "") + kobo.padEnd(2, "0"));

    return Number.isSafeInteger(total) ? total : null;
};

// 150050 becomes ₦1,500.50.
export const formatKobo = (kobo) => {
    const digits = String(kobo).padStart(3, "0");
    const naira = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, ",");

    return `₦${naira}.${digits.slice(-2)}`;
};
