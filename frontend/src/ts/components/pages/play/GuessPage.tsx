import {
  GUESS_LENGTH,
  GUESS_TRIES,
  GuessGame,
  GuessMark,
  GuessResult,
  GuessRow,
} from "@monkeytype/util/guess";
import { spellingWords } from "@monkeytype/util/spelling-words";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { loadDictionary } from "../../../play/dictionary";
import { getGuessBest, saveGuessBest } from "../../../play/guess-best";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type Words = { dictionary: Set<string>; answers: string[] };

type View = {
  rows: GuessRow[];
  typed: string;
  score: number;
  streak: number;
  answer: string;
  solved: boolean;
  letters: Map<string, GuessMark>;
};

const keyboard = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

const colors: Record<GuessMark, string> = {
  hit: "bg-main text-bg",
  near: "bg-text text-bg",
  out: "bg-sub-alt text-sub",
};

const notes: Partial<Record<GuessResult, string>> = {
  short: "not enough letters",
  unknown: "not a word I know",
};

async function loadWords(): Promise<Words> {
  const fits = (word: string): boolean => /^[a-z]{5}$/.test(word);
  const { all, common } = await loadDictionary();
  const answers = [...new Set([...spellingWords, ...common])].filter(fits);
  return {
    answers,
    dictionary: new Set([...answers, ...[...all].filter(fits)]),
  };
}

