import {
  ACTION_IDS,
  ACTION_LIVES,
  ActionGame,
  ActionId,
  Thing,
} from "@monkeytype/util/action";
import { useParams } from "@tanstack/solid-router";
import {
  createSignal,
  For,
  Index,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { getActionBest, saveActionBest } from "../../../play/action-best";
import { actionGames } from "../../../play/action-info";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ActionArt, ArtName } from "./ActionArt";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

/** how long the points stay */
const POINTS_MS = 500;

type Sprite = {
  art: ArtName;
  word: string;
  /** letters of the word already typed */
  done: number;
  x: number;
  y: number;
  big: boolean;
  bomb: boolean;
};

type View = {
  sprites: Sprite[];
  pops: { x: number; y: number; points: number; age: number }[];
  score: number;
  combo: number;
  level: number;
  lives: number;
  frozen: boolean;
};

export function ActionPage(): JSXElement {
  const params = useParams({ from: "/userData/play/action/$game" });
  const id = (): ActionId | undefined =>
    ACTION_IDS.find((it) => it === params().game);

  return (
    <Show
      when={id()}
      keyed
      fallback={
        <div class="content-grid grid justify-items-center gap-4">
          <p class="m-0 text-sub">there is no such game</p>
          <Button to="/play" text="all games" />
        </div>
      }
    >
      {(game) => <Action id={game} />}
    </Show>
  );
}

function Action(props: { id: ActionId }): JSXElement {
  // the page is made again for another game, so this never changes
  // oxlint-disable-next-line solid/reactivity
  const gameId = props.id;
  const info = actionGames[gameId];
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getActionBest(gameId));
  const [newBest, setNewBest] = createSignal(false);
  let game = new ActionGame(gameId, 1);
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number => performance.now() - startedAt;

  const sprite = (thing: Thing): Sprite => {
    const place = game.place(thing);
    return {
      art:
        info.special[thing.kind] ??
        (info.plain[thing.key % info.plain.length] as ArtName),
      word: thing.word,
      done: thing.word.startsWith(game.typed) ? game.typed.length : 0,
      x: place.x,
      y: place.y,
      big: thing.kind === "big",
      bomb: thing.kind === "bomb",
    };
  };

  const publish = (): void => {
    const t = elapsed();
    setView({
      sprites: game.things.map(sprite),
      pops: game.pops
        .map((it) => ({ ...it, age: (t - it.at) / POINTS_MS }))
        .filter((it) => it.age < 1),
      score: game.score,
      combo: game.combo,
      level: game.level,
      lives: game.lives,
      frozen: game.frozen,
    });
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    setNewBest(saveActionBest(gameId, game.score));
    setBest(getActionBest(gameId));
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    if (game.advanceTo(elapsed())) sound("crash");
    publish();
    if (game.over) {
      finish();
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const start = (): void => {
    cancelAnimationFrame(frame);
    startedAt = performance.now();
    game = new ActionGame(gameId, Math.floor(Math.random() * 2 ** 31));
    if (soundOn()) audio.enable();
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
    else if (result === "bomb") sound("crash");
    else if (result === "kill") sound("word");
    else if (result === "hit") sound("boost");
    publish();
    if (game.over) finish();
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
  });
  onCleanup(() => {
    window.removeEventListener("keydown", onKeyDown, true);
    cancelAnimationFrame(frame);
    setFocusMode(false);
    audio.close();
  });

  const at = (x: number, y: number): Record<string, string> => ({
    left: `${x * 92 + 4}%`,
    top: `${y * 84 + 8}%`,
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

      <div class="mx-auto flex w-full max-w-[calc(64svh*16/10)] items-baseline justify-between tabular-nums">
        <span class="text-3xl text-main">{view()?.score ?? 0}</span>
        <span class="text-xl text-sub">
          {info.title} · level {view()?.level ?? 1}
          <Show when={(view()?.combo ?? 0) > 1}>
            <span class="text-main"> · combo {view()?.combo}</span>
          </Show>
        </span>
        <span class="flex items-center gap-4">
          <span class="flex gap-1 text-error" aria-label="lives">
            <For
              each={Array.from({
                length: Math.max(0, view()?.lives ?? ACTION_LIVES),
              })}
            >
              {() => <Fa icon="fa-heart" />}
            </For>
          </span>
          <span class="text-sub">best {best()}</span>
        </span>
      </div>

      <div
        class={cn(
          "relative mx-auto aspect-16/10 w-full max-w-[calc(64svh*16/10)] overflow-hidden rounded-double bg-sub-alt",
          view()?.frozen === true && "ring-2 ring-sub",
        )}
        role="application"
        aria-label={info.title}
      >
        <Show when={phase() === "playing"}>
          <Show when={gameId === "zombies"}>
            <div class="absolute inset-y-0 left-0 flex items-center">
              <ActionArt name="castle" class="size-28" />
            </div>
          </Show>
          <Index each={view()?.sprites ?? []}>
            {(it) => (
              <div
                class="absolute grid -translate-x-1/2 -translate-y-1/2 justify-items-center gap-1"
                style={at(it().x, it().y)}
              >
                <ActionArt
                  name={it().art}
                  class={it().big ? "size-24" : "size-16"}
                />
                <span
                  class={cn(
                    "rounded bg-bg px-2 text-xl whitespace-nowrap",
                    it().bomb ? "text-error" : "text-text",
                  )}
                >
                  <span class="text-main">{it().word.slice(0, it().done)}</span>
                  {it().word.slice(it().done)}
                </span>
              </div>
            )}
          </Index>
          <Index each={view()?.pops ?? []}>
            {(it) => (
              <Show when={it().points > 0}>
                <span
                  class="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-2xl text-main"
                  style={{ ...at(it().x, it().y), opacity: 1 - it().age }}
                >
                  +{it().points}
                </span>
              </Show>
            )}
          </Index>
        </Show>

        <Show when={phase() !== "playing"}>
          <div class="grid h-full content-center justify-items-center gap-4 p-6">
            <ActionArt name={info.cover} class="size-24" />
            <Show
              when={phase() === "over"}
              fallback={
                <p class="m-0 max-w-xl text-center text-xl text-text">
                  {info.rule}
                </p>
              }
            >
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
            </Show>
            <Button
              class="px-8 py-4"
              text={phase() === "over" ? "one more" : "start"}
              fa={{ icon: "fa-play", fixedWidth: true }}
              onClick={start}
            />
          </div>
        </Show>
      </div>

      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Space" /> drops the word · <Kbd hotkey={getRestartKey()} />{" "}
        new game
      </span>
    </div>
  );
}
