import { envConfig } from "virtual:env-config";
import { Auth, signInWithCustomToken } from "firebase/auth";
import {
  showErrorNotification,
  showNoticeNotification,
} from "../states/notifications";

const NONCE_KEY = "ftLoginNonce";
const RETURN_KEY = "ftLoginReturnTo";

// read at load, before anything rewrites the URL, and scrubbed right away
const returned = takeRedirectParams();

/**
 * Leaves for the backend, which sends the student on to 42. `returnTo` is the
 * account settings page to come back to, when signing in to confirm an action.
 */
export function startFtLogin(returnTo?: string): void {
  const nonce = crypto.randomUUID();
  window.sessionStorage.setItem(NONCE_KEY, nonce);
  if (returnTo === undefined) window.sessionStorage.removeItem(RETURN_KEY);
  else window.sessionStorage.setItem(RETURN_KEY, returnTo);
  const url = new URL("/auth/42/login", envConfig.backendUrl);
  url.search = new URLSearchParams({
    nonce,
    origin: window.location.origin,
  }).toString();
  window.location.assign(url);
}

/** Signs in if this page load is the return from 42. */
export async function finishFtLogin(auth: Auth): Promise<void> {
  if (returned === undefined) return;
  const { params, confirming } = returned;

  const error = params.get("ft_error");
  if (error !== null) {
    showErrorNotification(error);
    return;
  }

  const token = params.get("ft_token");
  const nonce = window.sessionStorage.getItem(NONCE_KEY);
  window.sessionStorage.removeItem(NONCE_KEY);
  // a link carrying someone else's token must not sign this browser in
  if (token === null || nonce === null || params.get("ft_nonce") !== nonce) {
    showErrorNotification("42 sign in expired, please try again");
    return;
  }

  try {
    await signInWithCustomToken(auth, token);
  } catch (e) {
    showErrorNotification("42 sign in failed", { error: e });
    return;
  }
  // nothing is done for them: they repeat it on the account they now see
  if (confirming) {
    showNoticeNotification(
      "Confirmed with 42. You can now repeat the action.",
      {
        durationMs: 10_000,
      },
    );
  }
}

function takeRedirectParams():
  | { params: URLSearchParams; confirming: boolean }
  | undefined {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.has("ft_token") && !params.has("ft_error")) return undefined;
  const returnTo = window.sessionStorage.getItem(RETURN_KEY);
  window.sessionStorage.removeItem(RETURN_KEY);
  const confirming = returnTo?.startsWith("/account-settings") === true;
  window.history.replaceState(
    window.history.state,
    "",
    confirming ? returnTo : window.location.pathname + window.location.search,
  );
  return { params, confirming };
}
