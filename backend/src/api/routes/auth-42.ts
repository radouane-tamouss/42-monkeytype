import { randomBytes } from "crypto";
import { Request, Response, Router } from "express";
import * as FtProfilesDal from "../../dal/ft-profiles";
import { signInFtUser } from "../../services/ft-account";
import { getErrorMessage } from "../../utils/error";
import {
  fetchFtUser,
  getAuthorizeUrl,
  getFtCredentials,
} from "../../utils/ft-api";
import Logger from "../../utils/logger";
import { getFrontendUrl, isDevEnvironment } from "../../utils/misc";

const COOKIE = "ft_oauth";
const NONCE_PATTERN = /^[a-zA-Z0-9-]{16,64}$/;

const router = Router();

/**
 * Starts the 42 sign in. `nonce` is a random value the frontend keeps, and
 * gets back with the token, so it only accepts a sign in it started itself.
 */
router.get("/login", (req, res) => {
  const nonce = req.query["nonce"];
  const credentials = getFtCredentials();
  if (credentials === undefined) {
    redirectToFrontend(res, { ft_error: "42 sign in is not configured" });
    return;
  }
  if (typeof nonce !== "string" || !NONCE_PATTERN.test(nonce)) {
    redirectToFrontend(res, { ft_error: "Invalid sign in request" });
    return;
  }

  // ties the callback to this browser
  const state = randomBytes(24).toString("hex");
  res.cookie(COOKIE, `${state}.${nonce}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: credentials.redirectUri.startsWith("https:"),
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(getAuthorizeUrl(credentials, state));
});

router.get("/callback", async (req, res) => {
  const [state, nonce] = readCookie(req, COOKIE)?.split(".") ?? [];
  res.clearCookie(COOKIE);

  const credentials = getFtCredentials();
  const { code, state: returnedState } = req.query;
  if (
    credentials === undefined ||
    state === undefined ||
    nonce === undefined ||
    returnedState !== state ||
    typeof code !== "string"
  ) {
    redirectToFrontend(res, {
      ft_error: "42 sign in was cancelled or expired, please try again",
    });
    return;
  }

  try {
    const { user, photo } = await fetchFtUser(credentials, code);
    // the redirect uri is this server's public address
    const token = await signInFtUser(user, photo, credentials.redirectUri);
    redirectToFrontend(res, { ft_token: token, ft_nonce: nonce });
  } catch (e) {
    Logger.error(`42 sign in failed: ${getErrorMessage(e)}`);
    redirectToFrontend(res, { ft_error: "42 sign in failed" });
  }
});

router.get("/photo/:uid", async (req, res) => {
  const photo = await FtProfilesDal.getPhoto(req.params["uid"] ?? "").catch(
    () => null,
  );
  if (photo === null) {
    res.sendStatus(404);
    return;
  }
  // the frontend is on another origin, which helmet would block by default
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.type(photo.type).send(photo.data);
});

/** In the fragment, which browsers never send to a server. */
function redirectToFrontend(
  res: Response,
  params: Record<string, string>,
): void {
  const frontendUrl = isDevEnvironment()
    ? (process.env["FT_FRONTEND_URL"] ?? getFrontendUrl())
    : getFrontendUrl();
  res.redirect(
    `${frontendUrl}/login#${new URLSearchParams(params).toString()}`,
  );
}

function readCookie(req: Request, name: string): string | undefined {
  const prefix = `${name}=`;
  const cookie = req.headers.cookie
    ?.split(";")
    .map((it) => it.trim())
    .find((it) => it.startsWith(prefix));
  return cookie === undefined
    ? undefined
    : decodeURIComponent(cookie.slice(prefix.length));
}

export default router;
