import {
  DUNGEON_HEALTH,
  DUNGEON_MOVES,
  DungeonGame,
  DungeonMove,
  DungeonResult,
  Monster,
} from "@monkeytype/util/dungeon";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { getDungeonBest, saveDungeonBest } from "../../../play/dungeon-best";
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

const monsters: { name: string; icon: FaSolidIcon }[] = [
  { name: "ghost", icon: "fa-ghost" },
  { name: "spider", icon: "fa-spider" },
  { name: "skeleton", icon: "fa-skull" },
  { name: "golem", icon: "fa-robot" },
  { name: "dragon", icon: "fa-dragon" },
];

const moves: Record<DungeonMove, { label: string; icon: FaSolidIcon }> = {
  strike: { label: "strike · quick", icon: "fa-bolt" },
  heal: { label: "heal", icon: "fa-heart" },
  smash: { label: "smash · big", icon: "fa-bomb" },
};

const sounds: Record<DungeonResult, Parameters<NitroAudio["play"]>[0]> = {
  strike: "word",
  heal: "word",
  smash: "boost",
  kill: "finish",
  hit: "crash",
  miss: "typo",
};

type View = {
  health: number;
  floor: number;
  score: number;
  combo: number;
  typed: string;
  monster: Monster;
  offers: Record<DungeonMove, string>;
  /** 0 to 1 until the monster's next hit */
  charge: number;
};

function Bar(props: { share: number; class: string }): JSXElement {
  return (
    <div class="h-2 w-56 rounded-full bg-bg">
      <div
        class={cn("h-full rounded-full", props.class)}
        style={{ width: `${Math.min(1, Math.max(0, props.share)) * 100}%` }}
      ></div>
    </div>
  );
}

export function DungeonPage(): JSXElement {
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [hurt, setHurt] = createSignal(false);
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getDungeonBest());
  const [newBest, setNewBest] = createSignal(false);
  let game = new DungeonGame(1);
  let startedAt = 0;
  let frame = 0;
  let hurtTimer = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number =>
    phase() === "playing" ? performance.now() - startedAt : 0;

  const publish = (): void => {
    const monster = { ...game.monster };
    setView({
      health: game.health,
      floor: game.floor,
      score: game.score,
      combo: game.combo,
      typed: game.typed,
      monster,
      offers: { ...game.offers },
      charge: 1 - (monster.hitsAt - elapsed()) / monster.everyMs,
    });
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    setNewBest(saveDungeonBest(game.score));
    setBest(getDungeonBest());
  };

  const react = (result: DungeonResult | null): void => {
    if (result === null) return;
    if (result === "hit") {
      window.clearTimeout(hurtTimer);
      setHurt(true);
      hurtTimer = window.setTimeout(() => setHurt(false), 250);
    }
    sound(sounds[result]);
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
    game = new DungeonGame(Math.floor(Math.random() * 2 ** 31));
    setPhase("ready");
    setNewBest(false);
    setHurt(false);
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
    window.clearTimeout(hurtTimer);
    setFocusMode(false);
    audio.close();
  });

  const foe = (): (typeof monsters)[number] =>
    monsters[view()?.monster.kind ?? 0] as (typeof monsters)[number];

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
          floor {view()?.floor ?? 1} · combo +{view()?.combo ?? 0}
        </span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class={cn(
          "relative mx-auto grid w-full max-w-3xl gap-6 overflow-hidden rounded-double bg-sub-alt p-6",
          hurt() && "ring-4 ring-error",
        )}
        role="application"
        aria-label="Word Dungeon"
      >
        {/* the monster */}
        <div class="grid justify-items-center gap-2">
          <span class="text-sub">
            {view()?.monster.boss ? "boss " : ""}
            {foe().name} · hits for {view()?.monster.attack ?? 0}
          </span>
          <Fa
            icon={foe().icon}
            class={cn(
              "text-text",
              view()?.monster.boss ? "text-8xl" : "text-6xl",
            )}
          />
          <Bar
            share={
              (view()?.monster.health ?? 1) / (view()?.monster.maxHealth ?? 1)
            }
            class="bg-error"
          />
          {/* fills up until it hits you */}
          <Bar share={view()?.charge ?? 0} class="bg-sub" />
        </div>

        {/* you */}
        <div class="flex items-center justify-center gap-3 tabular-nums">
          <span class="text-main">you {view()?.health ?? DUNGEON_HEALTH}</span>
          <Bar
            share={(view()?.health ?? DUNGEON_HEALTH) / DUNGEON_HEALTH}
            class="bg-main"
          />
        </div>

        <div class="grid grid-cols-3 gap-3">
          <For each={DUNGEON_MOVES}>
            {(move) => {
              const word = (): string => view()?.offers[move] ?? "";
              const typed = (): string => view()?.typed ?? "";
              const aimed = (): boolean =>
                typed() !== "" && word().startsWith(typed());
              return (
                <div
                  class={cn(
                    "grid justify-items-center gap-2 rounded bg-bg p-4",
                    aimed() && "ring-2 ring-main",
                  )}
                >
                  <span class="text-em-sm text-sub">
                    <Fa icon={moves[move].icon} fixedWidth={true} />{" "}
                    {moves[move].label}
                  </span>
                  <span class="text-2xl text-text">
                    <span class="text-main">{aimed() ? typed() : ""}</span>
                    {word().slice(aimed() ? typed().length : 0)}
                  </span>
                </div>
              );
            }}
          </For>
        </div>

        <Show when={phase() === "ready"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-4 bg-bg/90 p-6 text-center">
            <p class="m-0 text-xl text-text">
              type a move&apos;s word to use it
            </p>
            <Button
              class="px-8 py-4"
              text="enter the dungeon"
              fa={{ icon: "fa-play", fixedWidth: true }}
              onClick={start}
            />
          </div>
        </Show>
        <Show when={phase() === "over"}>
          <div class="absolute inset-0 z-3 grid content-center justify-items-center gap-6 bg-bg/90 p-6">
            <p class="m-0 text-2xl text-text">the {foe().name} got you</p>
            <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
              <Stat big label="score" value={view()?.score ?? 0} />
              <Stat label="floor" value={view()?.floor ?? 1} />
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

      <Show when={phase() !== "playing"}>
        <section class="mx-auto grid w-full max-w-3xl gap-3 text-sub">
          <h2 class="m-0 text-xl text-text">how to play</h2>
          <ol class="m-0 grid list-decimal gap-2 pl-6">
            <li>
              The monster hits you each time the grey bar fills. Beat it before
              your health runs out.
            </li>
            <li>
              Strike is a short word for small damage. Smash is a long word for
              big damage. Heal gives 8 health back.
            </li>
            <li>
              Moves without a typo build a combo, up to +5 damage. A typo breaks
              it and brings the next hit closer.
            </li>
            <li>
              Each monster you beat takes you a floor down and rests you a
              little. Every fifth floor has a boss.
            </li>
          </ol>
        </section>
      </Show>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Space" /> drops the word · <Kbd hotkey={getRestartKey()} />{" "}
        new game
      </span>
    </div>
  );
}
