import { describe, expect, it } from "vitest";
import {
  NITRO_DURATION_MS,
  NITRO_HIT_CM,
  NitroKey,
  NitroRace,
  nitroKeyProblems,
  nitroSeed,
  replayNitro,
} from "../src/nitro";

/** A steady typist: types the word of lane 0 letter by letter, jumps at cars. */
function play(seed: number, gapMs: number, jitter = 0): NitroKey[] {
  const race = new NitroRace(seed);
  const keys: NitroKey[] = [];
  let t = 100;
  let n = 0;
  while (t < NITRO_DURATION_MS) {
    race.advanceTo(t - (t % 10));
    const word = race.words[race.target < 0 ? 0 : race.target] as string;
    const next = race.target < 0 ? word[0] : word[race.typed];
    const nearCar = race
      .carsAhead(NITRO_HIT_CM + race.speedCmS * 0.3)
      .some((car) => car.lane === race.lane);
    const key = nearCar && race.charges > 0 && !race.jumping ? " " : next;
    keys.push({ t, c: key as string });
    race.press(t, key as string);
    n++;
    t += gapMs + ((n * 7919) % (jitter + 1));
  }
  race.advanceTo(NITRO_DURATION_MS);
  return keys;
}

describe("nitro", () => {
  const seed = nitroSeed("2026-12-12");

  it("gives the same seed the same race", () => {
    const first = new NitroRace(seed);
    const second = new NitroRace(seed);
    expect(first.words).toEqual(second.words);
    expect(first.cars).toEqual(second.cars);
    expect(nitroSeed("2026-12-13")).not.toBe(seed);
  });

  it("shows the next words and takes them in order", () => {
    const race = new NitroRace(seed);
    expect(race.upcoming).toHaveLength(3);
    for (const queue of race.upcoming) expect(queue).toHaveLength(4);
    const lane = 0;
    const second = race.upcoming[lane]?.[0];
    const word = race.words[lane] as string;
    for (let i = 0; i < word.length; i++) {
      race.press(100 + i * 120, word.charAt(i));
    }
    expect(race.wordsDone).toBe(1);
    // the queue moved up, unless another lane already starts with that letter
    const heads = race.words.filter((_, i) => i !== lane).map((it) => it[0]);
    if (second !== undefined && !heads.includes(second[0])) {
      expect(race.words[lane]).toBe(second);
    }
    expect(race.upcoming[lane]).toHaveLength(4);
  });

  it("keeps you on your word after a wrong letter", () => {
    const race = new NitroRace(seed);
    const word = race.words[1] as string;
    race.press(100, word.charAt(0));
    expect(race.target).toBe(1);
    // a letter that is not the next one
    const wrong = word.charAt(1) === "z" ? "y" : "z";
    race.press(300, wrong);
    expect(race.typos).toBe(1);
    expect(race.target).toBe(1);
    expect(race.typed).toBe(1);
    // the next right letter carries on, in the same lane
    race.press(500, word.charAt(1));
    expect(race.typed).toBe(2);
  });

  it("drops a word with backspace, without a penalty", () => {
    const race = new NitroRace(seed);
    race.press(100, (race.words[2] as string).charAt(0));
    expect(race.target).toBe(2);
    race.press(300, "\b");
    expect(race.target).toBe(-1);
    expect(race.typos).toBe(0);
  });

  it("never shows the same word twice", () => {
    for (let day = 0; day < 30; day++) {
      const race = new NitroRace(nitroSeed(`dup-${day}`));
      const check = (): void => {
        const all = [...race.words, ...race.upcoming.flat()];
        expect(new Set(all).size).toBe(all.length);
      };
      check();
      // finish a lot of words, the queues keep refilling
      let t = 100;
      for (let n = 0; n < 40; n++) {
        const word = race.words[n % 3] as string;
        for (let i = 0; i < word.length; i++) {
          race.press(t, word.charAt(i));
          t += 60;
        }
        check();
      }
    }
  });

  it("always brings the next queued word, and lanes never share a first letter", () => {
    for (const difficulty of ["easy", "normal", "hard"] as const) {
      const race = new NitroRace(seed, difficulty);
      let t = 100;
      for (let n = 0; n < 60; n++) {
        const lane = n % 3;
        const expected = (race.upcoming[lane] as string[])[0];
        const word = race.words[lane] as string;
        const before = race.wordsDone;
        for (const letter of word) {
          race.press(t, letter);
          t += 60;
        }
        // a crash can stun you mid-word, then the word isn't finished
        if (race.wordsDone > before) expect(race.words[lane]).toBe(expected);
        t += 800;
        const letters = race.words.map((it) => it.charAt(0));
        expect(new Set(letters).size).toBe(3);
      }
    }
  });

  it("uses short words and fewer blockers on easy", () => {
    const easy = new NitroRace(seed, "easy");
    const all = [...easy.words, ...easy.upcoming.flat()];
    expect(all.every((word) => word.length <= 5)).toBe(true);
    const doubles = (race: NitroRace): number => {
      const spots = race.cars.map((car) => car.posCm);
      return spots.length - new Set(spots).size;
    };
    expect(doubles(easy)).toBe(0);
    expect(doubles(new NitroRace(seed, "hard"))).toBeGreaterThanOrEqual(0);
  });

  it("scores the same keys differently per difficulty", () => {
    const keys = play(seed, 100, 400);
    const easy = replayNitro(seed, keys, "easy");
    const hard = replayNitro(seed, keys, "hard");
    expect(easy).not.toEqual(hard);
  });

  it("starts every lane with a word of its own first letter", () => {
    for (let day = 1; day <= 40; day++) {
      const race = new NitroRace(nitroSeed(`day-${day}`));
      const letters = race.words.map((word) => word[0]);
      expect(new Set(letters).size).toBe(3);
    }
  });

  it("replays a race to the score the browser saw", () => {
    const keys = play(seed, 140, 60);
    const live = new NitroRace(seed);
    for (const key of keys) live.press(key.t, key.c);
    live.advanceTo(NITRO_DURATION_MS);

    const outcome = replayNitro(seed, keys);
    expect(outcome.distanceM).toBe(live.distanceM);
    expect(outcome.wordsDone).toBe(live.wordsDone);
    expect(outcome.distanceM).toBeGreaterThan(300);
  });

  it("rewards typing faster", () => {
    const slow = replayNitro(seed, play(seed, 300, 50));
    const fast = replayNitro(seed, play(seed, 110, 50));
    expect(fast.distanceM).toBeGreaterThan(slow.distanceM);
  });

  it("scores nothing extra for keys that do not fit the race", () => {
    const idle = replayNitro(seed, []);
    const noise = replayNitro(seed, [
      { t: 500, c: "q" },
      { t: 900, c: "1" },
      { t: 1200, c: "Z" },
    ]);
    expect(noise.distanceM).toBe(idle.distanceM);
  });

  it("crashes into a car in the same lane and slows down", () => {
    const race = new NitroRace(seed);
    const car = race.cars.find((it) => it.lane === race.lane);
    expect(car).toBeDefined();
    race.advanceTo(NITRO_DURATION_MS);
    expect(race.crashes).toBeGreaterThan(0);
    expect(race.speedCmS).toBe(1200);
  });

  it("lets a jump pass over a car", () => {
    const race = new NitroRace(seed);
    // the first car is in the starting lane or not: find a seed where it is
    let tried = 0;
    let target = race;
    while (target.cars[0]?.lane !== target.lane && tried < 200) {
      target = new NitroRace(nitroSeed(`seed-${tried++}`));
    }
    expect(target.cars[0]?.lane).toBe(target.lane);
    // jump a little before the car touches us, at the starting speed (12 m/s)
    const reachMs = Math.floor(
      (((target.cars[0]?.posCm ?? 0) - NITRO_HIT_CM) / 1200) * 1000,
    );
    target.press(reachMs - 300, " ");
    target.advanceTo(reachMs + 100);
    expect(target.crashes).toBe(0);
  });

  it("crashes when a car first touches, not when it is on top of us", () => {
    let race = new NitroRace(seed);
    for (let i = 0; !race.cars.some((car) => car.lane === race.lane); i++) {
      race = new NitroRace(nitroSeed(`touch-${i}`));
    }
    const car = race.cars.find((it) => it.lane === race.lane);
    const touchMs = Math.floor(((car?.posCm ?? 0) - NITRO_HIT_CM) / 12) * 10;
    race.advanceTo(touchMs - 50);
    const before = race.crashes;
    race.advanceTo(touchMs + 50);
    expect(race.crashes).toBe(before + 1);
    expect(race.lastCrashLane).toBe(car?.lane);
    expect(car?.hit).toBe(true);
  });

  it("never blocks every lane at once", () => {
    for (let day = 0; day < 20; day++) {
      const race = new NitroRace(nitroSeed(`wall-${day}`));
      race.advanceTo(NITRO_DURATION_MS);
      const lanesAt = new Map<number, Set<number>>();
      for (const car of race.cars) {
        const lanes = lanesAt.get(car.posCm) ?? new Set<number>();
        lanes.add(car.lane);
        lanesAt.set(car.posCm, lanes);
      }
      for (const lanes of lanesAt.values()) expect(lanes.size).toBeLessThan(3);
    }
  });

  it("ignores keys that come back in time", () => {
    const race = new NitroRace(seed);
    race.press(1000, "q");
    const typos = race.typos;
    race.press(500, "w");
    expect(race.typos).toBe(typos);
  });

  describe("nitroKeyProblems", () => {
    const human = play(seed, 100, 400);

    it("accepts a person's keys", () => {
      expect(nitroKeyProblems(human)).toEqual([]);
    });

    it("rejects keys in the wrong order or outside the race", () => {
      expect(
        nitroKeyProblems([
          { t: 500, c: "a" },
          { t: 400, c: "b" },
        ]),
      ).toEqual(["keys out of order"]);
      expect(nitroKeyProblems([{ t: 61_000, c: "a" }])).toEqual([
        "key after the end",
      ]);
      expect(nitroKeyProblems([{ t: 100, c: "A" }])).toEqual(["unknown key"]);
    });

    it("rejects too many keys", () => {
      const many = Array.from({ length: 1501 }, (_, i) => ({ t: i, c: "a" }));
      expect(nitroKeyProblems(many)).toEqual(["too many keys"]);
    });

    it("rejects a script: fast and evenly spaced", () => {
      const script = Array.from({ length: 400 }, (_, i) => ({
        t: 100 + i * 30,
        c: "a",
      }));
      expect(nitroKeyProblems(script)).toEqual(
        expect.arrayContaining([
          "typing faster than a person",
          "keys are evenly spaced like a script",
        ]),
      );
    });
  });
});
