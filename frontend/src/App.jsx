import { useCallback, useState } from "react";
import SignIn from "./components/SignIn.jsx";
import TransferScreen from "./components/TransferScreen.jsx";

const SESSION_NAME = "openwallet.session";

export default function App() {
    const [session, setSession] = useState(() => JSON.parse(sessionStorage.getItem(SESSION_NAME)));
    const [notice, setNotice] = useState("");

    const handleSignedIn = (newSession) => {
        sessionStorage.setItem(SESSION_NAME, JSON.stringify(newSession));
        setNotice("");
        setSession(newSession);
    };

    const signOut = useCallback((message = "") => {
        sessionStorage.removeItem(SESSION_NAME);
        setNotice(message);
        setSession(null);
    }, []);

    const handleSessionExpired = useCallback(
        () => signOut("Your session has expired. Please sign in again."),
        [signOut]
    );

    return (
        <main className="app">
            {session ? (
                <TransferScreen
                    session={session}
                    onSessionExpired={handleSessionExpired}
                    onSignOut={() => signOut()}
                />
            ) : (
                <SignIn notice={notice} onSignedIn={handleSignedIn} />
            )}

            <footer>Simulated funds only</footer>
        </main>
    );
}
