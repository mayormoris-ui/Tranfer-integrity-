// Remembers an unfinished transfer and its idempotency key, so a page refresh can
// recover it. sessionStorage survives a refresh and is separate for each tab.
// The user's email is part of the name, so one user never resumes another's transfer.
const storageName = (email) => `openwallet.pending.${email}`;

export const savePending = (email, pending) =>
    sessionStorage.setItem(storageName(email), JSON.stringify(pending));

export const loadPending = (email) =>
    JSON.parse(sessionStorage.getItem(storageName(email)));

export const clearPending = (email) => sessionStorage.removeItem(storageName(email));
