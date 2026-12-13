import { describe, expect, it } from "vitest";

import { DUNGEON_HEALTH, DungeonGame, DungeonMove } from "../src/dungeon";

function make(game: DungeonGame, move: DungeonMove, t = 0): unknown {
  let result: unknown = null;
  for (const char of game.offers[move]) result = game.press(t, char);
  return result;
}

describe("word dungeon", () => {
  it("offers words with their own first letters", () => {
    const game = new DungeonGame(1);
    for (let i = 0; i < 50; i++) {
      make(game, "strike");
      const first = Object.values(game.offers).map((word) => word.charAt(0));
      expect(new Set(first).size).toBe(3);
    }
  });

  it("goes down a floor when the monster falls", () => {
    const game = new DungeonGame(2);
    expect(make(game, "smash")).toBe("smash");
    expect(make(game, "smash")).toBe("kill");
    expect(game.floor).toBe(2);
    expect(game.score).toBe(100);
  });

  it("lets the monster hit until you are dead", () => {
    const game = new DungeonGame(3);
    expect(game.advanceTo(game.monster.hitsAt)).toBe("hit");
    expect(game.health).toBeLessThan(DUNGEON_HEALTH);
    make(game, "heal", game.monster.hitsAt - 1);
    expect(game.health).toBe(DUNGEON_HEALTH);
    game.advanceTo(10 * 60_000);
    expect(game.over).toBe(true);
  });
});
