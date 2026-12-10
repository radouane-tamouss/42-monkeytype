import { getConfig } from "../config/store";

const keys = {
  off: "Tab",
  tab: "Tab",
  esc: "Escape",
  enter: "Enter",
} as const;

export function getRestartKey(): "Tab" | "Escape" | "Enter" {
  return keys[getConfig.quickRestart];
}

export function isRestartKey(event: KeyboardEvent): boolean {
  return event.key === getRestartKey() && !event.shiftKey;
}
