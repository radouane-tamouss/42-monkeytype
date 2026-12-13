import { describe, expect, it } from "vitest";

import { hungerLimit, SnakeGame } from "../src/snake";

function type(game: SnakeGame, word: string, t = 0): unknown {
  let result: unknown = null;
  for (const char of word) result = game.press(t, char);
  return result;
}

/** Types the word on the cell to the right of the head. */
function right(game: SnakeGame, t = 0): unknown {
  const { x, y } = game.head;
  const choice = game.choices.find(
    (it) => it.cell.x === x + 1 && it.cell.y === y,
  );
  return type(game, choice?.word ?? "", t);
}

describe("word snake", () => {
  it("offers words with their own first letters, never backwards", () => {
    const game = new SnakeGame(1);
    expect(game.choices).toHaveLength(3);
    expect(new Set(game.choices.map((it) => it.word.charAt(0))).size).toBe(3);
  });

  it("moves, eats and grows", () => {
    const game = new SnakeGame(1);
    for (let i = 0; i < 3; i++) expect(right(game)).toBe("move");
    expect(right(game)).toBe("eat");
    expect(game.score).toBe(10);
    right(game);
    expect(game.body).toHaveLength(4);
  });

  it("starves, sooner after typos", () => {
    const game = new SnakeGame(2);
    expect(game.press(0, "q")).toBeTypeOf("string");
    expect(game.starvesAt).toBeLessThan(hungerLimit(0));
    game.advanceTo(hungerLimit(0));
    expect(game.dead).toBe("hunger");
  });

  it("dies with nowhere to go", () => {
    const game = new SnakeGame(3);
    game.rocks = [
      { x: 6, y: 4 },
      { x: 5, y: 3 },
      { x: 5, y: 5 },
    ];
    right(game);
    expect(game.dead).toBe("trapped");
  });
});
