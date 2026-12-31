import { useState } from "react";
import TransferSummary from "./TransferSummary.jsx";

const canSimulate = import.meta.env.DEV && import.meta.env.VITE_SHOW_FAILURE_SIMULATION === "true";

export default function ConfirmStep({ transfer, onConfirm, onCancel }) {
    const [simulateFailure, setSimulateFailure] = useState("");

    return (
        <section className="step" aria-labelledby="confirm-title">
            <h2 id="confirm-title">Confirm transfer</h2>
            <p>Check the details. Nothing is sent until you confirm.</p>
            <TransferSummary transfer={transfer} />

            {canSimulate && (
                <div className="simulation">
                    <label htmlFor="simulation">Simulate a failure (development only)</label>
                    <select
                        id="simulation" value={simulateFailure}
                        onChange={(event) => setSimulateFailure(event.target.value)}
                    >
                        <option value="">None</option>
                        <option value="mid-transaction">Error partway through</option>
                        <option value="delay-after-commit">Lose the response</option>
                    </select>
                </div>
            )}

            <div className="actions">
                <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
                <button type="button" onClick={() => onConfirm(simulateFailure)}>Confirm</button>
            </div>
        </section>
    );
}
