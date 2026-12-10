import { describe, expect, it } from "vitest";

import { RaceEngine } from "../../src/ts/play/race/engine";

describe("RaceEngine", () => {
  it("blocks input until the countdown ends", () => {
    const race = new RaceEngine(["hello", "world"], "normal");
    race.start(100);
    race.input("hello world", 3099);
    expect(race.snapshot(3099)).toMatchObject({
      phase: "countdown",
      current: "",
    });
    race.tick(3100);
    expect(race.snapshot(3100).phase).toBe("racing");
  });

  it("moves past a word only when it is correct", () => {
    const race = new RaceEngine(["hello", "world"], "normal");
    race.start(0);
    race.input("hellp ", 3500);
    expect(race.snapshot(3500)).toMatchObject({ index: 0, current: "hellp" });
    race.input("hello ", 3600);
    expect(race.snapshot(3600)).toMatchObject({ index: 1, current: "" });
  });

  it("requires correction and counts mistakes in accuracy", () => {
    const race = new RaceEngine(["hello"], "normal");
    race.start(0);
    race.input("hxllo", 3500);
    expect(race.snapshot(3500).cars[0]?.progress).toBe(0.2);
    expect(race.snapshot(3500).phase).toBe("racing");
    race.input("hello", 3600);
    expect(race.snapshot(3600)).toMatchObject({
      phase: "finished",
      completed: true,
    });
    expect(race.snapshot(3600).accuracy).toBeLessThan(100);
  });

  it("times and places the finish, excluding countdown", () => {
    const race = new RaceEngine(["hello"], "easy");
    race.start(0);
    race.input("hello", 5000);
    race.tick(100_000);
    // bots need 2400 / 1875 / 1579 ms
    expect(race.snapshot(100_000)).toMatchObject({
      place: 3,
      elapsedMs: 2000,
      wpm: 30,
    });
  });

  it("moves bots by elapsed time, not tick count", () => {
    const first = new RaceEngine(["hello", "world"], "normal");
    const second = new RaceEngine(["hello", "world"], "normal");
    first.start(0);
    second.start(0);
    for (let now = 3000; now <= 4000; now += 50) first.tick(now);
    second.tick(4000);
    expect(first.snapshot(4000).cars).toEqual(second.snapshot(4000).cars);
  });

  it("ends stalled races unfinished and ignores later input", () => {
    const race = new RaceEngine(["hello"], "expert");
    race.start(0);
    race.tick(183_000);
    race.input("hello", 184_000);
    expect(race.snapshot(184_000)).toMatchObject({
      phase: "finished",
      completed: false,
      current: "",
    });
  });
});
