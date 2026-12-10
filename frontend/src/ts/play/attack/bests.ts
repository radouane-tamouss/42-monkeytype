import type { AttackDifficulty } from "./config";

export type AttackBest = {
  score: number;
  wave: number;
};

const STORAGE_PREFIX = "mt-attack-best-";

function storageKey(difficulty: AttackDifficulty): string {
  return `${STORAGE_PREFIX}${difficulty}`;
}

export function getAttackBest(difficulty: AttackDifficulty): AttackBest | null {
  try {
    const raw = localStorage.getItem(storageKey(difficulty));
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as Partial<AttackBest>;
    if (
      typeof parsed.score !== "number" ||
      typeof parsed.wave !== "number" ||
      !Number.isFinite(parsed.score) ||
      !Number.isFinite(parsed.wave)
    ) {
      return null;
    }
    return { score: parsed.score, wave: parsed.wave };
  } catch {
    return null;
  }
}

/** Saves when the run beats the stored score. Returns the new best or null. */
export function saveAttackBestIfBetter(
  difficulty: AttackDifficulty,
  run: AttackBest,
): AttackBest | null {
  const current = getAttackBest(difficulty);
  if (current !== null && run.score <= current.score) return null;
  const next: AttackBest = { score: run.score, wave: run.wave };
  try {
    localStorage.setItem(storageKey(difficulty), JSON.stringify(next));
  } catch {
    // private mode / quota: still report the in-memory best for this session
  }
  return next;
}
