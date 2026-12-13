import { describe, expect, it } from "vitest";

import {
  createSprintGame,
  replaySprint,
  sprintKeyProblems,
  SprintGame,
} from "../src/sprint";
import { sprintSnippets } from "../src/sprint-snippets";

describe("c sprint", () => {
  it("only moves on when the key is right, and skips indentation", () => {
    const game = new SprintGame(["a\n\t\tb", "cd"], () => 0);
    expect(game.type("x")).toBe(false);
    expect(game.pos).toBe(0);
    game.type("a");
    game.type("\n");
    expect(game.text[game.pos]).toBe("b");
    game.type("b");
    expect(game.text).toBe("cd");
    expect(game.pos).toBe(0);
    expect(game.accuracy).toBe(75);
    expect(game.wpm(60)).toBe(1);
  });

  it("has snippets that can be typed to the end", () => {
    for (const snippet of sprintSnippets) {
      const game = new SprintGame([snippet, "x"], () => 0);
      const keys = snippet.replace(/\n\t+/g, "\n");
      for (const key of keys) expect(game.type(key)).toBe(true);
      expect(game.text).toBe("x");
    }
  });

  it("replays the keys of a seed and spots a script", () => {
    const text = createSprintGame(3).text.replace(/\n\t+/g, "\n");
    const keys = Array.from(text, (c, i) => ({ t: i * 200, c }));
    expect(replaySprint(3, keys).accuracy).toBe(100);
    expect(sprintKeyProblems(keys)).toContain(
      "keys are evenly spaced like a script",
    );
  });
});
