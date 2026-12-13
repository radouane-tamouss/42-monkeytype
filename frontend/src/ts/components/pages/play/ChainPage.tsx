import {
  CHAIN_COLUMNS,
  CHAIN_ROWS,
  ChainGame,
  ChainPop,
} from "@monkeytype/util/chain";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { getChainBest, saveChainBest } from "../../../play/chain-best";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { setFocusMode } from "../../../states/test";
import { FaSolidIcon } from "../../../types/font-awesome";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

/** A shape as well as a colour, so the colours don't have to be told apart. */
const colours: { class: string; icon: FaSolidIcon }[] = [
  { class: "bg-main", icon: "fa-star" },
  { class: "bg-error", icon: "fa-heart" },
  { class: "bg-text", icon: "fa-bolt" },
  { class: "bg-sub", icon: "fa-circle" },
];
const POP_MS = 450;

type TileView = {
  column: number;
  row: number;
  word: string;
  colour: number;
};

type View = {
  ids: number[];
  tiles: Map<number, TileView>;
  typed: string;
  score: number;
  combo: number;
  popped: number;
  /** 0 to 1 until the next row */
  rowIn: number;
  frozen: boolean;
};

export function ChainPage(): JSXElement {
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [pops, setPops] = createSignal<(ChainPop & { key: number })[]>([]);
  const [shake, setShake] = createSignal(false);
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getChainBest());
  const [newBest, setNewBest] = createSignal(false);
  let game = new ChainGame(1);
  let startedAt = 0;
  let frame = 0;
  let popKey = 0;
  const timeouts: number[] = [];

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number =>
    phase() === "playing" ? performance.now() - startedAt : 0;

  const publish = (): void => {
    const tiles = new Map<number, TileView>();
    for (const [column, stack] of game.columns.entries()) {
      for (const [row, tile] of stack.entries()) {
        tiles.set(tile.id, {
          column,
          row,
          word: tile.word,
          colour: tile.colour,
        });
      }
    }
    const t = elapsed();
    setView({
      ids: [...tiles.keys()].sort((a, b) => a - b),
      tiles,
      typed: game.typed,
      score: game.score,
      combo: game.combo,
      popped: game.popped,
      rowIn:
        phase() === "playing"
          ? Math.min(1, Math.max(0, (game.nextRowAt - t) / 7000))
          : 1,
      frozen: t < game.frozenUntil,
    });
  };

  const after = (ms: number, run: () => void): void => {
    timeouts.push(window.setTimeout(run, ms));
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    sound("crash");
    setNewBest(saveChainBest(game.score));
    setBest(getChainBest());
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    game.advanceTo(elapsed());
    publish();
    if (game.over) {
      finish();
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const reset = (): void => {
    cancelAnimationFrame(frame);
    setFocusMode(false);
    game = new ChainGame(Math.floor(Math.random() * 2 ** 31));
    setPhase("ready");
    setPops([]);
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

  const type = (char: string): void => {
    const result = game.press(elapsed(), char);
    if (result === "miss") {
      sound("typo");
      setShake(true);
      after(150, () => setShake(false));
    } else if (result !== null) {
      sound(result.tiles.length >= 3 ? "boost" : "word");
      const key = popKey++;
      setPops([...pops(), { ...result, key }]);
      after(POP_MS, () =>
        setPops((list) => list.filter((it) => it.key !== key)),
      );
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
    type(char);
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    reset();
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    cancelAnimationFrame(frame);
    for (const timeout of timeouts) window.clearTimeout(timeout);
    setFocusMode(false);
    audio.close();
  });

  /** Where a cell is on the board, in percent. */
  const place = (column: number, row: number): Record<string, string> => ({
    left: `${(column / CHAIN_COLUMNS) * 100}%`,
    bottom: `${(row / CHAIN_ROWS) * 100}%`,
    width: `${100 / CHAIN_COLUMNS}%`,
    height: `${100 / CHAIN_ROWS}%`,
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
        <span
          class={cn(
            "text-xl text-sub",
            (view()?.combo ?? 0) > 1 && "text-main",
          )}
        >
          combo ×{Math.max(1, view()?.combo ?? 1)}
        </span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class={cn(
          "relative mx-auto h-[56svh] min-h-80 w-full max-w-3xl overflow-hidden rounded-double bg-sub-alt",
          shake() && "translate-x-1",
        )}
        role="application"
        aria-label="Chain Pop board"
      >
        <For each={view()?.ids ?? []}>
          {(id) => {
            const tile = (): TileView | undefined => view()?.tiles.get(id);
            const typed = (): string => view()?.typed ?? "";
            const aimed = (): boolean =>
              typed() !== "" && (tile()?.word.startsWith(typed()) ?? false);
            return (
              <Show when={tile()}>
                {(it) => (
                  <div
                    class="absolute p-0.5 transition-[bottom] duration-200 ease-out motion-reduce:transition-none"
                    style={place(it().column, it().row)}
                  >
                    <div
                      class={cn(
                        "flex h-full w-full items-center justify-center gap-1 rounded text-[clamp(0.75rem,2.4vw,1.4rem)] text-bg",
                        colours[it().colour]?.class,
                        aimed() && "ring-4 ring-text",
                      )}
                    >
                      <Fa
                        icon={colours[it().colour]?.icon ?? "fa-circle"}
                        class="hidden text-em-xs opacity-60 sm:block"
                      />
                      <span>
                        <span class="opacity-40">{aimed() ? typed() : ""}</span>
                        {it().word.slice(aimed() ? typed().length : 0)}
                      </span>
                    </div>
                  </div>
                )}
              </Show>
            );
          }}
        </For>

        <For each={pops()}>
          {(pop) => (
            <>
              <For each={pop.tiles}>
                {(tile) => (
                  <div
                    class="pointer-events-none absolute p-0.5"
                    style={place(tile.column, tile.row)}
                    aria-hidden="true"
                  >
                    <div
                      class={cn(
                        "h-full w-full animate-ping rounded",
                        colours[tile.colour]?.class,
                      )}
                    ></div>
                  </div>
                )}
              </For>
              <div
                class="pointer-events-none absolute z-2 flex animate-bounce items-center justify-center text-3xl text-text [text-shadow:0_0_8px_var(--bg-color)]"
                style={place(pop.tiles[0]?.column ?? 0, pop.tiles[0]?.row ?? 0)}
              >
                +{pop.points}
              </div>
            </>
          )}
        </For>

        <Show when={phase() === "ready"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-4 bg-bg/85 p-6 text-center">
            <p class="m-0 text-xl text-text">
              type a block&apos;s word to pop it and every touching block of its
              colour
            </p>
            <p class="m-0 text-sub">
              big groups score far more · 5 or more freezes the rows ·
              don&apos;t let them reach the top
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
            <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
              <Stat big label="score" value={view()?.score ?? 0} />
              <Stat label="blocks" value={view()?.popped ?? 0} />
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

      {/* how long until the next row */}
      <div class="mx-auto h-1.5 w-full max-w-3xl rounded-full bg-sub-alt">
        <div
          class={cn(
            "h-full rounded-full",
            view()?.frozen === true ? "bg-text" : "bg-main",
          )}
          style={{ width: `${(view()?.rowIn ?? 1) * 100}%` }}
        ></div>
      </div>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Space" /> drops the word · <Kbd hotkey={getRestartKey()} />{" "}
        new game
      </span>
    </div>
  );
}
