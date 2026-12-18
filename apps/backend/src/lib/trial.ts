/** Trial run = Shiprocket not connected yet. Simulated courier updates are allowed only then. */
export const isTrialRun = () => !(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD)
