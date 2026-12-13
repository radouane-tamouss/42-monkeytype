import "./attack-motion.css";
import {
  createMemo,
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
  untrack,
} from "solid-js";
import { createStore, reconcile } from "solid-js/store";

import { submitAttackResult } from "../../../ape/attack";
import { AttackAudio } from "../../../play/attack/audio";
import {
  getAttackBest,
  saveAttackBestIfBetter,
} from "../../../play/attack/bests";
import { type AttackDifficulty } from "../../../play/attack/config";
import {
  AttackEngine,
  createAttackWordPicker,
  createLetterPicker,
  filterAttackWords,
  filterWordsOfLength,
  type AttackFx,
  toAttackRun,
  type AttackSnapshot,
} from "../../../play/attack/engine";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { toLeaderboardSearch } from "../../../states/leaderboard-selection";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { getLanguage } from "../../../utils/json-data";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { ConfigGroup } from "./ConfigGroup";
import { Ship } from "./Ship";
import { Stat } from "./Stat";

type Impact = {
  id: number;
  targetId: number;
  x: number;
  y: number;
  destroy: boolean;
};

const SHOT_DURATION_MS = 110;
const EXPLOSION_DURATION_MS = 640;
const debris = [
  { angle: 8, reach: 66, delay: 16, size: 7 },
  { angle: 43, reach: 43, delay: 24, size: 4 },
  { angle: 87, reach: 53, delay: 0, size: 6 },
  { angle: 134, reach: 31, delay: 12, size: 3 },
  { angle: 173, reach: 58, delay: 26, size: 5 },
  { angle: 213, reach: 42, delay: 4, size: 3 },
  { angle: 252, reach: 65, delay: 20, size: 6 },
  { angle: 297, reach: 48, delay: 10, size: 4 },
  { angle: 331, reach: 55, delay: 29, size: 3 },
];

let fxSeq = 1;

function fieldX(progress: number): number {
  return 88 - progress * 72;
}

function fieldY(lane: number, progress: number): number {
  return lane + (50 - lane) * progress * progress;
}

