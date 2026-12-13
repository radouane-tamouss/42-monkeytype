import { describe, expect, it } from "vitest";

import { BOMB_ALPHABET, BombGame, fuseMs } from "../src/bomb";

const common = ["there", "other", "they", "that", "with", "then"];

/** Words made for whatever is asked, so any fragment can be answered. */
const anything = new Set<string>();
anything.has = () => true;

function game(dictionary: ReadonlySet<string> = anything): BombGame {
  return new BombGame(1, { dictionary, common });
}

function answer(bomb: BombGame, word: string, t = 0): unknown {
  for (const char of word) bomb.press(t, char);
  return bomb.submit(t);
}

describe("word bomb", () => {
  it("takes a word holding the letters, once", () => {
    const bomb = game();
    const word = `${bomb.fragment}x`;
    expect(answer(bomb, "q")).toBe("letters");
    expect(answer(bomb, word)).toBe("defused");
    expect(bomb.score).toBeGreaterThan(0);
    bomb.fragment = word.slice(0, 2);
    expect(answer(bomb, word)).toBe("used");
  });

  it("refuses words it doesn't know", () => {
    const bomb = game(new Set());
    expect(answer(bomb, bomb.fragment)).toBe("unknown");
    expect(bomb.round).toBe(0);
  });

  it("takes a life when the fuse burns down, until none are left", () => {
    const bomb = game();
    expect(bomb.advanceTo(fuseMs(0))).toBe("boom");
    expect(bomb.over).toBe(false);
    expect(bomb.advanceTo(fuseMs(0) * 2)).toBe("boom");
    expect(bomb.over).toBe(true);
  });

  it("gives a life for using the whole alphabet", () => {
    const bomb = game();
    expect(answer(bomb, bomb.fragment + BOMB_ALPHABET)).toBe("life");
    expect(bomb.lives).toBe(3);
  });
});
