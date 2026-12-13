import {
  ARCADE_IDS,
  ArcadeGame,
  ArcadeId,
  ArcadeResult,
} from "@monkeytype/util/arcade";
import { useParams } from "@tanstack/solid-router";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import {
  arcadeGames,
  getArcadeBest,
  saveArcadeBest,
} from "../../../play/arcade-games";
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
  prompt: string;
  visible: boolean;
  typed: string;
  /** typed as much as the answer, and it isn't right */
  wrong: boolean;
  level: number;
  lives: number;
  score: number;
  left: number;
};

export function ArcadePage(): JSXElement {
  const params = useParams({ from: "/userData/play/arcade/$game" });
  const id = (): ArcadeId | undefined =>
    ARCADE_IDS.find((it) => it === params().game);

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
      {(game) => <Arcade id={game} />}
    </Show>
  );
}

function Arcade(props: { id: ArcadeId }): JSXElement {
  // the page is made again for another game, so this never changes
  // oxlint-disable-next-line solid/reactivity
  const gameId = props.id;
  const info = arcadeGames[gameId];
  const audio = new NitroAudio();
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [note, setNote] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getArcadeBest(gameId));
  const [newBest, setNewBest] = createSignal(false);
  let game = new ArcadeGame(gameId, 1);
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number => performance.now() - startedAt;

  const publish = (): void => {
    const t = elapsed();
    setView({
      prompt: game.question.prompt,
      visible: game.visible(t),
      typed: game.typed,
      wrong: game.typed.length >= game.question.answer.length,
      level: game.level,
      lives: game.lives,
      score: game.score,
      left: game.left(t),
    });
  };

  const finish = (): void => {
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    setNewBest(saveArcadeBest(gameId, game.score));
    setBest(getArcadeBest(gameId));
  };

  const react = (result: ArcadeResult | null): void => {
    if (result === "right") {
      sound("word");
      setNote("");
    } else if (result !== null) {
      sound("crash");
      setNote(`it was "${game.missed}"`);
    }
    publish();
    if (game.over) finish();
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    const late = game.advanceTo(elapsed());
    if (late === null) publish();
    else react(late);
    if (phase() !== "playing") return;
    frame = requestAnimationFrame(loop);
  };

  const start = (): void => {
    cancelAnimationFrame(frame);
    startedAt = performance.now();
    game = new ArcadeGame(gameId, Math.floor(Math.random() * 2 ** 31));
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
    if (event.metaKey || event.ctrlKey) return;
    if (phase() === "ready" && (event.key === " " || event.key === "Enter")) {
      event.preventDefault();
      start();
      return;
    }
    if (phase() !== "playing") return;
    if (event.key === "Enter") {
      event.preventDefault();
      react(game.skip(elapsed()));
    } else if (event.key === "Backspace") {
      event.preventDefault();
      game.erase();
      publish();
    } else if (event.key.length === 1) {
      // some symbols need alt on some keyboards, so it isn't filtered out
      event.preventDefault();
      react(game.press(elapsed(), event.key));
    }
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
          {info.title} · level {view()?.level ?? 1}
        </span>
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
        aria-label={info.title}
      >
        <Show when={phase() === "playing"}>
          <div
            class={cn(
              "text-center text-4xl break-all whitespace-pre-wrap text-text",
              view()?.visible === false && "invisible",
            )}
          >
            {view()?.prompt}
          </div>
          <div
            class={cn(
              "min-h-10 text-center text-3xl whitespace-pre-wrap",
              view()?.wrong === true ? "text-error" : "text-main",
            )}
          >
            {view()?.typed}
            <span class="animate-pulse">_</span>
          </div>
          <div class="min-h-6 text-sub">{note()}</div>
        </Show>

        <Show when={phase() === "ready"}>
          <Fa icon={info.icon} class="text-6xl text-main" />
          <p class="m-0 text-center text-xl text-text">{info.rule}</p>
          <p class="m-0 text-center text-sub">
            three lives · it gets quicker and harder the further you go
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

      <div class="mx-auto h-1.5 w-full max-w-3xl rounded-full bg-sub-alt">
        <div
          class={cn(
            "h-full rounded-full",
            (view()?.left ?? 1) < 0.25 ? "bg-error" : "bg-main",
          )}
          style={{ width: `${(view()?.left ?? 1) * 100}%` }}
        ></div>
      </div>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey="Enter" /> skips, for a life ·{" "}
        <Kbd hotkey={getRestartKey()} /> new game
      </span>
    </div>
  );
}
