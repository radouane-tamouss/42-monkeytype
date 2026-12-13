import { describe, expect, it } from "vitest";

import { mineCount, SweeperCell, SweeperGame } from "../src/sweeper";

function type(game: SweeperGame, cell: SweeperCell, flag = false): unknown {
  let result: unknown = null;
  for (const char of cell.word) result = game.press(0, char, flag);
  return result;
}

const first = (game: SweeperGame): SweeperCell => game.cells[0] as SweeperCell;

describe("word sweeper", () => {
  it("starts safe and opens the empty area around", () => {
    const game = new SweeperGame(1);
    type(game, first(game));
    expect(game.over).toBeNull();
    expect(game.cells.filter((it) => it.mine)).toHaveLength(mineCount(1));
    expect(game.cells.filter((it) => it.open).length).toBeGreaterThan(3);
  });

  it("ends on a mine, but not on a flagged one", () => {
    const game = new SweeperGame(2);
    type(game, first(game));
    const mine = game.cells.find((it) => it.mine) as SweeperCell;
    expect(type(game, mine, true)).toBe("flag");
    expect(type(game, mine)).toBe("flag");
    expect(game.over).toBeNull();
    expect(type(game, mine)).toBe("boom");
    expect(game.over).toBe("mine");
  });

  it("brings a harder field each time one is cleared", () => {
    const game = new SweeperGame(3);
    for (let level = 1; level <= 20; level++) {
      type(game, first(game));
      while (game.level === level) {
        type(
          game,
          game.cells.find((it) => !it.open && !it.mine) as SweeperCell,
        );
      }
    }
    expect(game.level).toBe(21);
    expect(game.over).toBeNull();
  });

  it("runs out of time", () => {
    const game = new SweeperGame(4);
    game.advanceTo(game.endsAt);
    expect(game.over).toBe("time");
  });
});
