import {
  BOMB_ALPHABET,
  BombGame,
  BombRefusal,
  BombResult,
} from "@monkeytype/util/bomb";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { getBombBest, saveBombBest } from "../../../play/bomb-best";
import { loadDictionary } from "../../../play/dictionary";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type Words = { dictionary: Set<string>; common: string[] };

type View = {
  fragment: string;
  typed: string;
  lives: number;
  round: number;
  score: number;
  collected: string[];
  fuse: number;
};

const refusals: Record<BombRefusal, (fragment: string) => string> = {
  letters: (fragment) => `it needs "${fragment}" in it`,
  used: () => "already used",
  unknown: () => "not a word I know",
};

async function loadWords(): Promise<Words> {
  const { all, common } = await loadDictionary();
  return { common, dictionary: all };
}

export function BombPage(): JSXElement {
  const audio = new NitroAudio();
  const [words, setWords] = createSignal<Words>();
  const [failed, setFailed] = createSignal(false);
  const [view, setView] = createSignal<View>();
  const [phase, setPhase] = createSignal<"ready" | "playing" | "over">("ready");
  const [note, setNote] = createSignal("");
  const [soundOn, setSoundOn] = createSignal(true);
  const [best, setBest] = createSignal(getBombBest());
  const [newBest, setNewBest] = createSignal(false);
  let game: BombGame | undefined;
  let startedAt = 0;
  let frame = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number => performance.now() - startedAt;

  const publish = (): void => {
    if (game === undefined) return;
    setView({
      fragment: game.fragment,
      typed: game.typed,
      lives: game.lives,
      round: game.round,
      score: game.score,
      collected: [...game.collected],
      fuse: game.fuse(elapsed()),
    });
  };

  const finish = (): void => {
    if (game === undefined) return;
    setPhase("over");
    cancelAnimationFrame(frame);
    setFocusMode(false);
    setNewBest(saveBombBest(game.score));
    setBest(getBombBest());
  };

  const react = (result: BombResult | null): void => {
    if (result === null) return;
    if (result === "boom") {
      sound("crash");
      setNote("boom! a life lost");
    } else if (result === "life") {
      sound("finish");
      setNote("whole alphabet: one life back");
    } else if (result === "defused") {
      sound("boost");
      setNote("");
    } else {
      sound("typo");
      setNote(refusals[result](game?.fragment ?? ""));
    }
    publish();
    if (game?.over === true) finish();
  };

  const loop = (): void => {
    if (phase() !== "playing") return;
    react(game?.advanceTo(elapsed()) ?? null);
    if (phase() !== "playing") return;
    publish();
    frame = requestAnimationFrame(loop);
  };

  const start = (): void => {
    const lists = words();
    if (lists === undefined) return;
    cancelAnimationFrame(frame);
    startedAt = performance.now();
    game = new BombGame(Math.floor(Math.random() * 2 ** 31), lists);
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
      react(game.submit(elapsed()));
    } else if (event.key === "Backspace") {
      event.preventDefault();
      game.erase();
      publish();
    } else if (/^[a-z]$/i.test(event.key)) {
      event.preventDefault();
      react(game.press(elapsed(), event.key.toLowerCase()));
      publish();
    }
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    loadWords().then(setWords, () => setFailed(true));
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
        <span class="flex gap-2 text-2xl text-error" aria-label="lives">
          <For each={Array.from({ length: view()?.lives ?? 2 })}>
            {() => <Fa icon="fa-heart" />}
          </For>
        </span>
        <span class="text-sub">best {best()}</span>
      </div>

      <div
        class="relative mx-auto grid h-[46svh] min-h-80 w-full max-w-3xl content-center justify-items-center gap-6 overflow-hidden rounded-double bg-sub-alt p-6"
        role="application"
        aria-label="Word Bomb"
      >
        <Show when={phase() === "playing"}>
          <div
            class={cn(
              "flex size-40 items-center justify-center rounded-full bg-bg text-5xl ring-4",
              (view()?.fuse ?? 1) < 0.35
                ? "animate-pulse text-error ring-error"
                : "text-text ring-sub",
            )}
          >
            {view()?.fragment}
          </div>
          <div class="h-2 w-64 rounded-full bg-bg">
            <div
              class={cn(
                "h-full rounded-full",
                (view()?.fuse ?? 1) < 0.35 ? "bg-error" : "bg-main",
              )}
              style={{ width: `${(view()?.fuse ?? 1) * 100}%` }}
            ></div>
          </div>
          <div class="min-h-10 text-3xl tracking-wider text-text">
            {view()?.typed}
            <span class="animate-pulse text-main">_</span>
          </div>
          <div class="min-h-6 text-sub">{note()}</div>
        </Show>

        <Show when={phase() === "ready"}>
          <p class="m-0 text-center text-xl text-text">
            type a word with the bomb&apos;s letters in it, before it blows
          </p>
          <Show
            when={words()}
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
            <Stat label="words" value={view()?.round ?? 0} />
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

      {/* letters still to use for a life back */}
      <div class="mx-auto flex w-full max-w-3xl flex-wrap justify-center gap-1">
        <For each={BOMB_ALPHABET.split("")}>
          {(letter) => (
            <span
              class={cn(
                "rounded px-2 py-1 text-em-sm",
                view()?.collected.includes(letter)
                  ? "bg-main text-bg"
                  : "bg-sub-alt text-sub",
              )}
            >
              {letter}
            </span>
          )}
        </For>
      </div>

      <Show when={phase() !== "playing"}>
        <section class="mx-auto grid w-full max-w-3xl gap-3 text-sub">
          <h2 class="m-0 text-xl text-text">how to play</h2>
          <ol class="m-0 grid list-decimal gap-2 pl-6">
            <li>
              The bomb shows a few letters, such as{" "}
              <span class="text-main">th</span>.
            </li>
            <li>
              Type any English word that has them together, such as{" "}
              <span class="text-main">other</span>, then press{" "}
              <Kbd hotkey="Enter" /> or <Kbd hotkey="Space" />.
            </li>
            <li>Each word works once. A refused word costs you only time.</li>
            <li>
              The fuse gets shorter every round. You have two lives; use every
              letter above to win one back.
            </li>
            <li>Longer words and quicker answers score more.</li>
          </ol>
        </section>
      </Show>
      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey={getRestartKey()} /> new game
      </span>
    </div>
  );
}
