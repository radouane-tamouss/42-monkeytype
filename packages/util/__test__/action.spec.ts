import { describe, expect, it } from "vitest";

import { ACTION_IDS, ActionGame, Thing } from "../src/action";

/** Runs the game in small steps up to the real time. */
function run(game: ActionGame, from: number, to: number): void {
  for (let t = from; t <= to; t += 50) game.advanceTo(t);
}

function type(game: ActionGame, t: number, word: string): unknown {
  let result: unknown = null;
  for (const char of word.split("")) result = game.press(t, char);
  return result;
}

describe.each(ACTION_IDS)("action: %s", (id) => {
  it("is over once enough things get through", () => {
    const game = new ActionGame(id, 3);
    run(game, 0, 120_000);
    expect(game.over).toBe(true);
    expect(game.lives).toBeLessThanOrEqual(0);
  });

  it("scores and gets harder while every word is typed", () => {
    const game = new ActionGame(id, 5);
    let t = 0;
    while (game.kills < 40) {
      game.advanceTo((t += 50));
      const target = game.things.find((it) => it.kind !== "bomb");
      if (target !== undefined) type(game, t, target.word);
    }
    expect(game.score).toBeGreaterThan(0);
    expect(game.level).toBeGreaterThan(1);
    expect(game.lives).toBe(3);
  });

  it("never shows two words with the same first letter", () => {
    const game = new ActionGame(id, 9);
    for (let t = 0; t < 30_000; t += 50) {
      game.advanceTo(t);
      const firsts = game.things.map((it) => it.word.charAt(0));
      expect(new Set(firsts).size).toBe(firsts.length);
    }
  });
});

describe("action game", () => {
  it("ignores a letter that no word starts with", () => {
    const game = new ActionGame("balloons", 1);
    const first = (game.things[0] as Thing).word.charAt(0);
    const other = first === "q" ? "z" : "q";
    expect(game.press(0, other)).toBe("miss");
    expect(game.typed).toBe("");
  });

  it("takes a life for slicing a bomb", () => {
    const game = new ActionGame("slice", 2);
    let t = 0;
    let bomb: Thing | undefined;
    while (bomb === undefined) {
      game.advanceTo((t += 50));
      for (const thing of game.things) {
        if (thing.kind === "bomb") bomb = thing;
        else type(game, t, thing.word);
      }
    }
    game.clear();
    expect(type(game, t, bomb.word)).toBe("bomb");
    expect(game.lives).toBe(2);
  });
});
