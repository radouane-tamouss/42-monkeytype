import { MemoryGame, showMs } from "@monkeytype/util/memory";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { getMemoryBest, saveMemoryBest } from "../../../play/memory-best";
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
  words: string[];
  done: number;
  typed: string;
  level: number;
  lives: number;
  score: number;
};

export function MemoryPage(): JSXElement {
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<
    "ready" | "showing" | "recall" | "over"
  >("ready");
  const [note, setNote] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getMemoryBest());
  const [newBest, setNewBest] = createSignal(false);
  let game = new MemoryGame(1);
  let timer = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const publish = (): void => {
    setView({
      words: [...game.words],
      done: game.done,
      typed: game.typed,
      level: game.level,
      lives: game.lives,
      score: game.score,
    });
  };

  const hide = (): void => {
    window.clearTimeout(timer);
    setPhase("recall");
  };

  const show = (): void => {
    window.clearTimeout(timer);
    setPhase("showing");
    publish();
    timer = window.setTimeout(hide, showMs(game.words.length));
  };

  const start = (): void => {
    game = new MemoryGame(Math.floor(Math.random() * 2 ** 31));
    if (soundOn()) audio.enable();
    setNote("");
    setNewBest(false);
    setFocusMode(true);
    sound("go");
    show();
  };

  const submit = (): void => {
    const missed = game.words[game.done];
    const result = game.submit();
    if (result === null) return;
    if (result === "right") {
      sound("word");
      publish();
    } else if (result === "cleared") {
      sound("finish");
      setNote("all of them. one more this time");
      show();
    } else {
      sound("crash");
      setNote(`it was "${missed}"`);
      if (!game.over) {
        show();
        return;
      }
      publish();
      setPhase("over");
      setFocusMode(false);
      setNewBest(saveMemoryBest(game.score));
      setBest(getMemoryBest());
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isRestartKey(event) && phase() !== "ready") {
      event.preventDefault();
      event.stopPropagation();
      start();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const enter = event.key === "Enter" || event.key === " ";
    if (phase() === "ready" && enter) {
      event.preventDefault();
      start();
    } else if (phase() === "showing" && enter) {
      event.preventDefault();
      hide();
    } else if (phase() === "recall") {
      if (enter) {
        event.preventDefault();
        submit();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        game.erase();
        publish();
      } else if (/^[a-z]$/i.test(event.key)) {
        event.preventDefault();
        game.press(event.key.toLowerCase());
        publish();
      }
    }
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    publish();
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    window.clearTimeout(timer);
    setFocusMode(false);
    audio.close();
  });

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
        <span class="text-xl text-sub">level {view()?.level ?? 1}</span>
        <span class="flex items-center gap-4">
          <span class="flex gap-1 text-error" aria-label="lives">
            <For each={Array.from({ length: view()?.lives ?? 3 })}>
              {() => <Fa icon="fa-heart" />}
            </For>
          </span>
          <span class="text-sub">best {best()}</span>
        </span>
      </div>

      <div
        class="mx-auto grid min-h-72 w-full max-w-3xl content-center justify-items-center gap-6 rounded-double bg-sub-alt p-6"
        role="application"
        aria-label="Word Memory"
      >
        <Show when={phase() === "showing"}>
          <div class="flex flex-wrap justify-center gap-4 text-3xl text-text">
            <For each={view()?.words ?? []}>
              {(word) => <span>{word}</span>}
            </For>
          </div>
          <div class="text-sub">
            {note() || "remember them in order"} · <Kbd hotkey="Enter" /> when
            ready
          </div>
        </Show>

        <Show when={phase() === "recall"}>
          <div class="flex flex-wrap justify-center gap-3 text-2xl">
            <For each={view()?.words ?? []}>
              {(word, i) => (
                <span
                  class={cn(
                    "min-w-20 border-b-2 text-center",
                    i() === view()?.done ? "border-main" : "border-sub",
                  )}
                >
                  <Show when={i() < (view()?.done ?? 0)}>
                    <span class="text-main">{word}</span>
                  </Show>
                  <Show when={i() === view()?.done}>
                    <span class="text-text">{view()?.typed}</span>
                  </Show>
                  &nbsp;
                </span>
              )}
            </For>
          </div>
          <div class="text-sub">
            type them back, with <Kbd hotkey="Space" /> after each
          </div>
        </Show>

        <Show when={phase() === "ready"}>
          <p class="m-0 text-center text-xl text-text">
            remember the words, then type them back in order
          </p>
          <Button
            class="px-8 py-4"
            text="start"
            fa={{ icon: "fa-play", fixedWidth: true }}
            onClick={start}
          />
        </Show>
        <Show when={phase() === "over"}>
          <p class="m-0 text-xl text-text">{note()}</p>
          <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
            <Stat big label="score" value={view()?.score ?? 0} />
            <Stat label="level" value={view()?.level ?? 1} />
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

      <Show when={phase() === "ready" || phase() === "over"}>
        <section class="mx-auto grid w-full max-w-3xl gap-3 text-sub">
          <h2 class="m-0 text-xl text-text">how to play</h2>
          <ol class="m-0 grid list-decimal gap-2 pl-6">
            <li>A few words show for a moment, then disappear.</li>
            <li>
              Type them back in the same order, pressing <Kbd hotkey="Space" />{" "}
              after each.
            </li>
            <li>Get them all and the next level has one more word.</li>
            <li>A wrong word costs one of your three lives.</li>
          </ol>
        </section>
      </Show>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey={getRestartKey()} /> new game
      </span>
    </div>
  );
}
