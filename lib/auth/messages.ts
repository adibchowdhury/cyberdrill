/**
 * Plain-language messages for sign-in and sign-up failures, chosen by
 * Supabase's error code so the learner never sees a raw provider message.
 */
type AuthFailure = { code?: string | null; message?: string | null; status?: number | null };

const GENERIC_SIGN_IN = "We could not sign you in. Check your email and password and try again.";
const GENERIC_SIGN_UP = "We could not create your account. Check your email and password and try again.";
const TRY_LATER = "Too many attempts. Wait a few minutes and try again.";

export function signInErrorMessage(error: AuthFailure) {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password do not match. Check them and try again, or reset your password.";
    case "email_not_confirmed":
      return "Confirm your email first: open the link we sent you, then sign in. Check your spam folder if you cannot find it.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return TRY_LATER;
    case "user_banned":
      return "This account cannot sign in. Contact us if you think this is a mistake.";
    default:
      return error.status === 429 ? TRY_LATER : GENERIC_SIGN_IN;
  }
}

/**
 * Whether a sign-up used an email that already has a confirmed account. With email confirmation on,
 * Supabase reports success with a made-up user that has no identities, and sends no email.
 * An unconfirmed account keeps its identity and gets a new confirmation email, so it does not count.
 */
export function emailAlreadyRegistered(user: { identities?: unknown[] } | null, error: AuthFailure | null) {
  if (error) return error.code === "user_already_exists" || error.code === "email_exists";
  return user?.identities?.length === 0;
}

export function signUpErrorMessage(error: AuthFailure) {
  switch (error.code) {
    case "weak_password":
      return "That password is too easy to guess. Choose a longer or less common one.";
    case "email_address_invalid":
    case "validation_failed":
      return "Enter a valid email address.";
    case "user_already_exists":
    case "email_exists":
      return "An account with that email already exists.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return TRY_LATER;
    case "signup_disabled":
      return "Sign-ups are paused right now. Try again later.";
    default:
      return error.status === 429 ? TRY_LATER : GENERIC_SIGN_UP;
  }
}
