import { useState } from "react";
import { validateForm } from "../lib/validation.js";

const FIELDS = [
    { name: "amount", label: "Amount (₦)", placeholder: "0.00", inputMode: "decimal", className: "amount" },
    { name: "recipient", label: "Recipient wallet number", placeholder: "OW-BOB-0001" },
    { name: "narration", label: "Narration (optional)", placeholder: "What is it for?" }
];

export default function TransferForm({ form, ownWalletNumber, onChange, onContinue }) {
    const [errors, setErrors] = useState({});

    const handleSubmit = (event) => {
        event.preventDefault();
        const result = validateForm(form, ownWalletNumber);
        setErrors(result.errors);

        if (result.isValid) {
            onContinue(result.transfer);
        }
    };

    return (
        <form className="step" onSubmit={handleSubmit} noValidate>
            <h2>Send money</h2>

            {FIELDS.map(({ name, label, ...inputProps }) => (
                <div key={name}>
                    <label htmlFor={name}>{label}</label>
                    <input
                        id={name}
                        autoComplete="off"
                        value={form[name]}
                        onChange={(event) => onChange({ ...form, [name]: event.target.value })}
                        aria-invalid={Boolean(errors[name])}
                        aria-describedby={errors[name] ? `${name}-error` : undefined}
                        {...inputProps}
                    />
                    {errors[name] && (
                        <p className="field-error" id={`${name}-error`} role="alert">{errors[name]}</p>
                    )}
                </div>
            ))}

            <button type="submit">Continue</button>
        </form>
    );
}