export function GuessPage(): JSXElement {
  const audio = new NitroAudio();
  const [words, setWords] = createSignal<Words>();
  const [failed, setFailed] = createSignal(false);
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [note, setNote] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getGuessBest());
  const [newBest, setNewBest] = createSignal(false);
  let game: GuessGame | undefined;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const publish = (): void => {
    if (game === undefined) return;
    setView({
      rows: [...game.rows],
      typed: game.typed,
      score: game.score,
      streak: game.streak,
      answer: game.answer,
      solved: game.solved,
      letters: game.letters(),
    });
  };

  const start = (): void => {
    const lists = words();
    if (lists === undefined) return;
    game = new GuessGame(Math.floor(Math.random() * 2 ** 31), lists);
    if (soundOn()) audio.enable();
    setNote("");
    setNewBest(false);
    setPhase("playing");
    setFocusMode(true);
    sound("go");
    publish();
  };

  const submit = (): void => {
    if (game === undefined) return;
    if (game.solved) {
      game.next();
      setNote("");
      publish();
      return;
    }
    const result = game.submit();
    if (result === null) return;
    setNote(notes[result] ?? "");
    if (result === "solved") {
      sound("finish");
      // kept as soon as it is earned, in case the page is left mid-run
      if (saveGuessBest(game.score)) setNewBest(true);
      setBest(getGuessBest());
    } else if (result === "lost") {
      sound("crash");
      setPhase("over");
      setFocusMode(false);
    } else {
      sound(result === "wrong" ? "word" : "typo");
    }
    publish();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isRestartKey(event) && phase() !== "ready") {
      event.preventDefault();
      event.stopPropagation();
      start();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (phase() === "ready" && (event.key === " " || event.key === "Enter")) {
      event.preventDefault();
      start();
      return;
    }
    if (phase() !== "playing" || game === undefined) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      submit();
    } else if (event.key === "Backspace") {
      event.preventDefault();
      game.erase();
      publish();
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      game.press(event.key.toLowerCase());
      setNote("");
      publish();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    loadWords().then(setWords, () => setFailed(true));
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    setFocusMode(false);
    audio.close();
  });

  /** Six rows: those handed in, the one being typed, and empty ones. */
  const board = (): { letter: string; mark?: GuessMark }[][] => {
    const rows = view()?.rows ?? [];
    const typed = view()?.typed ?? "";
    const grid: { letter: string; mark?: GuessMark }[][] = [];
    for (let at = 0; at < GUESS_TRIES; at++) {
      const row = rows[at];
      const word = row?.word ?? (at === rows.length ? typed : "");
      const cells: { letter: string; mark?: GuessMark }[] = [];
      for (let i = 0; i < GUESS_LENGTH; i++) {
        cells.push({ letter: word.charAt(i), mark: row?.marks[i] });
      }
      grid.push(cells);
    }
    return grid;
  };

  return (
    <div class="content-grid grid content-start gap-4">
      <ConfigBar>
        <div class="flex rounded bg-sub-alt px-2">
          <Button
            variant="text"
            class="px-2 py-3"
            text="sound"
            fa={{
              icon: soundOn() ? "fa-volume-up" : "fa-volume-mute",
              fixedWidth: true,
            }}
            active={soundOn()}
            onClick={() => setSoundOn(!soundOn())}
          />
        </div>
      </ConfigBar>

      <div class="mx-auto flex w-full max-w-md items-baseline justify-between tabular-nums">
        <span class="text-3xl text-main">{view()?.score ?? 0}</span>
        <span class="text-xl text-sub">streak {view()?.streak ?? 0}</span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="mx-auto grid gap-1.5"
        role="application"
        aria-label="Word Guess"
      >
        <For each={board()}>
          {(row) => (
            <div class="flex gap-1.5">
              <For each={row}>
                {(cell) => (
                  <div
                    class={cn(
                      "flex size-[min(3.5rem,6.5svh)] items-center justify-center rounded text-2xl uppercase",
                      cell.mark === undefined
                        ? "border-2 border-sub-alt text-text"
                        : colors[cell.mark],
                    )}
                  >
                    {cell.letter}
                  </div>
                )}
              </For>
            </div>
          )}
        </For>
      </div>

      <div class="min-h-6 text-center text-sub">
        <Show when={view()?.solved} fallback={note()}>
          <span class="text-main">got it!</span> press <Kbd hotkey="Enter" />{" "}
          for the next word
        </Show>
      </div>

      <Show when={phase() === "playing"}>
        <div class="grid justify-items-center gap-1">
          <For each={keyboard}>
            {(line) => (
              <div class="flex gap-1">
                <For each={line.split("")}>
                  {(letter) => {
                    const mark = (): GuessMark | undefined =>
                      view()?.letters.get(letter);
                    return (
                      <span
                        class={cn(
                          "w-8 rounded py-1 text-center",
                          mark() === undefined
                            ? "bg-sub-alt text-text"
                            : colors[mark() as GuessMark],
                          mark() === "out" && "opacity-40",
                        )}
                      >
                        {letter}
                      </span>
                    );
                  }}
                </For>
              </div>
            )}
          </For>
        </div>
      </Show>

      <Show when={phase() === "ready"}>
        <div class="grid justify-items-center gap-3">
          <Show
            when={words()}
            fallback={
              <p class="m-0 text-sub">
                {failed() ? "couldn't load the words" : "loading words…"}
              </p>
            }
          >
            <Button
              class="px-8 py-4"
              text="start"
              fa={{ icon: "fa-play", fixedWidth: true }}
              onClick={start}
            />
          </Show>
        </div>
      </Show>
      <Show when={phase() === "over"}>
        <div class="grid justify-items-center gap-4">
          <p class="m-0 text-xl text-text">
            the word was{" "}
            <span class="text-main uppercase">{view()?.answer}</span>
          </p>
          <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
            <Stat big label="score" value={view()?.score ?? 0} />
            <Stat label="words" value={view()?.streak ?? 0} />
            <Stat label="best" value={best()} />
          </div>
          <Show when={newBest()}>
            <p class="m-0 text-main">
              <Fa icon="fa-crown" fixedWidth={true} /> new personal best
            </p>
          </Show>
          <Button
            class="px-8 py-4"
            text="one more"
            fa={{ icon: "fa-redo-alt", fixedWidth: true }}
            onClick={start}
          />
        </div>
      </Show>

      <Show when={phase() !== "playing"}>
        <section class="mx-auto grid w-full max-w-md gap-3 text-sub">
          <h2 class="m-0 text-xl text-text">how to play</h2>
          <ol class="m-0 grid list-decimal gap-2 pl-6">
            <li>
              Find the hidden 5-letter word. Type a word and press{" "}
              <Kbd hotkey="Enter" />.
            </li>
            <li>
              <span class="rounded bg-main px-1 text-bg">this colour</span>: the
              letter is in the right place.
            </li>
            <li>
              <span class="rounded bg-text px-1 text-bg">this colour</span>: the
              letter is in the word, somewhere else.
            </li>
            <li>
              A dim letter isn&apos;t in the word, or not that many times.
            </li>
            <li>
              You have six tries. Each word found brings another, until you miss
              one.
            </li>
          </ol>
        </section>
      </Show>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey={getRestartKey()} /> new game
      </span>
    </div>
  );
}
