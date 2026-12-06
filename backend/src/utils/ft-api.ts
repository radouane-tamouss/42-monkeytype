import { z } from "zod";
import { getErrorMessage } from "./error";
import Logger from "./logger";

const AUTHORIZE_URL = "https://api.intra.42.fr/oauth/authorize";
const TOKEN_URL = "https://api.intra.42.fr/oauth/token";
const ME_URL = "https://api.intra.42.fr/v2/me";
const PHOTO_HOST = "cdn.intra.42.fr";
const PHOTO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const TokenSchema = z.object({ access_token: z.string().min(1) });

const MeSchema = z.object({
  id: z.number().int().positive(),
  login: z.string().min(1),
  email: z.string().email(),
  image: z
    .object({
      link: z.string().url().nullish(),
      versions: z.object({ medium: z.string().url().nullish() }).nullish(),
    })
    .nullish(),
  campus: z.array(z.object({ id: z.number(), name: z.string() })).default([]),
  campus_users: z
    .array(z.object({ campus_id: z.number(), is_primary: z.boolean() }))
    .default([]),
  pool_month: z.string().nullish(),
  pool_year: z.string().nullish(),
});

export type FtUser = {
  id: number;
  login: string;
  email: string;
  image: string | null;
  campus: string | null;
  /** month and year of the student's pool, like "september 2024" */
  promo: string | null;
};

export type FtPhoto = { type: string; data: Buffer };

type FtCredentials = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

/** 42 sign in is on once a client id is configured. */
export function isFtAuthEnabled(): boolean {
  return (process.env["FT_CLIENT_ID"] ?? "") !== "";
}

export function getFtCredentials(): FtCredentials | undefined {
  const clientId = process.env["FT_CLIENT_ID"] ?? "";
  const clientSecret = process.env["FT_CLIENT_SECRET"] ?? "";
  if (clientId === "" || clientSecret === "") return undefined;
  return {
    clientId,
    clientSecret,
    redirectUri:
      process.env["FT_REDIRECT_URI"] ??
      "http://localhost:5005/auth/42/callback",
  };
}

export function getAuthorizeUrl(
  credentials: FtCredentials,
  state: string,
): string {
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: credentials.clientId,
    redirect_uri: credentials.redirectUri,
    response_type: "code",
    scope: "public",
    state,
  }).toString();
  return url.toString();
}

/** Trades the authorization code for the signed in student's profile and photo. */
export async function fetchFtUser(
  credentials: FtCredentials,
  code: string,
): Promise<{ user: FtUser; photo: FtPhoto | null }> {
  const tokenResponse = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: credentials.redirectUri,
      code,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!tokenResponse.ok) {
    throw new Error(`42 token request failed: ${tokenResponse.status}`);
  }
  const { access_token: accessToken } = TokenSchema.parse(
    await tokenResponse.json(),
  );

  const meResponse = await fetch(ME_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!meResponse.ok) {
    throw new Error(`42 profile request failed: ${meResponse.status}`);
  }
  const body: unknown = await meResponse.json();
  const user = parseFtUser(body);
  const medium = MeSchema.parse(body).image?.versions?.medium ?? null;
  return { user, photo: await fetchPhoto([medium, user.image], accessToken) };
}

/**
 * The first photo link the image server gives us, requested with the student's
 * own token. `null` if it refuses: signing in works without a photo.
 */
async function fetchPhoto(
  links: (string | null)[],
  accessToken: string,
): Promise<FtPhoto | null> {
  for (const link of links) {
    if (link === null || !isPhotoLink(link)) continue;
    try {
      const response = await fetch(link, {
        headers: { Authorization: `Bearer ${accessToken}` },
        // the token must not follow a redirect elsewhere
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      const type = response.headers.get("content-type")?.split(";")[0] ?? "";
      if (!response.ok || !PHOTO_TYPES.has(type)) {
        Logger.warning(`42 photo refused: ${response.status} ${type}`);
        continue;
      }
      const data = Buffer.from(await response.arrayBuffer());
      if (data.length <= MAX_PHOTO_BYTES) return { type, data };
      Logger.warning(`42 photo too large: ${data.length} bytes`);
    } catch (e) {
      Logger.warning(`42 photo request failed: ${getErrorMessage(e)}`);
    }
  }
  return null;
}

/** Only 42's image server gets the token. */
function isPhotoLink(link: string): boolean {
  const url = new URL(link);
  return url.protocol === "https:" && url.hostname === PHOTO_HOST;
}

function parseFtUser(body: unknown): FtUser {
  const me = MeSchema.parse(body);
  const primaryId = me.campus_users.find((it) => it.is_primary)?.campus_id;
  const campus = me.campus.find((it) => it.id === primaryId) ?? me.campus[0];
  return {
    id: me.id,
    login: me.login,
    email: me.email,
    image: me.image?.link ?? null,
    campus: campus?.name ?? null,
    promo: toPromo(me.pool_month ?? "", me.pool_year ?? ""),
  };
}

function toPromo(month: string, year: string): string | null {
  if (month === "" || year === "") return null;
  return `${month.toLowerCase()} ${year}`;
}

export const __testing = { parseFtUser, fetchPhoto };
