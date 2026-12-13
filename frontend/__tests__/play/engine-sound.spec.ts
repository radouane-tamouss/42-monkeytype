import { describe, expect, it } from "vitest";

import { engineMix } from "../../src/ts/play/nitro/engine-sound";

describe("engine sound", () => {
  it("goes from the low recording to the high one with the revs", () => {
    expect(engineMix(0).map((it) => it.volume > 0.5)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(engineMix(1)[5]?.volume).toBe(1);
    expect(engineMix(0.5).filter((it) => it.volume > 0)).toHaveLength(2);
  });
});
