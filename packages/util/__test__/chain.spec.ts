import { describe, expect, it } from "vitest";

import { CHAIN_COLUMNS, ChainGame, ChainTile, rowDelay } from "../src/chain";

function type(game: ChainGame, word: string, t = 0): unknown {
  let result: unknown = null;
  for (const char of word) result = game.press(t, char);
  return result;
}

const tile = (id: number, word: string, colour: number): ChainTile => ({
  id,
  word,
  colour,
});

describe("chain pop", () => {
  it("pops the touching blocks of one colour and lets the rest fall", () => {
    const game = new ChainGame(1);
    game.columns = [
      [tile(1, "cat", 0), tile(2, "dog", 1)],
      [tile(3, "sun", 0)],
      [tile(4, "map", 1)],
      [tile(5, "key", 0)],
      [],
      [],
    ];
    type(game, "cat");
    expect(game.columns.map((c) => c.map((it) => it.word))).toEqual([
      ["dog"],
      [],
      ["map"],
      ["key"],
      [],
      [],
    ]);
    expect(game.score).toBe(40);
  });

  it("breaks the combo on a letter that leads nowhere", () => {
    const game = new ChainGame(2);
    game.columns[0] = [tile(1, "cat", 0)];
    game.combo = 3;
    expect(game.press(0, "q")).toBeTypeOf("string");
    expect(game.combo).toBe(0);
  });

  it("is over once a row pushes past the top", () => {
    const game = new ChainGame(3);
    expect(game.columns).toHaveLength(CHAIN_COLUMNS);
    game.advanceTo(rowDelay(0) - 1);
    expect(game.columns[0]).toHaveLength(4);
    game.advanceTo(10 * 60_000);
    expect(game.over).toBe(true);
  });

  it("never puts a word on the board that starts another", () => {
    const game = new ChainGame(4);
    game.advanceTo(30_000);
    const words = game.columns.flat().map((it) => it.word);
    for (const word of words) {
      expect(words.filter((it) => it.startsWith(word))).toHaveLength(1);
    }
  });
});
