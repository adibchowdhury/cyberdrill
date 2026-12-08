/** Site login is required only when this is exactly "true". Unset stays open. */
export const requireAuth = process.env.NEXT_PUBLIC_REQUIRE_AUTH?.trim() === "true";

/** The simulated Windows lock screen is skipped unless this is exactly "false". */
export const simSkipSignIn = process.env.NEXT_PUBLIC_SIM_SKIP_SIGNIN?.trim() !== "false";
