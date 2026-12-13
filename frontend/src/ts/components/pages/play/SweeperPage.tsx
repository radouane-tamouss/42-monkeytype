import {
  mineCount,
  SWEEPER_MAX_MS,
  SweeperCell,
  SweeperGame,
} from "@monkeytype/util/sweeper";
import {
  createSignal,
  Index,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { getSweeperBest, saveSweeperBest } from "../../../play/sweeper-best";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type View = {
  cells: SweeperCell[];
  typed: string;
  score: number;
  level: number;
  over: SweeperGame["over"];
  /** 0 to 1 of the time left */
  time: number;
  seconds: number;
};

export function SweeperPage(): JSXElement {
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getSweeperBest());
  const [newBest, setNewBest] = createSignal(false);
  let game = new SweeperGame(1);
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number =>
    phase() === "playing" ? performance.now() - startedAt : 0;

  const publish = (): void => {
    const left = game.endsAt - elapsed();
    setView({
      // copies, so a cell redraws when it changes
      cells: game.cells.map((cell) => ({ ...cell })),
      typed: game.typed,
      score: game.score,
      level: game.level,
      over: game.over,
      time: Math.min(1, Math.max(0, left / SWEEPER_MAX_MS)),
      seconds: Math.max(0, Math.ceil(left / 1000)),
    });
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    sound("crash");
    setNewBest(saveSweeperBest(game.score));
    setBest(getSweeperBest());
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    game.advanceTo(elapsed());
    publish();
    if (game.over !== null) {
      finish();
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const reset = (): void => {
    cancelAnimationFrame(frame);
    setFocusMode(false);
    game = new SweeperGame(Math.floor(Math.random() * 2 ** 31));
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
    // shift on the last letter flags the cell
    const result = game.press(elapsed(), char, event.shiftKey);
    if (result === "miss") sound("typo");
    else if (result === "open") sound("word");
    else if (result === "flag") sound("tick");
    else if (result === "clear") sound("finish");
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

      <div class="mx-auto flex w-full max-w-3xl items-baseline justify-between tabular-nums">
        <span class="text-3xl text-main">{view()?.score ?? 0}</span>
        <span class="text-xl text-sub">
          level {view()?.level ?? 1} · {mineCount(view()?.level ?? 1)} mines ·{" "}
          {view()?.seconds ?? 0}s
        </span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="relative mx-auto w-full max-w-3xl"
        role="application"
        aria-label="Word Sweeper field"
      >
        <div class="grid grid-cols-8 gap-1">
          <Index each={view()?.cells ?? []}>
            {(cell) => {
              const typed = (): string => view()?.typed ?? "";
              const aimed = (): boolean =>
                !cell().open &&
                typed() !== "" &&
                cell().word.startsWith(typed());
              const shown = (): boolean =>
                view()?.over === "mine" && cell().mine;
              return (
                <div
                  class={cn(
                    "flex h-[7svh] min-h-10 items-center justify-center rounded text-[clamp(0.7rem,2.2vw,1.2rem)]",
                    cell().open ? "bg-bg text-main" : "bg-sub-alt text-text",
                    cell().flag && "text-error",
                    aimed() && "ring-2 ring-main",
                    shown() && "bg-error text-bg",
                  )}
                >
                  <Show
                    when={!shown()}
                    fallback={<Fa icon="fa-bomb" fixedWidth={true} />}
                  >
                    <Show
                      when={!cell().open}
                      fallback={<span>{cell().near || ""}</span>}
                    >
                      <Show when={cell().flag}>
                        <Fa icon="fa-flag" class="mr-1 text-em-xs" />
                      </Show>
                      <span>
                        <span class="text-main">{aimed() ? typed() : ""}</span>
                        {cell().word.slice(aimed() ? typed().length : 0)}
                      </span>
                    </Show>
                  </Show>
                </div>
              );
            }}
          </Index>
        </div>

        <Show when={phase() === "ready"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-4 rounded-double bg-bg/90 p-6 text-center">
            <p class="m-0 text-xl text-text">
              type a cell&apos;s word to open it
            </p>
            <p class="m-0 text-sub">
              a number counts the mines touching that cell · hold shift on the
              last letter to flag one · opening cells buys time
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
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-6 rounded-double bg-bg/80 p-6">
            <p class="m-0 text-2xl text-text">
              {view()?.over === "mine" ? "boom" : "out of time"}
            </p>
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
          </div>
        </Show>
      </div>

      <div class="mx-auto h-1.5 w-full max-w-3xl rounded-full bg-sub-alt">
        <div
          class={cn(
            "h-full rounded-full",
            (view()?.time ?? 1) < 0.2 ? "bg-error" : "bg-main",
          )}
          style={{ width: `${(view()?.time ?? 1) * 100}%` }}
        ></div>
      </div>
      <Show when={phase() !== "playing"}>
        <section class="mx-auto grid w-full max-w-3xl gap-3 text-sub">
          <h2 class="m-0 text-xl text-text">how to play</h2>
          <p class="m-0">
            Some cells hide mines. Open all the others without hitting one.
          </p>
          <ol class="m-0 grid list-decimal gap-2 pl-6">
            <li>
              Type the word on a cell to open it. The first one is always safe.
            </li>
            <li>
              A <span class="text-main">number</span> says how many mines touch
              that cell, corners included. An empty cell touches none, so its
              neighbours open too.
            </li>
            <li>
              Sure a cell hides a mine? Hold{" "}
              <span class="text-text">Shift</span> on the last letter to{" "}
              <Fa icon="fa-flag" class="text-error" /> flag it. Type its word
              again to remove the flag.
            </li>
            <li>
              Watch the clock: you start with 30 seconds. Opening adds 3, a typo
              costs 2, and it never holds more than 45.
            </li>
            <li>
              Open every safe cell to reach the next level: one more mine, extra
              time, and points for the seconds left.
            </li>
          </ol>
          <p class="m-0">
            Example: a <span class="text-main">1</span> with only one closed
            cell around it means that cell is the mine. Flag it.
          </p>
        </section>
      </Show>

      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Space" /> drops the word · <Kbd hotkey={getRestartKey()} />{" "}
        new game
      </span>
    </div>
  );
}
