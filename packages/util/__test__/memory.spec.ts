import { describe, expect, it } from "vitest";

import { MemoryGame } from "../src/memory";

function type(game: MemoryGame, word: string): unknown {
  for (const char of word) game.press(char);
  return game.submit();
}

describe("word memory", () => {
  it("adds a word with each level typed back", () => {
    const game = new MemoryGame(1);
    const [a, b, c] = game.words as [string, string, string];
    expect(type(game, a)).toBe("right");
    expect(type(game, b)).toBe("right");
    expect(type(game, c)).toBe("cleared");
    expect(game.words).toHaveLength(4);
    expect(game.score).toBe((a + b + c).length);
  });

  it("takes a life for a wrong word, until none are left", () => {
    const game = new MemoryGame(2);
    for (let i = 0; i < 3; i++) expect(type(game, "zzz")).toBe("wrong");
    expect(game.over).toBe(true);
    expect(game.level).toBe(1);
  });
});
