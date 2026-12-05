import { envConfig } from "virtual:env-config";
import { Auth, signInWithCustomToken } from "firebase/auth";
import { showErrorNotification } from "../states/notifications";

const NONCE_KEY = "ftLoginNonce";

// read at load, before anything rewrites the URL, and scrubbed right away
const returned = takeRedirectParams();

/** Leaves for the backend, which sends the student on to 42. */
export function startFtLogin(): void {
  const nonce = crypto.randomUUID();
  window.sessionStorage.setItem(NONCE_KEY, nonce);
  window.location.assign(
    `${envConfig.backendUrl}/auth/42/login?nonce=${nonce}`,
  );
}

/** Signs in if this page load is the return from 42. */
export async function finishFtLogin(auth: Auth): Promise<void> {
  if (returned === undefined) return;

  const error = returned.get("ft_error");
  if (error !== null) {
    showErrorNotification(error);
    return;
  }

  const token = returned.get("ft_token");
  const nonce = window.sessionStorage.getItem(NONCE_KEY);
  window.sessionStorage.removeItem(NONCE_KEY);
  // a link carrying someone else's token must not sign this browser in
  if (token === null || nonce === null || returned.get("ft_nonce") !== nonce) {
    showErrorNotification("42 sign in expired, please try again");
    return;
  }

  try {
    await signInWithCustomToken(auth, token);
  } catch (e) {
    showErrorNotification("42 sign in failed", { error: e });
  }
}

function takeRedirectParams(): URLSearchParams | undefined {
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.has("ft_token") && !params.has("ft_error")) return undefined;
  window.history.replaceState(
    window.history.state,
    "",
    window.location.pathname + window.location.search,
  );
  return params;
}
