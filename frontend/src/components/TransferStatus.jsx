import TransferSummary from "./TransferSummary.jsx";

const STATES = {
    processing: {
        icon: "…",
        title: "Processing",
        message: () => "We are sending your transfer. Please wait."
    },
    pending: {
        icon: "?",
        title: "Pending confirmation",
        message: ({ isChecking, canResend }) => {
            if (isChecking) {
                return "We are confirming your transfer. Please do not send it again.";
            }

            return canResend
                ? "The server has no record of this transfer yet. You can safely send it again: it cannot be paid twice."
                : "We still cannot confirm this transfer. Your money may or may not have been sent.";
        }
    },
    successful: {
        icon: "✓",
        title: "Successful",
        message: () => "Your transfer is complete."
    },
    failed: {
        icon: "✕",
        title: "Failed",
        message: ({ reason }) => `${reason} No money left your wallet.`
    }
};

export default function TransferStatus({ view, transfer, onCheckAgain, onSendAgain, onStartNew }) {
    const { icon, title, message } = STATES[view.state];
    const isStuck = view.state === "pending" && !view.isChecking;

    return (
        <section className={`step status ${view.state}`}>
            <div role="status">
                <span className="icon" aria-hidden="true">{icon}</span>
                <h2>{title}</h2>
                <p>{message(view)}</p>
            </div>

            <TransferSummary transfer={transfer} reference={view.transfer?.reference} />

            {view.state === "processing" && (
                <button type="button" disabled aria-busy="true">Sending…</button>
            )}

            {isStuck && (
                <div className="actions">
                    <button type="button" className="secondary" onClick={onCheckAgain}>Check again</button>
                    {view.canResend && <button type="button" onClick={onSendAgain}>Send again safely</button>}
                </div>
            )}

            {view.state === "successful" && (
                <button type="button" onClick={() => onStartNew({ keepDetails: false })}>New transfer</button>
            )}

            {view.state === "failed" && (
                <button type="button" onClick={() => onStartNew({ keepDetails: true })}>Edit and try again</button>
            )}
        </section>
    );
}
