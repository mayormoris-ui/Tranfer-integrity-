import { formatKobo } from "../lib/money.js";

export default function TransferSummary({ transfer, reference }) {
    // There are no fees, so the total debit equals the amount.
    const rows = [
        ["To", transfer.recipient],
        ["Amount", formatKobo(transfer.amountKobo)],
        ["Total debit", formatKobo(transfer.amountKobo)],
        ...(transfer.narration ? [["Narration", transfer.narration]] : []),
        ...(reference ? [["Reference", reference]] : [])
    ];

    return (
        <dl className="summary">
            {rows.map(([name, value]) => (
                <div key={name}>
                    <dt>{name}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    );
}
