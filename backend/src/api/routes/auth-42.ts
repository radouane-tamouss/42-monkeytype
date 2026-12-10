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
  const frontendOrigin = getFrontendOrigin(req.query["origin"]);
  const credentials = getFtCredentials();
  if (credentials === undefined) {
    redirectToFrontend(
      res,
      { ft_error: "42 sign in is not configured" },
      frontendOrigin,
    );
    return;
  }
  if (typeof nonce !== "string" || !NONCE_PATTERN.test(nonce)) {
    redirectToFrontend(
      res,
      { ft_error: "Invalid sign in request" },
      frontendOrigin,
    );
    return;
  }

  const callback = new URL(credentials.redirectUri);
  if (isDevEnvironment() && req.hostname !== callback.hostname) {
    const login = new URL("login", callback);
    login.search = new URLSearchParams({
      nonce,
      origin: frontendOrigin,
    }).toString();
    res.redirect(login.toString());
    return;
  }

  // ties the callback to this browser
  const state = randomBytes(24).toString("hex");
  res.cookie(COOKIE, JSON.stringify({ state, nonce, frontendOrigin }), {
    httpOnly: true,
    sameSite: "lax",
    secure: credentials.redirectUri.startsWith("https:"),
    maxAge: 10 * 60 * 1000,
  });
  res.redirect(getAuthorizeUrl(credentials, state));
});

router.get("/callback", async (req, res) => {
  const { state, nonce, frontendOrigin } = readLoginCookie(req);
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
    redirectToFrontend(
      res,
      {
        ft_error: "42 sign in was cancelled or expired, please try again",
      },
      frontendOrigin,
    );
    return;
  }

  try {
    const { user, photo } = await fetchFtUser(credentials, code);
    // the redirect uri is this server's public address
    const token = await signInFtUser(user, photo, credentials.redirectUri);
    redirectToFrontend(
      res,
      { ft_token: token, ft_nonce: nonce },
      frontendOrigin,
    );
  } catch (e) {
    Logger.error(`42 sign in failed: ${getErrorMessage(e)}`);
    redirectToFrontend(res, { ft_error: "42 sign in failed" }, frontendOrigin);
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

function getFrontendOrigin(requested?: unknown): string {
  const configured = new URL(
    isDevEnvironment()
      ? (process.env["FT_FRONTEND_URL"] ?? getFrontendUrl())
      : getFrontendUrl(),
  );
  if (
    isDevEnvironment() &&
    ["localhost", "127.0.0.1"].includes(configured.hostname)
  ) {
    const alias = new URL(configured);
    alias.hostname =
      configured.hostname === "localhost" ? "127.0.0.1" : "localhost";
    if (requested === alias.origin) return alias.origin;
  }
  return configured.origin;
}

/** In the fragment, which browsers never send to a server. */
function redirectToFrontend(
  res: Response,
  params: Record<string, string>,
  requestedOrigin?: string,
): void {
  const frontendOrigin = getFrontendOrigin(requestedOrigin);
  res.redirect(
    `${frontendOrigin}/login#${new URLSearchParams(params).toString()}`,
  );
}

function readLoginCookie(req: Request): {
  state?: string;
  nonce?: string;
  frontendOrigin?: string;
} {
  const prefix = `${COOKIE}=`;
  const cookie = req.headers.cookie
    ?.split(";")
    .map((it) => it.trim())
    .find((it) => it.startsWith(prefix));
  if (cookie === undefined) return {};
  try {
    const value: unknown = JSON.parse(
      decodeURIComponent(cookie.slice(prefix.length)),
    );
    if (
      typeof value === "object" &&
      value !== null &&
      "state" in value &&
      typeof value.state === "string" &&
      "nonce" in value &&
      typeof value.nonce === "string" &&
      "frontendOrigin" in value &&
      typeof value.frontendOrigin === "string"
    ) {
      return {
        state: value.state,
        nonce: value.nonce,
        frontendOrigin: value.frontendOrigin,
      };
    }
  } catch {
    // Invalid or expired login cookie.
  }
  return {};
}

export default router;
