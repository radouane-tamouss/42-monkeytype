import {
  LAST_LETTER_MAX_MS,
  LastLetterGame,
  LastLetterRefusal,
} from "@monkeytype/util/last-letter";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { loadDictionary } from "../../../play/dictionary";
import {
  getLastLetterBest,
  saveLastLetterBest,
} from "../../../play/last-letter-best";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type View = {
  letter: string;
  minLength: number;
  typed: string;
  score: number;
  words: string[];
  left: number;
};

const refusals: Record<LastLetterRefusal, string> = {
  start: "wrong first letter",
  short: "too short",
  used: "already used",
  unknown: "not a word I know",
};

export function LastLetterPage(): JSXElement {
  const audio = new NitroAudio();
  const [dictionary, setDictionary] = createSignal<Set<string>>();
  const [failed, setFailed] = createSignal(false);
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [note, setNote] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getLastLetterBest());
  const [newBest, setNewBest] = createSignal(false);
  let game: LastLetterGame | undefined;
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number => performance.now() - startedAt;

  const publish = (): void => {
    if (game === undefined) return;
    setView({
      letter: game.letter,
      minLength: game.minLength,
      typed: game.typed,
      score: game.score,
      words: [...game.words],
      left: Math.max(0, game.endsAt - elapsed()),
    });
  };

  const finish = (): void => {
    if (game === undefined) return;
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    sound("crash");
    setNewBest(saveLastLetterBest(game.score));
    setBest(getLastLetterBest());
  };

  const loop = (): void => {
    if (phase() !== "playing" || game === undefined) return;
    game.advanceTo(elapsed());
    publish();
    if (game.over) {
      finish();
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const start = (): void => {
    const words = dictionary();
    if (words === undefined) return;
    cancelAnimationFrame(frame);
    startedAt = performance.now();
    game = new LastLetterGame(Math.floor(Math.random() * 2 ** 31), words);
    if (soundOn()) audio.enable();
    setNote("");
    setNewBest(false);
    setPhase("playing");
    setFocusMode(true);
    sound("go");
    publish();
    frame = requestAnimationFrame(loop);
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
      const result = game.submit(elapsed());
      if (result === "taken") {
        sound("word");
        setNote("");
      } else if (result !== null && result !== "over") {
        sound("typo");
        setNote(refusals[result]);
      }
    } else if (event.key === "Backspace") {
      event.preventDefault();
      game.erase();
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      game.press(elapsed(), event.key.toLowerCase());
    }
    publish();
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    loadDictionary().then(
      (words) => setDictionary(words.all),
      () => setFailed(true),
    );
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    cancelAnimationFrame(frame);
    setFocusMode(false);
    audio.close();
  });

  const share = (): number => (view()?.left ?? 0) / LAST_LETTER_MAX_MS;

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

      <div class="mx-auto flex w-full max-w-3xl items-baseline justify-between tabular-nums">
        <span class="text-3xl text-main">{view()?.score ?? 0}</span>
        <span class="text-xl text-sub">
          {view()?.words.length ?? 0} words · {view()?.minLength ?? 3}+ letters
          · {Math.ceil((view()?.left ?? 0) / 1000)}s
        </span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="relative mx-auto grid h-[36svh] min-h-64 w-full max-w-3xl content-center justify-items-center gap-6 overflow-hidden rounded-double bg-sub-alt p-6"
        role="application"
        aria-label="Last Letter"
      >
        <Show when={phase() === "playing"}>
          <div class="flex flex-wrap justify-center gap-2 text-sub">
            <For each={view()?.words.slice(-4) ?? []}>
              {(word) => (
                <span>
                  {word.slice(0, -1)}
                  <span class="text-main">{word.slice(-1)}</span>
                </span>
              )}
            </For>
          </div>
          <div class="text-5xl tracking-wider">
            <Show
              when={view()?.typed}
              fallback={
                <span class="text-main opacity-50">{view()?.letter}</span>
              }
            >
              <span class="text-text">{view()?.typed}</span>
            </Show>
            <span class="animate-pulse text-main">_</span>
          </div>
          <div class="min-h-6 text-sub">{note()}</div>
        </Show>

        <Show when={phase() === "ready"}>
          <p class="m-0 text-center text-xl text-text">
            start each word with the last letter of the one before
          </p>
          <Show
            when={dictionary()}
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
        </Show>
        <Show when={phase() === "over"}>
          <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
            <Stat big label="score" value={view()?.score ?? 0} />
            <Stat label="words" value={view()?.words.length ?? 0} />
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
        </Show>
      </div>

      <div class="mx-auto h-1.5 w-full max-w-3xl rounded-full bg-sub-alt">
        <div
          class={cn(
            "h-full rounded-full",
            share() < 0.2 ? "bg-error" : "bg-main",
          )}
          style={{ width: `${share() * 100}%` }}
        ></div>
      </div>

      <Show when={phase() !== "playing"}>
        <section class="mx-auto grid w-full max-w-3xl gap-3 text-sub">
          <h2 class="m-0 text-xl text-text">how to play</h2>
          <ol class="m-0 grid list-decimal gap-2 pl-6">
            <li>
              Type a word starting with the letter shown, then press{" "}
              <Kbd hotkey="Enter" /> or <Kbd hotkey="Space" />.
            </li>
            <li>
              The next word starts with its last letter:{" "}
              <span class="text-main">river → rain → nest</span>.
            </li>
            <li>Each word works once, and they need to get longer.</li>
            <li>
              Every word buys time, longer ones more. Long words score much
              more.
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
