# Written answers

## Question 1: Atomicity

My implementation guarantees atomicity through the transferMoney() function in transfer.service.js, using PostgreSQL transactions.
The transaction starts with BEGIN and ends with either COMMIT or ROLLBACK.
All operations, including wallet locking, balance checks, debit, credit, ledger entries and transaction status updates, happen within this boundary.
If everything succeeds, COMMIT saves all changes; if an error occurs, ROLLBACK undoes them.
Separate commits could cause a partial transfer, such as debiting the sender without crediting the recipient.

## Question 2: Double-entry ledger

My system uses double-entry bookkeeping to maintain an auditable financial record of every transfer.\
Each successful transfer records an equal DEBIT from the sender and CREDIT to the recipient.\
This ensures that the total debits always equal the total credits.\
I would verify balances by calculating each wallet's total credits minus total debits and comparing that with its stored balance.\
This makes discrepancies detectable and helps maintain financial accuracy and accountability.

## Question 3: Idempotency

My system uses double-entry bookkeeping to maintain an auditable financial record of every transfer.
Each successful transfer records an equal DEBIT from the sender and CREDIT to the recipient.
This ensures that the total debits always equal the total credits.
I would verify balances by calculating each wallet's total credits minus total debits and comparing that with its stored balance.
This makes discrepancies detectable and helps maintain financial accuracy and accountability.

## Question 4: Failed transfers

For insufficient funds, the system rejects the transfer with an INSUFFICIENT_FUNDS error and returns HTTP 422 without creating ledger entries.
If a failure occurs mid-transaction, PostgreSQL executes ROLLBACK, undoing all uncommitted database changes.
No ledger entries remain because financial entries should only persist when the transfer completes successfully.
This prevents partial debits or credits and keeps wallet balances consistent.
The key difference is that insufficient funds is a business rejection, while a mid-transaction failure is a database rollback.

## Question 5: Reversals (design only)

I would create a new reversal transaction linked to the original transaction, with opposite DEBIT and CREDIT ledger entries for the same amount.
The original transaction and its ledger entries remain unchanged to preserve the audit trail.
I would add a reversed_transaction_id reference with a UNIQUE constraint to prevent the original transaction from being reversed twice.
A reversed transfer was previously successful but later undone, while a failed transfer never completed successfully.
Reversal preserves financial history and ensures every correction is traceable.

## Question 6: Reconciliation (design only)

I would run reconciliation checks to identify successful transactions missing a debit or credit entry, unequal debit and credit amounts, and wallet balances that differ from their ledger totals.
I would also check for duplicate entries, invalid statuses and orphaned ledger records.
Any mismatch would be flagged, investigated and reported for controlled correction.
Reconciliation must never directly modify financial records because that could hide errors and destroy the audit trail.
Corrections should be made through authorised transactions, preserving the original records and full financial history.

## Question 7: Lost response

The user sees a timeout or an unknown transfer status, not an automatic failure message.
The frontend retains the original idempotency key and uses it to retry the request or check the transaction status.
The backend retrieves the original committed result using that key and returns the existing transaction details.
The same key prevents the transfer from executing twice.
This allows the frontend to display the true outcome without creating a duplicate transfer.

## Question 8: Refresh during processing

When the user refreshes, the frontend restores the pending transfer using its saved idempotency key.
The key is stored in browser storage, such as sessionStorage, before the request is sent.
This allows the application to recover the original transfer intent after a refresh.
It reuses the same key to check the transaction status or retry safely.
This prevents a new key from being generated and accidentally creating a duplicate transfer.

## Question 9: Why server-side

Frontend validation improves user experience, but it can be bypassed or manipulated by users.
The backend must authenticate the sender, verify available funds and enforce transfer rules securely.
The database performs the balance updates and ledger writes within one atomic transaction.
This prevents unauthorised balance changes, fraud and inconsistent financial records.
The server and database must remain the authoritative source of truth for every transfer.

## Question 10: Testing approach

I test atomicity by simulating a failure after the sender is debited but before the recipient is credited.
The test verifies that the transaction rolls back, both wallet balances remain unchanged, and no ledger entries persist.
It would fail if the transfer were not atomic because the sender could lose money without the recipient receiving it.
For idempotency, I send the same request twice with the same key and verify that only one transaction and two ledger entries exist.
I also test that reusing the key with a different payload returns HTTP 422 without executing another transfer.
