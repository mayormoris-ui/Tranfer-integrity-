export const MID_TRANSACTION = "mid-transaction";
export const DELAY_AFTER_COMMIT = "delay-after-commit";

const DEFAULT_DELAY_MS = 10000;

// Off unless the flag is set, and always off in production.
const isSimulationEnabled = () =>
    process.env.FAILURE_SIMULATION_ENABLED === "true"
    && process.env.NODE_ENV !== "production";

// Returns the requested simulation, or null when there is none or it is disabled.
export const getSimulatedFailure = (req) => {
    const requested = req.get("X-Simulate-Failure");
    const isKnown = requested === MID_TRANSACTION || requested === DELAY_AFTER_COMMIT;

    return isKnown && isSimulationEnabled() ? requested : null;
};

export const waitForSimulatedDelay = () =>
    new Promise((resolve) => {
        setTimeout(resolve, Number(process.env.SIMULATED_DELAY_MS) || DEFAULT_DELAY_MS);
    });
