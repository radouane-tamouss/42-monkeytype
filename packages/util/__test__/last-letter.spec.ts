import { describe, expect, it } from "vitest";

import { LAST_LETTER_START_MS, LastLetterGame } from "../src/last-letter";

const anything = new Set<string>();
anything.has = () => true;

function answer(game: LastLetterGame, word: string, t = 0): unknown {
  for (const char of word) game.press(t, char);
  return game.submit(t);
}

describe("last letter", () => {
  it("chains on the last letter and buys time", () => {
    const game = new LastLetterGame(1, anything);
    const word = `${game.letter}ay`;
    expect(answer(game, word)).toBe("taken");
    expect(game.letter).toBe("y");
    expect(game.score).toBe(9);
    expect(game.endsAt).toBeGreaterThan(LAST_LETTER_START_MS);
  });

  it("refuses wrong starts, short, repeated and unknown words", () => {
    const game = new LastLetterGame(2, anything);
    const word = `${game.letter}ay${game.letter}`;
    expect(answer(game, "qay")).toBe("start");
    expect(answer(game, `${game.letter}a`)).toBe("short");
    expect(answer(game, word)).toBe("taken");
    expect(answer(game, word)).toBe("used");

    const none = new LastLetterGame(3, new Set());
    expect(answer(none, `${none.letter}ay`)).toBe("unknown");
  });

  it("ends when the clock does", () => {
    const game = new LastLetterGame(4, anything);
    expect(answer(game, game.letter, LAST_LETTER_START_MS)).toBe("over");
  });
});
