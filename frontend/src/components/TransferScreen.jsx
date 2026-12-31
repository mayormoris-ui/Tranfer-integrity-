import { useEffect, useState } from "react";
import { getWallet } from "../lib/api.js";
import { formatKobo } from "../lib/money.js";
import { useTransfer } from "../useTransfer.js";
import ConfirmStep from "./ConfirmStep.jsx";
import TransferForm from "./TransferForm.jsx";
import TransferStatus from "./TransferStatus.jsx";

const EMPTY_FORM = { recipient: "", amount: "", narration: "" };

const formFromTransfer = ({ recipient, amountKobo, narration }) => ({
    recipient,
    amount: formatKobo(amountKobo).slice(1),
    narration
});

export default function TransferScreen({ session, onSessionExpired, onSignOut }) {
    const { token, user } = session;
    const [form, setForm] = useState(EMPTY_FORM);
    const [transferToConfirm, setTransferToConfirm] = useState(null);
    const [wallet, setWallet] = useState(null);

    const { view, transfer, confirm, checkAgain, sendAgain, startNew } = useTransfer({
        token,
        email: user.email,
        onSignedOut: onSessionExpired
    });

    // Reload the balance when the screen opens and whenever a transfer changes state.
    useEffect(() => {
        let isCurrent = true;

        getWallet(token)
            .then((latest) => isCurrent && setWallet(latest))
            // The balance is only for information, so hide it rather than show an old one.
            .catch(() => isCurrent && setWallet(null));

        return () => {
            isCurrent = false;
        };
    }, [token, view.state]);

    const handleConfirm = (simulateFailure) => {
        confirm(transferToConfirm, simulateFailure);
        setTransferToConfirm(null);
    };

    const handleStartNew = ({ keepDetails }) => {
        setForm(keepDetails ? formFromTransfer(transfer) : EMPTY_FORM);
        startNew();
    };

    const renderStep = () => {
        if (view.state !== "idle") {
            return (
                <TransferStatus
                    view={view}
                    transfer={transfer}
                    onCheckAgain={checkAgain}
                    onSendAgain={sendAgain}
                    onStartNew={handleStartNew}
                />
            );
        }

        if (transferToConfirm) {
            return (
                <ConfirmStep
                    transfer={transferToConfirm}
                    onConfirm={handleConfirm}
                    onCancel={() => setTransferToConfirm(null)}
                />
            );
        }

        return (
            <TransferForm
                form={form}
                ownWalletNumber={wallet?.wallet_number}
                onChange={setForm}
                onContinue={setTransferToConfirm}
            />
        );
    };

    return (
        <>
            <header className="panel">
                <div className="account">
                    <span className="avatar" aria-hidden="true">{user.full_name.charAt(0)}</span>
                    <p>
                        <small>Welcome back</small>
                        <strong>{user.full_name}</strong>
                    </p>
                    <button type="button" className="dark" onClick={onSignOut}>Sign out</button>
                </div>
                <div className="balance-card">
                    <small>Total balance</small>
                    <strong className="balance">{wallet ? formatKobo(wallet.balance) : "₦ —"}</strong>
                    <small>{wallet?.wallet_number ?? "Balance not available"}</small>
                </div>
            </header>
            {renderStep()}
        </>
    );
}
