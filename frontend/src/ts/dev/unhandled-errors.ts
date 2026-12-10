// Installed at the top of the entry, before render, so it also catches
// errors thrown while modules load and during the first render.
import { showErrorNotification } from "../states/notifications";
import { isDevEnvironment } from "../utils/env";

function asMessage(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.message;
  if (value === undefined || value === null) return "Undefined message";
  try {
    return JSON.stringify(value);
  } catch {
    return "Undefined message";
  }
}

/** Vite HMR websocket: fires while the client reconnects after the server restarts. */
function isViteHmrNoise(message: string): boolean {
  return message.includes("send was called before connect");
}

/** Same toast at most once per window — Vite HMR (and similar) can reject in a loop. */
const recentToasts = new Map<string, number>();
const DEDUPE_MS = 10_000;

function shouldShowToast(key: string): boolean {
  const now = Date.now();
  const last = recentToasts.get(key);
  if (last !== undefined && now - last < DEDUPE_MS) return false;
  recentToasts.set(key, now);
  return true;
}

window.onerror = function (message, url, line, column, error): void {
  if (!isDevEnvironment()) return;
  const text = error?.message ?? asMessage(message);
  if (isViteHmrNoise(text)) return;
  if (!shouldShowToast(`error:${text}`)) return;
  showErrorNotification(text, {
    customTitle: "DEV: Unhandled error",
    durationMs: 5000,
    important: true,
  });
  console.error({ message, url, line, column, error });
};

window.onunhandledrejection = function (e): void {
  if (!isDevEnvironment()) return;
  const text = asMessage(e.reason);
  if (isViteHmrNoise(text)) {
    e.preventDefault();
    return;
  }
  if (!shouldShowToast(`rejection:${text}`)) {
    e.preventDefault();
    return;
  }
  showErrorNotification(text, {
    customTitle: "DEV: Unhandled rejection",
    durationMs: 5000,
    important: true,
  });
};
