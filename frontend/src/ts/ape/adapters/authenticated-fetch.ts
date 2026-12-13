import { envConfig } from "virtual:env-config";

import { getIdToken } from "../../auth/system";

type Envelope<T> = { message: string; data: T };

/**
 * Fetch against the backend with a Firebase bearer token when signed in.
 * Lives in ape/adapters so getIdToken import is allowed (same as ts-rest-adapter).
 */
export async function authenticatedFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T | null> {
  try {
    const headers = new Headers(init?.headers);
    headers.set("Accept", "application/json");
    if (init?.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    const token = await getIdToken();
    // everything called through here needs an account, guests play locally
    if (token === null) return null;
    headers.set("Authorization", `Bearer ${token}`);

    const response = await fetch(new URL(path, envConfig.backendUrl), {
      ...init,
      headers,
    });
    if (!response.ok) return null;
    const body = (await response.json()) as Envelope<T>;
    return body.data;
  } catch {
    return null;
  }
}
