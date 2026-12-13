import { SCRAMBLE_MAX_MS, ScrambleGame } from "@monkeytype/util/scramble";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { loadDictionary } from "../../../play/dictionary";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { getScrambleBest, saveScrambleBest } from "../../../play/scramble-best";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type View = {
  jumbled: string;
  typed: string;
  score: number;
  solved: number;
  streak: number;
  left: number;
};

export function ScramblePage(): JSXElement {
  const audio = new NitroAudio();
  const [dictionary, setDictionary] = createSignal<Set<string>>();
  const [failed, setFailed] = createSignal(false);
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [note, setNote] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getScrambleBest());
  const [newBest, setNewBest] = createSignal(false);
  let game: ScrambleGame | undefined;
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number => performance.now() - startedAt;

  const publish = (): void => {
    if (game === undefined) return;
    setView({
      jumbled: game.jumbled,
      typed: game.typed,
      score: game.score,
      solved: game.solved,
      streak: game.streak,
      left: Math.max(0, game.endsAt - elapsed()),
    });
  };

  const finish = (): void => {
    if (game === undefined) return;
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    sound("crash");
    setNote(`the last word was "${game.answer}"`);
    setNewBest(saveScrambleBest(game.score));
    setBest(getScrambleBest());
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
    game = new ScrambleGame(Math.floor(Math.random() * 2 ** 31), words);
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
      const missed = game.skip(elapsed());
      if (missed !== null) {
        sound("typo");
        setNote(`it was "${missed}"`);
      }
    } else if (event.key === "Backspace") {
      event.preventDefault();
      game.erase();
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      const result = game.press(elapsed(), event.key.toLowerCase());
      if (result === "solved") {
        sound("word");
        setNote("");
      } else if (result === "wrong") {
        sound("typo");
        setNote("not that one");
      }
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

  const share = (): number => (view()?.left ?? 0) / SCRAMBLE_MAX_MS;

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
          {view()?.solved ?? 0} solved · streak {view()?.streak ?? 0} ·{" "}
          {Math.ceil((view()?.left ?? 0) / 1000)}s
        </span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="mx-auto grid min-h-72 w-full max-w-3xl content-center justify-items-center gap-6 rounded-double bg-sub-alt p-6"
        role="application"
        aria-label="Word Scramble"
      >
        <Show when={phase() === "playing"}>
          <div class="flex gap-2">
            <For each={view()?.jumbled.split("") ?? []}>
              {(letter) => (
                <span class="flex size-12 items-center justify-center rounded bg-bg text-3xl text-text">
                  {letter}
                </span>
              )}
            </For>
          </div>
          <div class="min-h-10 text-3xl tracking-[0.3em] text-main">
            {view()?.typed}
            <span class="animate-pulse">_</span>
          </div>
          <div class="min-h-6 text-sub">{note()}</div>
        </Show>

        <Show when={phase() === "ready"}>
          <p class="m-0 text-center text-xl text-text">
            put the letters back in order, before time runs out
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
          <p class="m-0 text-xl text-text">{note()}</p>
          <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
            <Stat big label="score" value={view()?.score ?? 0} />
            <Stat label="solved" value={view()?.solved ?? 0} />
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
              Type the word the jumbled letters make. It counts as soon as you
              have used them all.
            </li>
            <li>Each word solved adds 4 seconds, and they get longer.</li>
            <li>
              Stuck? Press <Kbd hotkey="Space" /> to skip, for 5 seconds.
            </li>
            <li>A streak of words without a mistake scores more.</li>
          </ol>
        </section>
      </Show>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Space" /> skips · <Kbd hotkey={getRestartKey()} /> new game
      </span>
    </div>
  );
}
