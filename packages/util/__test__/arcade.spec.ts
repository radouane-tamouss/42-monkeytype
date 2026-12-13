import { describe, expect, it } from "vitest";

import { ARCADE_IDS, ArcadeGame } from "../src/arcade";

function type(game: ArcadeGame, text: string): unknown {
  let result: unknown = null;
  for (const char of text.split("")) result = game.press(game.askedAt, char);
  return result;
}

describe.each(ARCADE_IDS)("arcade: %s", (id) => {
  it("accepts its own answers for a long run", () => {
    const game = new ArcadeGame(id, 7);
    for (let level = 1; level <= 80; level++) {
      expect(type(game, game.question.answer)).toBe("right");
    }
    expect(game.level).toBe(81);
    expect(game.lives).toBe(3);
  });

  it("ends after three misses", () => {
    const game = new ArcadeGame(id, 3);
    expect(game.skip(0)).toBe("skipped");
    expect(game.advanceTo(game.askedAt + game.limitMs)).toBe("timeout");
    game.skip(game.askedAt);
    expect(game.over).toBe(true);
  });
});
