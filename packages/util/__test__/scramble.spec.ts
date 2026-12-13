import { describe, expect, it } from "vitest";

import { SCRAMBLE_START_MS, ScrambleGame } from "../src/scramble";

function type(game: ScrambleGame, word: string): unknown {
  let result: unknown = null;
  for (const char of word) result = game.press(0, char);
  return result;
}

describe("word scramble", () => {
  it("jumbles the letters and buys time for the right word", () => {
    const game = new ScrambleGame(1, new Set());
    expect(game.jumbled).not.toBe(game.answer);
    expect(game.jumbled.split("").sort()).toEqual(game.answer.split("").sort());
    expect(type(game, game.answer)).toBe("solved");
    expect(game.endsAt).toBeGreaterThan(SCRAMBLE_START_MS);
  });

  it("refuses jumbles that are not words, and takes time for a skip", () => {
    const game = new ScrambleGame(2, new Set());
    expect(type(game, game.jumbled)).toBe("wrong");
    const missed = game.answer;
    expect(game.skip(0)).toBe(missed);
    expect(game.endsAt).toBeLessThan(SCRAMBLE_START_MS);
  });

  it("keeps going with longer words", () => {
    const game = new ScrambleGame(3, new Set());
    for (let i = 0; i < 200; i++) type(game, game.answer);
    expect(game.solved).toBe(200);
    expect(game.answer.length).toBeGreaterThanOrEqual(6);
  });
});
