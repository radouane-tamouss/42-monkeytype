import { describe, expect, it } from "vitest";
import { getLargestTimeUnit } from "../../src/ts/queries/public";

describe("getLargestTimeUnit", () => {
  it.each([
    [0, "0", "seconds"],
    [15, "15", "seconds"],
    [60, "1", "minute"],
    [7300, "2", "hours"],
    [3 * 86400, "3", "days"],
    [800 * 86400, "2", "years"],
  ])("shows %i seconds as %s %s", (seconds, text, subText) => {
    expect(getLargestTimeUnit(seconds)).toEqual({ text, subText });
  });
});
