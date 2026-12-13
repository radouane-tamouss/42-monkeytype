import {
  Cell,
  hungerLimit,
  SNAKE_HEIGHT,
  SNAKE_WIDTH,
  SnakeChoice,
  SnakeGame,
} from "@monkeytype/util/snake";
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
import { getSnakeBest, saveSnakeBest } from "../../../play/snake-best";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type View = {
  body: Cell[];
  rocks: Cell[];
  food: Cell;
  gold: (Cell & { moves: number }) | null;
  choices: SnakeChoice[];
  typed: string;
  score: number;
  length: number;
  dead: SnakeGame["dead"];
  /** 0 to 1 before starving */
  life: number;
};

/** Where a cell is on the board, in percent. */
function place(cell: Cell): Record<string, string> {
  return {
    left: `${(cell.x / SNAKE_WIDTH) * 100}%`,
    top: `${(cell.y / SNAKE_HEIGHT) * 100}%`,
    width: `${100 / SNAKE_WIDTH}%`,
    height: `${100 / SNAKE_HEIGHT}%`,
  };
}

export function SnakePage(): JSXElement {
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getSnakeBest());
  const [newBest, setNewBest] = createSignal(false);
  let game = new SnakeGame(1);
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number =>
    phase() === "playing" ? performance.now() - startedAt : 0;

  const publish = (): void => {
    const left = game.starvesAt - elapsed();
    setView({
      body: [...game.body],
      rocks: [...game.rocks],
      food: game.food,
      gold: game.gold === null ? null : { ...game.gold },
      choices: game.choices,
      typed: game.typed,
      score: game.score,
      length: game.body.length,
      dead: game.dead,
      life: Math.min(1, Math.max(0, left / hungerLimit(game.eaten))),
    });
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    sound("crash");
    setNewBest(saveSnakeBest(game.score));
    setBest(getSnakeBest());
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    game.advanceTo(elapsed());
    publish();
    if (game.dead !== null) {
      finish();
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const reset = (): void => {
    cancelAnimationFrame(frame);
    setFocusMode(false);
    game = new SnakeGame(Math.floor(Math.random() * 2 ** 31));
    setPhase("ready");
    setNewBest(false);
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
    if (event.key === "Backspace" || event.key === " ") {
      event.preventDefault();
      game.clear();
      publish();
      return;
    }
    const char = event.key.toLowerCase();
    if (!/^[a-z]$/.test(char)) return;
    event.preventDefault();
    const result = game.press(elapsed(), char);
    if (result === "miss") sound("typo");
    else if (result === "eat") sound("word");
    else if (result === "gold") sound("finish");
    publish();
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    reset();
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    cancelAnimationFrame(frame);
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

      <div class="mx-auto flex w-full max-w-[calc(62svh*13/9)] items-baseline justify-between tabular-nums">
        <span class="text-3xl text-main">{view()?.score ?? 0}</span>
        <span class="text-xl text-sub">length {view()?.length ?? 3}</span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="[container-type:inline-size] relative mx-auto aspect-13/9 w-full max-w-[calc(62svh*13/9)] overflow-hidden rounded-double bg-sub-alt"
        role="application"
        aria-label="Word Snake board"
      >
        <For each={view()?.rocks ?? []}>
          {(rock) => (
            <div class="absolute p-[0.4%]" style={place(rock)}>
              <div class="h-full w-full rounded bg-sub"></div>
            </div>
          )}
        </For>
        <For each={view()?.body ?? []}>
          {(part, i) => (
            <div class="absolute p-[0.3%]" style={place(part)}>
              <div
                class={cn(
                  "flex h-full w-full items-center justify-center gap-[12%] bg-main",
                  i() === 0 ? "rounded-lg" : "rounded opacity-70",
                )}
              >
                <Show when={i() === 0}>
                  <span class="size-[18%] rounded-full bg-bg"></span>
                  <span class="size-[18%] rounded-full bg-bg"></span>
                </Show>
              </div>
            </div>
          )}
        </For>
        <Show when={view()?.food}>
          {(food) => (
            <div
              class="absolute flex items-center justify-center text-[3.5cqw] text-error"
              style={place(food())}
            >
              <Fa icon="fa-heart" />
            </div>
          )}
        </Show>
        <Show when={view()?.gold}>
          {(gold) => (
            <div
              class="absolute flex animate-pulse items-center justify-center text-[4.5cqw] text-text"
              style={place(gold())}
            >
              <Fa icon="fa-star" />
            </div>
          )}
        </Show>

        <Show when={phase() === "playing"}>
          <For each={view()?.choices ?? []}>
            {(choice) => {
              const typed = (): string => view()?.typed ?? "";
              const aimed = (): boolean =>
                typed() !== "" && choice.word.startsWith(typed());
              return (
                <div
                  class="absolute z-2 flex items-center justify-center"
                  style={place(choice.cell)}
                >
                  <span
                    class={cn(
                      "rounded bg-bg/90 px-[0.3em] text-[2.6cqw] text-text ring-1 ring-sub",
                      aimed() && "ring-2 ring-main",
                    )}
                  >
                    <span class="text-main">{aimed() ? typed() : ""}</span>
                    {choice.word.slice(aimed() ? typed().length : 0)}
                  </span>
                </div>
              );
            }}
          </For>
        </Show>

        <Show when={phase() === "ready"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-4 bg-bg/85 p-6 text-center">
            <p class="m-0 text-xl text-text">
              type the word next to the head to move that way
            </p>
            <p class="m-0 text-sub">
              eat before you starve · a star is worth much more, but makes you
              long · don&apos;t box yourself in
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
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-6 bg-bg/90 p-6">
            <p class="m-0 text-2xl text-text">
              {view()?.dead === "hunger" ? "you starved" : "boxed in"}
            </p>
            <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
              <Stat big label="score" value={view()?.score ?? 0} />
              <Stat label="length" value={view()?.length ?? 0} />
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

      {/* how long before you starve */}
      <div class="mx-auto h-1.5 w-full max-w-[calc(62svh*13/9)] rounded-full bg-sub-alt">
        <div
          class={cn(
            "h-full rounded-full",
            (view()?.life ?? 1) < 0.3 ? "bg-error" : "bg-main",
          )}
          style={{ width: `${(view()?.life ?? 1) * 100}%` }}
        ></div>
      </div>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Space" /> drops the word · <Kbd hotkey={getRestartKey()} />{" "}
        new game
      </span>
    </div>
  );
}
