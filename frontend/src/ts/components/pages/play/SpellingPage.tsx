import {
  createSpellingGame,
  SPELLING_LIVES,
  SpellingAnswer,
  SpellingDifficulty,
  SpellingGame,
} from "@monkeytype/util/spelling";
import { createSignal, For, JSXElement, onCleanup, Show } from "solid-js";

import { beginGame, startGame, submitGame } from "../../../ape/games";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { speakWord, stopSpeaking } from "../../../play/speak";
import { getSpellingBest, saveSpellingBest } from "../../../play/spelling/best";
import { toLeaderboardSearch } from "../../../states/leaderboard-selection";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { ConfigGroup } from "./ConfigGroup";
import { Stat } from "./Stat";

type View = { score: number; lives: number; over: boolean };

export function SpellingPage(): JSXElement {
  const [difficulty, setDifficulty] =
    createSignal<SpellingDifficulty>("normal");
  const [view, setView] = createSignal<View | null>(null);
  const [last, setLast] = createSignal<SpellingAnswer | null>(null);
  const [typed, setTyped] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal("");
  const [newBest, setNewBest] = createSignal(false);
  /** what happened to the finished game on the server */
  const [saved, setSaved] = createSignal("");
  let answers: string[] = [];
  let ranked = false;
  const [best, setBest] = createSignal(getSpellingBest("normal"));
  let game: SpellingGame | undefined;
  let inputRef: HTMLInputElement | undefined;
  let round = 0;

  const publish = (): void => {
    if (game === undefined) return;
    setView({ score: game.score, lives: game.lives, over: game.over });
  };

  const say = (): void => {
    if (game !== undefined && !game.over) speakWord(game.word);
  };

  /** Back to the start screen. */
  const reset = (): void => {
    round++;
    game = undefined;
    stopSpeaking();
    setFocusMode(false);
    setView(null);
    setLast(null);
    setTyped("");
    setNewBest(false);
    setSaved("");
    setError("");
    answers = [];
    setLoading(false);
    setBest(getSpellingBest(difficulty()));
  };

  const start = async (): Promise<void> => {
    if (typeof speechSynthesis === "undefined") {
      setError("Your browser can't read words aloud, try another one");
      return;
    }
    reset();
    const id = round;
    setLoading(true);
    const issued = await startGame("spelling", difficulty());
    if (id !== round) return;
    ranked = issued !== null;
    if (!ranked) setError("Can't reach the server, this game won't be ranked");
    else void beginGame("spelling");
    game = createSpellingGame(
      issued?.seed ?? Math.floor(Math.random() * 2 ** 31),
      difficulty(),
    );
    setLoading(false);
    publish();
    setFocusMode(true);
    inputRef?.focus();
    say();
  };

  const save = async (): Promise<void> => {
    const id = round;
    if (!ranked) return;
    setSaved("saving...");
    const result = await submitGame("spelling", { answers });
    if (id !== round) return;
    setSaved(
      result === null
        ? "not saved"
        : result.rank === null
          ? "saved"
          : `saved, rank ${result.rank} today`,
    );
  };

  const submit = (): void => {
    if (game === undefined || game.over) return;
    // nothing typed: say the word again
    if (typed().trim() === "") {
      say();
      return;
    }
    answers.push(typed().slice(0, 30));
    setLast(game.answer(typed()));
    setTyped("");
    publish();
    if (game.over) {
      setFocusMode(false);
      setNewBest(saveSpellingBest(difficulty(), game.score));
      setBest(getSpellingBest(difficulty()));
      void save();
      return;
    }
    say();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isRestartKey(event) && view() !== null) {
      event.preventDefault();
      event.stopPropagation();
      void start();
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      submit();
    }
  };

  onCleanup(() => {
    round++;
    stopSpeaking();
    setFocusMode(false);
  });

  return (
    <div class="content-grid grid content-start gap-8">
      <ConfigBar game="spelling">
        <ConfigGroup
          label="Difficulty"
          options={["easy", "normal", "hard"] as const}
          value={difficulty()}
          onSelect={(value) => {
            setDifficulty(value);
            reset();
          }}
        />
        <Button
          variant="text"
          class="px-2 py-3"
          to="/leaderboards"
          search={toLeaderboardSearch({
            type: "spelling",
            level: difficulty(),
            scope: "daily",
            friendsOnly: false,
            previous: false,
          })}
          text="leaderboard"
          fa={{ icon: "fa-crown", fixedWidth: true }}
        />
      </ConfigBar>

      <Show
        when={view()}
        fallback={
          <div class="grid justify-items-center gap-4 text-center">
            <p class="m-0 text-sub">
              listen to the word, type it, press space · three mistakes and the
              game is over
            </p>
            <Show when={best() > 0}>
              <p class="m-0 text-sub">your best {best()}</p>
            </Show>
            <Button
              class="px-8 py-4"
              text={loading() ? "loading..." : "start"}
              fa={{ icon: "fa-volume-up", fixedWidth: true }}
              disabled={loading()}
              onClick={() => void start()}
            />
          </div>
        }
      >
        {(current) => (
          <div class="grid justify-items-center gap-6">
            <div class="flex items-center gap-6 text-2xl tabular-nums">
              <span class="text-main">{current().score}</span>
              <span
                class="flex gap-2 text-base text-main"
                role="img"
                aria-label={`${current().lives} lives`}
              >
                <For each={Array.from({ length: SPELLING_LIVES })}>
                  {(_, i) => (
                    <Fa
                      icon="fa-heart"
                      fixedWidth={true}
                      class={cn(i() >= current().lives && "text-sub-alt")}
                    />
                  )}
                </For>
              </span>
            </div>

            <Show when={!current().over}>
              <Button
                variant="text"
                class="text-4xl"
                fa={{ icon: "fa-volume-up", fixedWidth: true }}
                dataset={{ "aria-label": "hear the word again" }}
                onClick={() => {
                  say();
                  inputRef?.focus();
                }}
              />
            </Show>

            <p class="m-0 min-h-8 text-xl" role="status">
              <Show when={last()}>
                {(answer) => (
                  <Show
                    when={answer().correct}
                    fallback={
                      <span class="text-error">it was “{answer().word}”</span>
                    }
                  >
                    <span class="text-main">{answer().word} ✓</span>
                  </Show>
                )}
              </Show>
            </p>

            <Show when={current().over}>
              <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
                <Stat big label="words" value={current().score} />
                <Stat label="best" value={best()} />
                <Stat label="difficulty" value={difficulty()} />
              </div>
              <Show when={newBest()}>
                <p class="m-0 text-main">
                  <Fa icon="fa-crown" fixedWidth={true} /> new personal best
                </p>
              </Show>
              <p class="m-0 text-sub" role="status">
                {saved()}
              </p>
              <Button
                class="px-8 py-4"
                text="play again"
                fa={{ icon: "fa-redo-alt", fixedWidth: true }}
                onClick={() => void start()}
              />
            </Show>
          </div>
        )}
      </Show>

      {/* stays mounted, so it can take focus as the game starts */}
      <input
        ref={(el) => {
          inputRef = el;
          el.setAttribute("autocapitalize", "off");
          el.setAttribute("autocorrect", "off");
          el.spellcheck = false;
        }}
        class={cn(
          "w-full max-w-md justify-self-center rounded bg-sub-alt p-4 text-center text-3xl text-text",
          (view() === null || view()?.over === true) && "sr-only",
        )}
        autocomplete="off"
        aria-label="Type the word you hear"
        value={typed()}
        onInput={(event) => setTyped(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        onPaste={(event) => event.preventDefault()}
        onDrop={(event) => event.preventDefault()}
      />

      <Show when={error()}>
        <p role="alert" class="m-0 text-center text-error">
          {error()}
        </p>
      </Show>

      <Show when={view() !== null}>
        <span class="justify-self-center text-em-xs text-sub">
          <Kbd hotkey="Enter" /> on an empty box says it again ·{" "}
          <Kbd hotkey={getRestartKey()} /> new game
        </span>
      </Show>
    </div>
  );
}