export function AttackPage(): JSXElement {
  const engine = new AttackEngine();
  const audio = new AttackAudio();
  const [soundOn, setSoundOn] = createSignal(true);

  const toggleSound = (): void => {
    if (setSoundOn((enabled) => !enabled)) audio.enable();
  };
  const [store, setStore] = createStore<AttackSnapshot>(engine.getSnapshot());
  const [getLoading, setLoading] = createSignal(false);
  const [getLoadError, setLoadError] = createSignal<string | null>(null);
  const [getNewBest, setNewBest] = createSignal(false);
  const [getMenuDifficulty, setMenuDifficulty] =
    createSignal<AttackDifficulty>("normal");
  const [getShots, setShots] = createSignal<Impact[]>([]);
  const [getBursts, setBursts] = createSignal<Impact[]>([]);
  const [getFeedback, setFeedback] = createSignal<"miss" | "breach" | null>(
    null,
  );
  const [getFocused, setFocused] = createSignal(false);
  const [getBoardRank, setBoardRank] = createSignal<number | null>(null);
  const timers = new Set<number>();
  const hulls = new Map<number, HTMLElement>();
  const recoil = new WeakMap<HTMLElement, Animation>();
  let feedbackTimer = 0;
  let disposed = false;

  const after = (ms: number, callback: () => void): number => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      callback();
    }, ms);
    timers.add(timer);
    return timer;
  };

  const resetFx = (): void => {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
    setShots([]);
    setBursts([]);
    setFeedback(null);
  };

  let rafId = 0;
  let lastTs = 0;
  let playing = false;
  let inputRef: HTMLInputElement | undefined;

  const publish = (): void => {
    setStore(reconcile(engine.getSnapshot()));
  };

  const applyFx = (fx: AttackFx[]): void => {
    for (const event of fx) {
      if (event.kind === "hit" || event.kind === "destroy") {
        const destroy = event.kind === "destroy";
        if (soundOn()) audio.play("shot");
        const id = fxSeq++;
        const impact = {
          id,
          targetId: event.targetId,
          x: event.x,
          y: event.y,
          destroy,
        };
        setShots((shots) => [...shots, impact]);
        after(SHOT_DURATION_MS, () => {
          setShots((shots) => shots.filter((shot) => shot.id !== id));
          const target = engine
            .getSnapshot()
            .targets.find((item) => item.id === impact.targetId);
          if (!destroy && target === undefined) return;
          setBursts((bursts) => [
            ...bursts,
            target === undefined
              ? impact
              : { ...impact, x: target.x, y: target.y },
          ]);
          const hull = hulls.get(impact.targetId);
          if (
            hull !== undefined &&
            !matchMedia("(prefers-reduced-motion: reduce)").matches
          ) {
            recoil.get(hull)?.cancel();
            recoil.set(
              hull,
              hull.animate(
                [
                  { translate: "0", rotate: "0deg", easing: "ease-out" },
                  {
                    translate: "5px",
                    rotate: "-3deg",
                    offset: 0.19,
                    easing: "ease-out",
                  },
                  { translate: "0", rotate: "0deg" },
                ],
                { duration: 155 },
              ),
            );
          }
          if (untrack(soundOn)) audio.play(destroy ? "destroy" : "impact");
          after(destroy ? EXPLOSION_DURATION_MS : 260, () =>
            setBursts((bursts) => bursts.filter((burst) => burst.id !== id)),
          );
        });
      } else if (event.kind === "launch") {
        if (soundOn()) audio.play("shot");
      } else if (event.kind === "miss" || event.kind === "breach") {
        if (soundOn()) audio.play(event.kind);
        window.clearTimeout(feedbackTimer);
        timers.delete(feedbackTimer);
        setFeedback(event.kind);
        feedbackTimer = after(350, () => setFeedback(null));
      }
    }
  };

  const stopLoop = (): void => {
    playing = false;
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const loop = (ts: number): void => {
    if (!playing) return;
    if (lastTs === 0) lastTs = ts;
    const dt = ts - lastTs;
    lastTs = ts;
    if (getFocused() && !document.hidden) engine.tick(dt);
    applyFx(engine.drainFx());
    publish();
    if (engine.getSnapshot().phase === "over") {
      stopLoop();
      setFocusMode(false);
      const final = engine.getSnapshot();
      const saved = saveAttackBestIfBetter(final.difficulty, {
        score: final.score,
        wave: final.wave,
      });
      setNewBest(saved !== null);
      setBoardRank(null);
      void submitAttackResult(toAttackRun(final)).then((rank) => {
        if (disposed) return;
        setBoardRank(rank);
      });
      return;
    }
    rafId = requestAnimationFrame(loop);
  };

  const startLoop = (): void => {
    stopLoop();
    playing = true;
    lastTs = 0;
    rafId = requestAnimationFrame(loop);
  };

  const startGame = async (difficulty: AttackDifficulty): Promise<void> => {
    if (soundOn()) audio.enable();
    setLoadError(null);
    setNewBest(false);
    resetFx();
    setLoading(true);
    try {
      const lang = await getLanguage("english");
      if (disposed) return;
      const pool = filterAttackWords(lang.words, difficulty);
      if (pool.length < 10) {
        throw new Error("Not enough words for this difficulty.");
      }
      const shuttles = filterWordsOfLength(lang.words, 2);
      engine.start(
        difficulty,
        createAttackWordPicker(pool),
        createAttackWordPicker(
          shuttles.length > 0 ? shuttles : ["go", "to", "be"],
        ),
        createLetterPicker(),
      );
      publish();
      startLoop();
      setFocusMode(true);
      inputRef?.focus();
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Failed to start Attack.");
      stopLoop();
    } finally {
      setLoading(false);
    }
  };

  const backToMenu = (): void => {
    stopLoop();
    setNewBest(false);
    resetFx();
    setFocusMode(false);
    engine.goToMenu();
    publish();
    inputRef?.focus();
  };

  const startIfIdle = (): void => {
    if (store.phase !== "menu" || getLoading()) return;
    void startGame(getMenuDifficulty());
  };

  const onInput = (
    e: InputEvent & { currentTarget: HTMLInputElement },
  ): void => {
    const key = e.currentTarget.value;
    e.currentTarget.value = "";
    if (e.inputType !== "insertText") return;
    if (store.phase === "menu") {
      startIfIdle();
      return;
    }
    if (!engine.handleKey(key)) return;
    setFocusMode(true);
    applyFx(engine.drainFx());
    publish();
  };

  // like the typing test: leaving before typing anything brings new words
  let leftUntouched = false;

  const onBlur = (event: FocusEvent): void => {
    setFocused(false);
    // a button on the page taking the focus isn't leaving the game
    leftUntouched =
      event.relatedTarget === null &&
      store.phase === "playing" &&
      store.totalKeypresses === 0;
  };

  const onFocus = (): void => {
    setFocused(true);
    if (!leftUntouched) return;
    leftUntouched = false;
    if (store.phase === "playing" && !getLoading()) {
      void startGame(store.difficulty);
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (store.phase === "over" && isRestartKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      void startGame(store.difficulty);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      inputRef?.blur();
    } else if (event.key === "Enter") {
      startIfIdle();
    }
  };

  onMount(() => inputRef?.focus());

  onCleanup(() => {
    disposed = true;
    audio.close();
    stopLoop();
    resetFx();
    setFocusMode(false);
  });

  const accuracy = createMemo((): string => {
    if (store.totalKeypresses === 0) return "—";
    return `${Math.round((store.correctChars / store.totalKeypresses) * 100)}%`;
  });

  const wpm = (): number =>
    store.elapsedMs === 0
      ? 0
      : Math.round((store.correctChars / 5) * (60_000 / store.elapsedMs));

  const best = (): ReturnType<typeof getAttackBest> =>
    getAttackBest(getMenuDifficulty());

  const selectDifficulty = (difficulty: AttackDifficulty): void => {
    setMenuDifficulty(difficulty);
    backToMenu();
  };

  return (
    <div class="content-grid grid content-start gap-6">
      <ConfigBar game="attack">
        <ConfigGroup
          label="Difficulty"
          options={["easy", "normal", "expert"] as const}
          value={getMenuDifficulty()}
          onSelect={selectDifficulty}
        />
        <div class="flex rounded bg-sub-alt px-2">
          <Button
            variant="text"
            class="px-2 py-3"
            text="sound"
            active={soundOn()}
            fa={{
              icon: soundOn() ? "fa-volume-up" : "fa-volume-mute",
              fixedWidth: true,
            }}
            onClick={() => {
              toggleSound();
              inputRef?.focus();
            }}
          />
          <Button
            variant="text"
            class="px-2 py-3"
            to="/leaderboards"
            search={toLeaderboardSearch({
              type: "attack",
              difficulty: getMenuDifficulty(),
              friendsOnly: false,
              previous: false,
            })}
            text="leaderboard"
            fa={{ icon: "fa-crown", fixedWidth: true }}
          />
        </div>
      </ConfigBar>

      <Show when={store.phase !== "over"}>
        <div>
          <div class="flex min-h-9 items-baseline gap-6 text-2xl tabular-nums">
            <Show when={store.phase === "playing"}>
              <span class="text-main">{store.score}</span>
              <span class="text-sub">wave {store.wave}</span>
              <Show when={store.combo > 1}>
                <span class="text-sub">x{store.combo}</span>
              </Show>
              <span
                class="ml-auto flex gap-2 text-base text-main"
                role="img"
                aria-label={`${store.lives} lives`}
              >
                <For each={Array.from({ length: store.lives })}>
                  {() => <Fa icon="fa-heart" fixedWidth={true} />}
                </For>
              </span>
            </Show>
          </div>
          <div
            class="relative isolate h-[clamp(18rem,50svh,34rem)] overflow-hidden"
            data-attack-arena
            onMouseDown={(event) => {
              event.preventDefault();
              inputRef?.focus();
            }}
          >
            <div
              class={cn(
                "relative h-full transition-[filter,opacity] duration-250",
                {
                  "opacity-25 blur-xs":
                    store.phase === "playing" && !getFocused(),
                },
              )}
            >
              <Ship
                kind="player"
                class="absolute top-1/2 left-[8%] w-14 -translate-x-1/2 -translate-y-1/2 text-main sm:w-20"
              />
              <svg
                class="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <For each={getShots()}>
                  {(shot) => {
                    const target = () =>
                      store.targets.find((item) => item.id === shot.targetId) ??
                      shot;
                    return (
                      <line
                        x1="8%"
                        y1="50%"
                        x2={`${fieldX(target().y)}%`}
                        y2={`${fieldY(target().x, target().y)}%`}
                        pathLength={1}
                        class={cn(
                          "attack-shot stroke-main [stroke-linecap:round]",
                          shot.destroy
                            ? "stroke-4 opacity-90"
                            : "stroke-2 opacity-90",
                        )}
                      ></line>
                    );
                  }}
                </For>
              </svg>

              <For each={getBursts()}>
                {(b) => (
                  <div
                    class="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                    style={{
                      left: `${fieldX(b.y)}%`,
                      top: `${fieldY(b.x, b.y)}%`,
                    }}
                  >
                    <Show
                      when={b.destroy}
                      fallback={
                        <div class="attack-impact size-3 rounded-full border-2 border-main bg-main"></div>
                      }
                    >
                      <div class="attack-explosion size-8 rounded-full bg-main"></div>
                      <div class="attack-shockwave absolute inset-0 rounded-full border border-main"></div>
                      <div class="attack-smoke absolute inset-0 rounded-full bg-sub"></div>
                      <For each={debris}>
                        {(fragment) => (
                          <span
                            class="absolute inset-1/2"
                            style={{ rotate: `${fragment.angle}deg` }}
                          >
                            <span
                              class="attack-debris absolute bg-main"
                              style={{
                                "--reach": `${fragment.reach}px`,
                                width: `${fragment.size * 1.8}px`,
                                height: `${fragment.size}px`,
                                "animation-delay": `${fragment.delay}ms`,
                              }}
                            ></span>
                          </span>
                        )}
                      </For>
                    </Show>
                  </div>
                )}
              </For>

              <For each={store.targets}>
                {(t) => {
                  const locked = (): boolean => store.lockedId === t.id;
                  const id = t.id;
                  onCleanup(() => {
                    const hull = hulls.get(id);
                    if (hull !== undefined) recoil.get(hull)?.cancel();
                    hulls.delete(id);
                  });
                  return (
                    <div
                      class={cn(
                        "pointer-events-none absolute inset-x-0",
                        locked() && "z-2",
                      )}
                      style={{
                        top: `${fieldY(t.x, t.y)}%`,
                      }}
                    >
                      <span
                        class={cn(
                          "absolute block -translate-x-1/2 -translate-y-1/2",
                          t.kind === "drone" && "w-6",
                          t.kind === "shuttle" && "w-8",
                          t.kind === "scout" && "w-10",
                          t.kind === "fighter" && "w-12",
                          t.kind === "launcher" && "w-14",
                          t.kind === "carrier" && "w-20",
                          locked() ? "text-main" : "text-sub",
                        )}
                        style={{ left: `${fieldX(t.y)}%` }}
                      >
                        <span
                          class="block"
                          ref={(el) => {
                            hulls.set(id, el);
                          }}
                        >
                          <Ship kind={t.kind} />
                        </span>
                      </span>
                      <span
                        class="absolute top-5 inline-flex w-max -translate-x-1/2 rounded bg-bg px-1 text-xl leading-tight sm:text-2xl"
                        style={{
                          left: `clamp(4.75rem, ${fieldX(t.y)}%, 100% - 4.75rem)`,
                        }}
                        data-attack-word
                      >
                        <For each={t.word.split("")}>
                          {(ch, i) => (
                            <span
                              class={cn(
                                "border-b-2 border-transparent",
                                i() < t.matched ? "text-text" : "text-sub",
                                locked() && i() === t.matched && "border-caret",
                              )}
                            >
                              {ch}
                            </span>
                          )}
                        </For>
                      </span>
                    </div>
                  );
                }}
              </For>
            </div>
            <Show when={store.phase === "menu"}>
              <div class="pointer-events-none absolute inset-0 grid content-center justify-items-center gap-2 text-center">
                <span class="text-text">
                  {getLoading() ? "loading…" : "press any key to start"}
                </span>
                <span class="text-em-sm text-sub">
                  lock on with a word’s first letter, finish it to destroy the
                  ship
                </span>
                <Show when={best()}>
                  {(record) => (
                    <span class="text-em-sm text-sub tabular-nums">
                      personal best {record().score} · wave {record().wave}
                    </span>
                  )}
                </Show>
              </div>
            </Show>
            <Show when={store.phase === "playing" && store.waveBreakMs > 0}>
              <div
                class="pointer-events-none absolute inset-0 grid place-content-center text-center"
                role="status"
              >
                <span class="text-sub">next wave</span>
                <span class="text-6xl text-main tabular-nums">
                  {store.wave + 1}
                </span>
              </div>
            </Show>
            <Show when={store.phase === "playing" && !getFocused()}>
              <div class="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-text">
                <Fa icon="fa-mouse-pointer" fixedWidth={true} />
                Click here to resume
              </div>
            </Show>
            <div
              class="pointer-events-none absolute inset-x-0 top-2 text-center text-em-sm text-error"
              aria-live="polite"
            >
              {getFeedback() === "breach" ? "life lost" : ""}
            </div>
          </div>
        </div>
      </Show>

      <Show when={store.phase === "over"}>
        <header class="text-center" role="status">
          <h2 class="m-0 text-3xl text-text">Game over</h2>
          <p class="m-0 text-sub">The ships got through</p>
        </header>
        <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
          <Stat big label="score" value={store.score} />
          <Stat big label="wave" value={store.wave} />
          <Stat label="wpm" value={wpm()} />
          <Stat label="acc" value={accuracy()} />
          <Stat label="difficulty" value={store.difficulty} />
          <Show when={getBoardRank() !== null && (getBoardRank() ?? 0) > 0}>
            <Stat label="board rank" value={getBoardRank() ?? 0} />
          </Show>
        </div>
        <Show when={getNewBest()}>
          <p class="text-center text-main">
            <Fa icon="fa-crown" fixedWidth={true} /> new personal best
          </p>
        </Show>
        <div class="grid justify-items-center gap-4">
          <Button
            variant="text"
            class="px-8 py-4"
            fa={{ icon: "fa-redo-alt", fixedWidth: true }}
            balloon={{ text: "play again" }}
            dataset={{ "aria-label": "play again" }}
            disabled={getLoading()}
            onClick={() => void startGame(store.difficulty)}
          />
          <span class="text-em-xs text-sub">
            <Kbd hotkey={getRestartKey()} /> play again
          </span>
        </div>
      </Show>

      <Show when={getLoadError()}>
        {(error) => (
          <p role="alert" class="text-center text-error">
            {error()}
          </p>
        )}
      </Show>

      <Show when={store.phase === "playing"}>
        <Button
          variant="text"
          class="justify-self-center"
          text="end run"
          onClick={backToMenu}
        />
      </Show>

      <input
        ref={(el) => {
          inputRef = el;
          el.setAttribute("autocapitalize", "off");
          el.setAttribute("autocorrect", "off");
          el.spellcheck = false;
        }}
        class="sr-only"
        autocomplete="off"
        aria-label="Type approaching words"
        onFocus={onFocus}
        onBlur={onBlur}
        onInput={onInput}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
