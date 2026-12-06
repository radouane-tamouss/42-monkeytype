import { afterEach, describe, expect, it } from "vitest";
import { CompletedEvent } from "@monkeytype/schemas/results";
import { validateKeys, validateResult } from "../../src/anticheat";

const ctx = { clientVersion: "x", uaStringifiedObject: "", lbOptOut: false };

// uneven, like typing: 129 gaps averaging 114ms
const spacing = Array.from({ length: 129 }, (_, i) => 60 + ((i * 37) % 109));
const spacingTotal = spacing.reduce((a, b) => a + b, 0);

/** The shape of a real 15 second result. */
function result(changes: Partial<CompletedEvent> = {}): CompletedEvent {
  return {
    mode: "time",
    mode2: "15",
    wpm: 97.6,
    rawWpm: 104.8,
    acc: 91.18,
    charStats: [122, 6, 1, 0],
    charTotal: 131,
    testDuration: 15,
    afkDuration: 0,
    bailedOut: false,
    startToFirstKey: 0,
    lastKeyToEnd: 15000 - spacingTotal,
    keySpacing: spacing,
    keyDuration: Array.from({ length: 130 }, (_, i) => 50 + ((i * 23) % 61)),
    ...changes,
  } as CompletedEvent;
}

function problems(changes: Partial<CompletedEvent>): unknown {
  const verdict = validateResult(result(changes), ctx);
  const message = verdict.logs[0]?.message as { problems: string[] };
  return verdict.pass ? [] : message.problems;
}

describe("anticheat", () => {
  afterEach(() => {
    delete process.env["ANTICHEAT_LIMITS"];
  });

  it("accepts a normal result", () => {
    expect(problems({})).toEqual([]);
  });

  it.each<[string, Partial<CompletedEvent>, string]>([
    ["an edited wpm", { wpm: 180 }, "wpm doesn't match the characters typed"],
    [
      "an impossible speed",
      { wpm: 480, rawWpm: 480, charStats: [600, 0, 0, 0], charTotal: 600 },
      "faster than anyone types",
    ],
    [
      "a shortened test",
      { testDuration: 10, wpm: 146.4, rawWpm: 157.2 },
      "duration doesn't match the test length",
    ],
    ["no key data", { keySpacing: [] }, "fewer key presses than characters"],
    [
      "timings that don't add up",
      { lastKeyToEnd: 9000 },
      "key timings don't add up to the duration",
    ],
    [
      "evenly spaced keys",
      { keySpacing: spacing.map(() => 115), lastKeyToEnd: 165 },
      "keys are evenly spaced like a script",
    ],
    [
      "evenly held keys",
      { keyDuration: Array.from({ length: 130 }, () => 40) },
      "keys are held evenly like a script",
    ],
  ])("rejects %s", (_name, changes, problem) => {
    expect(problems(changes)).toContain(problem);
  });

  it("accepts phones that report no hold time", () => {
    expect(
      problems({ keyDuration: Array.from({ length: 130 }, () => 0) }),
    ).toEqual([]);
  });

  it("is stricter about fast results", () => {
    const stats = { average: 80, sd: 8 };
    expect(
      validateKeys(result(), {
        keySpacingStats: stats,
        keyDurationStats: stats,
      }).pass,
    ).toBe(false);
  });

  it("uses the private limits on top of the public ones", () => {
    process.env["ANTICHEAT_LIMITS"] = '{"maxWpm":90}';
    expect(problems({})).toEqual(["faster than anyone types"]);
  });

  it("doesn't ignore limits it can't read", () => {
    process.env["ANTICHEAT_LIMITS"] = '{"maxWmp":90}';
    expect(() => validateResult(result(), ctx)).toThrow();
  });
});
