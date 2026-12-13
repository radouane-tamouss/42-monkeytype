import { TowerBlock, TowerDrop, TowerGame } from "@monkeytype/util/tower";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { getTowerBest, saveTowerBest } from "../../../play/tower-best";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

/** How many floors fit under the swinging block. */
const SHOWN = 9;
/** Rows in the picture: the empty ones on top keep the word clear of blocks. */
const ROWS = SHOWN + 5;
const shades = ["bg-main", "bg-main/80", "bg-main/60", "bg-main/80"];

type View = {
  blocks: TowerBlock[];
  swing: number;
  width: number;
  word: string;
  typed: string;
  score: number;
  floor: number;
  streak: number;
  patience: number;
};

export function TowerPage(): JSXElement {
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [flash, setFlash] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getTowerBest());
  const [newBest, setNewBest] = createSignal(false);
  let game = new TowerGame(1);
  let startedAt = 0;
  let frame = 0;
  let flashTimer = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number =>
    phase() === "playing" ? performance.now() - startedAt : 0;

  const publish = (): void => {
    const t = elapsed();
    setView({
      blocks: [...game.blocks],
      swing: game.swing(t),
      width: game.top.width,
      word: game.word,
      typed: game.typed,
      score: game.score,
      floor: game.floor,
      streak: game.streak,
      patience: game.patience(t),
    });
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    setNewBest(saveTowerBest(game.score));
    setBest(getTowerBest());
  };

  const react = (result: TowerDrop | "miss" | null): void => {
    if (result === null) return;
    if (result === "miss") sound("typo");
    else if (result === "fell") sound("crash");
    else sound(result === "perfect" ? "boost" : "word");
    if (result === "perfect") {
      window.clearTimeout(flashTimer);
      setFlash(game.streak > 1 ? `perfect ×${game.streak}` : "perfect");
      flashTimer = window.setTimeout(() => setFlash(""), 700);
    }
    publish();
    if (game.over) finish();
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    react(game.advanceTo(elapsed()));
    if (phase() !== "playing") return;
    publish();
    frame = requestAnimationFrame(loop);
  };

  const reset = (): void => {
    cancelAnimationFrame(frame);
    setFocusMode(false);
    game = new TowerGame(Math.floor(Math.random() * 2 ** 31));
    setPhase("ready");
    setNewBest(false);
    setFlash("");
    publish();
  };

  const start = (): void => {
    reset();
    if (soundOn()) audio.enable();
    startedAt = performance.now();
    setPhase("playing");
    setFocusMode(true);
    sound("go");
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
    if (phase() !== "playing") return;
    // space must not scroll the page mid-game
    if (event.key === " ") event.preventDefault();
    const char = event.key.toLowerCase();
    if (!/^[a-z]$/.test(char)) return;
    event.preventDefault();
    react(game.press(elapsed(), char));
    publish();
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    reset();
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    cancelAnimationFrame(frame);
    window.clearTimeout(flashTimer);
    setFocusMode(false);
    audio.close();
  });

  /** The lowest floor on screen: the view climbs with the tower. */
  const camera = (): number =>
    Math.max(0, (view()?.blocks.length ?? 1) - SHOWN);
  const place = (block: TowerBlock, floor: number): Record<string, string> => ({
    left: `${block.x}%`,
    width: `${block.width}%`,
    bottom: `${((floor - camera()) / ROWS) * 100}%`,
    height: `${100 / ROWS}%`,
  });
  const swinging = (): TowerBlock => ({
    x: view()?.swing ?? 0,
    width: view()?.width ?? 0,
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
        <span class="text-xl text-sub">floor {view()?.floor ?? 0}</span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="relative mx-auto h-[56svh] min-h-80 w-full max-w-3xl overflow-hidden rounded-double bg-sub-alt"
        role="application"
        aria-label="Word Tower"
      >
        <For each={view()?.blocks ?? []}>
          {(block, i) => (
            <Show when={i() >= camera()}>
              <div class="absolute py-px" style={place(block, i())}>
                <div
                  class={cn("h-full rounded", shades[i() % shades.length])}
                ></div>
              </div>
            </Show>
          )}
        </For>

        <Show when={phase() === "playing"}>
          <div
            class="absolute py-px"
            style={place(swinging(), view()?.blocks.length ?? 1)}
          >
            <div class="h-full rounded bg-text"></div>
          </div>
          {/* the word stays put, so it can be read while the block swings */}
          <div class="absolute inset-x-0 top-3 text-center text-4xl tracking-wider">
            <span class="text-main">{view()?.typed}</span>
            <span class="text-text">
              {view()?.word.slice(view()?.typed.length ?? 0)}
            </span>
          </div>
          <div class="absolute top-16 left-1/2 h-1 w-40 -translate-x-1/2 rounded-full bg-bg">
            <div
              class="h-full rounded-full bg-sub"
              style={{ width: `${(view()?.patience ?? 1) * 100}%` }}
            ></div>
          </div>
          <div class="absolute inset-x-0 top-20 text-center text-xl text-main">
            {flash()}
          </div>
        </Show>

        <Show when={phase() === "ready"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-4 bg-bg/85 p-6 text-center">
            <p class="m-0 text-xl text-text">
              the last letter of the word drops the block
            </p>
            <p class="m-0 text-sub">
              type the rest early, then strike when it lines up · what hangs
              over is cut off · perfect drops score more
            </p>
            <Button
              class="px-8 py-4"
              text="start"
              fa={{ icon: "fa-play", fixedWidth: true }}
              onClick={start}
            />
          </div>
        </Show>
        <Show when={phase() === "over"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-6 bg-bg/80 p-6">
            <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
              <Stat big label="score" value={view()?.score ?? 0} />
              <Stat label="floors" value={view()?.floor ?? 0} />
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
      </div>

      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey={getRestartKey()} /> new game
      </span>
    </div>
  );
}
