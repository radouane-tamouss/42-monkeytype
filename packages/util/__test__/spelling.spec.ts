import { describe, expect, it } from "vitest";

import {
  SPELLING_LIVES,
  SpellingGame,
  spellingPool,
  createSpellingGame,
  replaySpelling,
} from "../src/spelling";

describe("spelling", () => {
  it("picks words by length and leaves out sound-alikes", () => {
    const words = ["cat", "their", "tree", "apple", "I'm", "network", "to"];
    expect(spellingPool(words, "easy")).toEqual(["cat", "tree"]);
    expect(spellingPool(words, "normal")).toEqual(["apple"]);
    expect(spellingPool(words, "hard")).toEqual(["network"]);
  });

  it("scores right spellings and takes a life for wrong ones", () => {
    const game = new SpellingGame(["apple", "grape"]);
    const first = game.word;
    expect(game.answer(` ${first.toUpperCase()} `).correct).toBe(true);
    expect(game.score).toBe(1);
    expect(game.word).not.toBe(first);
    for (let i = 0; i < SPELLING_LIVES; i++) game.answer("nope");
    expect(game.over).toBe(true);
    game.answer(game.word);
    expect(game.score).toBe(1);
  });

  it("replays a finished game from its seed", () => {
    const game = createSpellingGame(7, "normal");
    const answers = [game.word];
    game.answer(game.word);
    for (let i = 0; i < SPELLING_LIVES; i++) {
      answers.push("x");
      game.answer("x");
    }
    expect(replaySpelling(7, "normal", answers)).toEqual({
      score: 1,
      accuracy: 25,
    });
    expect(replaySpelling(7, "normal", answers.slice(0, 2))).toBeNull();
    expect(replaySpelling(7, "normal", [...answers, "x"])).toBeNull();
  });
});
