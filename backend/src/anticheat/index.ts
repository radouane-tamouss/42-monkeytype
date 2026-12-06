import { CompletedEvent } from "@monkeytype/schemas/results";
import type {
  AnticheatVerdict,
  KeyContext,
  ResultContext,
} from "@monkeytype/schemas/anticheat";
import { getLimits } from "./limits";

// 42: basic checks. They stop edited requests and naive bots, not someone who
// fakes consistent, human looking data. The limits are loose defaults here; the
// real ones are set privately, see `limits.ts`.

export function implemented(): boolean {
  return true;
}

export function validateResult(
  result: CompletedEvent,
  _ctx: ResultContext,
): AnticheatVerdict {
  return verdict(result, [...speedProblems(result), ...keyProblems(result)]);
}

/** Stricter checks the server asks for on fast results. */
export function validateKeys(
  result: CompletedEvent,
  ctx: KeyContext,
): AnticheatVerdict {
  const limits = getLimits();
  const problems: string[] = [];
  const { keySpacingStats, keyDurationStats } = ctx;
  if (
    keySpacingStats.sd <
    keySpacingStats.average * limits.fastMinSpacingVariation
  ) {
    problems.push("keys are too evenly spaced for this speed");
  }
  if (keyDurationStats.average < limits.fastMinHoldMs) {
    problems.push("keys are released too quickly");
  }
  return verdict(result, problems);
}

/** Whether the numbers of a result are possible and agree with each other. */
function speedProblems(result: CompletedEvent): string[] {
  const limits = getLimits();
  const { wpm, rawWpm, charStats, charTotal, testDuration, mode } = result;
  const problems: string[] = [];
  // the client derives both speeds from these counts
  const speedOf = (chars: number): number => (chars * 12) / testDuration;

  if (wpm > limits.maxWpm || rawWpm > limits.maxRawWpm) {
    problems.push("faster than anyone types");
  }
  if (Math.abs(speedOf(charStats[0]) - wpm) > 1) {
    problems.push("wpm doesn't match the characters typed");
  }
  if (Math.abs(speedOf(charTotal) - rawWpm) > 1) {
    problems.push("raw wpm doesn't match the characters typed");
  }
  if (wpm > rawWpm + 1) problems.push("wpm above raw wpm");
  if (result.afkDuration > testDuration) {
    problems.push("away for longer than the test");
  }

  const seconds = mode === "time" ? parseInt(result.mode2) : 0;
  if (
    seconds > 0 &&
    !result.bailedOut &&
    (testDuration < seconds - 1 || testDuration > seconds * 1.1 + 2)
  ) {
    problems.push("duration doesn't match the test length");
  }
  return problems;
}

/** Whether the key timings could come from a person typing this result. */
function keyProblems(result: CompletedEvent): string[] {
  const limits = getLimits();
  const { keySpacing, keyDuration, testDuration, charTotal } = result;
  // long tests are sent without them (the schema checks that they are long)
  if (keySpacing === "toolong" || keyDuration === "toolong") return [];

  if (keySpacing.length + 1 < charTotal * limits.minKeysPerChar) {
    return ["fewer key presses than characters"];
  }
  if (keySpacing.length < limits.minKeysForStats) return [];

  const problems: string[] = [];
  if (Math.abs(keyDuration.length - keySpacing.length - 1) > 1) {
    problems.push("key timings don't line up");
  }
  const total = result.startToFirstKey + sum(keySpacing) + result.lastKeyToEnd;
  if (Math.abs(total - testDuration * 1000) > 500 + testDuration * 30) {
    problems.push("key timings don't add up to the duration");
  }
  if (variation(keySpacing) < limits.minSpacingVariation) {
    problems.push("keys are evenly spaced like a script");
  }
  // some phone keyboards report no hold time at all
  const held = keyDuration.filter((it) => it > 0);
  if (
    held.length >= limits.minKeysForStats &&
    variation(held) < limits.minHoldVariation
  ) {
    problems.push("keys are held evenly like a script");
  }
  return problems;
}

function verdict(result: CompletedEvent, problems: string[]): AnticheatVerdict {
  if (problems.length === 0) return { pass: true, logs: [] };
  const { mode, mode2, wpm, rawWpm, acc, testDuration } = result;
  return {
    pass: false,
    logs: [
      {
        event: "anticheat_rejected",
        message: { problems, mode, mode2, wpm, rawWpm, acc, testDuration },
        important: true,
      },
    ],
  };
}

function sum(values: number[]): number {
  return values.reduce((total, it) => total + it, 0);
}

/** Standard deviation relative to the average. */
function variation(values: number[]): number {
  const average = sum(values) / values.length;
  if (average <= 0) return 0;
  const squares = values.map((it) => (it - average) ** 2);
  return Math.sqrt(sum(squares) / values.length) / average;
}
