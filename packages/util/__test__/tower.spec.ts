import { describe, expect, it } from "vitest";

import { crossingMs, patienceMs, TowerGame } from "../src/tower";

/** Types the word so that its last letter lands at time `t`. */
function drop(game: TowerGame, t: number): unknown {
  let result: unknown = null;
  for (const char of game.word) result = game.press(t, char);
  return result;
}

/** When the swinging block is exactly over the one below. */
function lined(game: TowerGame): number {
  const share = game.top.x / (100 - game.top.width);
  const passes = game.floor % 2 === 0 ? share : 1 - share;
  return game.spawnedAt + passes * crossingMs(game.floor);
}

describe("word tower", () => {
  it("keeps the width on perfect drops and scores the streak", () => {
    const game = new TowerGame(1);
    expect(drop(game, lined(game))).toBe("perfect");
    expect(drop(game, lined(game))).toBe("perfect");
    expect(game.top.width).toBe(40);
    expect(game.score).toBe(50);
  });

  it("cuts off what hangs over, and ends on a clean miss", () => {
    const game = new TowerGame(2);
    expect(drop(game, lined(game) / 2)).toBe("placed");
    expect(game.top.width).toBeLessThan(40);
    expect(drop(game, game.spawnedAt)).toBe("fell");
    expect(game.over).toBe(true);
  });

  it("drops by itself when you take too long", () => {
    const game = new TowerGame(3);
    expect(game.advanceTo(patienceMs(0) - 1)).toBeNull();
    expect(game.advanceTo(patienceMs(0))).not.toBeNull();
  });

  it("has no top: it goes on for as long as you keep landing", () => {
    const game = new TowerGame(4);
    for (let i = 0; i < 500; i++) drop(game, lined(game));
    expect(game.over).toBe(false);
    expect(game.floor).toBe(500);
  });
});
