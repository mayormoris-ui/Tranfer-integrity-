import { useState } from "react";
import { ServerError, signIn } from "../lib/api.js";

export default function SignIn({ notice, onSignedIn }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isBusy, setIsBusy] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setIsBusy(true);
        setError("");

        try {
            onSignedIn(await signIn(email, password));
        } catch (problem) {
            setError(problem instanceof ServerError
                ? problem.message
                : "We could not reach the server. Please try again.");
            setIsBusy(false);
        }
    };

    return (
        <>
            <header className="panel welcome">
                <h1>OpenWallet</h1>
                <p>Send money once, and know it arrived.</p>
            </header>

            <form className="step" onSubmit={handleSubmit}>
                <h2>Sign in</h2>
                {notice && <p className="notice" role="status">{notice}</p>}

                <div>
                    <label htmlFor="email">Email</label>
                    <input
                        id="email" type="email" autoComplete="username" required
                        value={email} onChange={(event) => setEmail(event.target.value)}
                    />
                </div>

                <div>
                    <label htmlFor="password">Password</label>
                    <input
                        id="password" type="password" autoComplete="current-password" required
                        value={password} onChange={(event) => setPassword(event.target.value)}
                    />
                </div>

                {error && <p className="field-error" role="alert">{error}</p>}
                <button type="submit" disabled={isBusy}>{isBusy ? "Signing in…" : "Sign in"}</button>
            </form>
        </>
    );
}
