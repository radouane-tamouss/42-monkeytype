import { describe, expect, it } from "vitest";

import { GuessGame, markGuess } from "../src/guess";

const answers = ["apple", "brick", "crane"];
const dictionary = new Set([...answers, "allow", "stomp"]);

function guess(game: GuessGame, word: string): unknown {
  for (const char of word) game.press(char);
  return game.submit();
}

const game = (): GuessGame => new GuessGame(1, { dictionary, answers });

describe("word guess", () => {
  it("marks a repeated letter only as often as the word has it", () => {
    expect(markGuess("apple", "allow")).toEqual([
      "hit",
      "near",
      "out",
      "out",
      "out",
    ]);
    expect(markGuess("abbey", "bobby")).toEqual([
      "near",
      "out",
      "hit",
      "out",
      "hit",
    ]);
  });

  it("goes on to a new word after each one found", () => {
    const run = game();
    const first = run.answer;
    expect(guess(run, first)).toBe("solved");
    expect(run.score).toBe(600);
    run.next();
    expect(run.answer).not.toBe(first);
    expect(guess(run, run.answer)).toBe("solved");
    expect(run.streak).toBe(2);
  });

  it("refuses unknown words and ends after six wrong ones", () => {
    const run = game();
    expect(guess(run, "zzzzz")).toBe("unknown");
    for (let i = 0; i < 5; i++) run.erase();
    for (let i = 0; i < 5; i++) expect(guess(run, "stomp")).toBe("wrong");
    expect(guess(run, "stomp")).toBe("lost");
  });
});
