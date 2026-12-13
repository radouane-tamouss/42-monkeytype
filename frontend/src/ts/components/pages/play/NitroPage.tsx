import type {
  NitroStart,
  NitroRunResult,
  NitroDifficulty,
} from "@monkeytype/schemas/nitro";

import {
  NITRO_DURATION_MS,
  NITRO_HIT_CM,
  NITRO_MAX_SPEED,
  NitroKey,
  NitroRace,
} from "@monkeytype/util/nitro";
import {
  createSignal,
  For,
  Index,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import {
  beginNitroRace,
  startNitroRace,
  submitNitroRun,
} from "../../../ape/nitro";
import { isAuthenticated } from "../../../auth/state";
import { NitroAudio } from "../../../play/nitro/audio";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { ConfigGroup } from "./ConfigGroup";
import { RearCar } from "./RearCar";
import {
  BEHIND_CM,
  CONTACT_DEPTH,
  PLAYER_DEPTH,
  VIEW_CM,
  depthOf,
  roadX,
  roadY,
} from "./road";
import { RoadScene } from "./RoadScene";
import { Stat } from "./Stat";

const CRASH_SHOW_MS = 700;
const TYPO_SHOW_MS = 250;
const COUNT_MS = 700;
/** Where on the road the current word sits, then the next ones up the road. */
const WORD_DEPTHS = [0.5, 0.4, 0.32, 0.26];
const lanes = [0, 1, 2];

/** Words scale with the picture's width, so they never outgrow their lane. */
function wordSize(depth: number): string {
  const rem = 0.45 + depth * 2;
  // the smaller of the two, as a wide screen makes the picture flatter
  return `clamp(0.55rem, min(${rem * 2.48}cqw, ${rem * 3.97}cqh), ${rem * 1.25}rem)`;
}

type CarView = { lane: number; rel: number };

type View = {
  timeMs: number;
  posCm: number;
  distanceM: number;
  speedKmh: number;
  lane: number;
  /** the word to type in each lane, then the ones coming next */
  words: string[];
  upcoming: string[][];
  /** lane of the word being typed, or -1 */
  target: number;
  wordsDone: number;
  typed: number;
  charges: number;
  combo: number;
  jumping: boolean;
  /** ms since the last crash, and the lane it happened in */
  crashAgo: number;
  crashLane: number;
  typoAgo: number;
  nearMissAgo: number;
  /** 0 to 1 */
  speedRatio: number;
  cars: CarView[];
  /** lanes with a car about to arrive */
  danger: boolean[];
};

function view(race: NitroRace): View {
  const danger = [false, false, false];
  for (const car of race.carsAhead(NITRO_HIT_CM + race.speedCmS * 1.6)) {
    danger[car.lane] = true;
  }
  return {
    timeMs: race.timeMs,
    posCm: race.posCm,
    distanceM: race.distanceM,
    speedKmh: Math.round(race.speedCmS * 0.036),
    lane: race.lane,
    words: [...race.words],
    upcoming: race.upcoming.map((queue) => [...queue]),
    target: race.target,
    wordsDone: race.wordsDone,
    typed: race.typed,
    charges: race.charges,
    combo: race.combo,
    jumping: race.jumping,
    crashAgo: race.timeMs - race.lastCrashMs,
    crashLane: race.lastCrashLane,
    typoAgo: race.timeMs - race.lastTypoMs,
    nearMissAgo: race.timeMs - race.lastNearMissMs,
    speedRatio: race.speedCmS / NITRO_MAX_SPEED,
    cars: race
      .nearbyCars(VIEW_CM, BEHIND_CM)
      .filter((car) => car.hit !== true)
      .map((car) => ({ lane: car.lane, rel: car.posCm - race.posCm })),
    danger,
  };
}

type Phase = "ready" | "countdown" | "racing" | "finished";

export function NitroPage(): JSXElement {
  const [phase, setPhase] = createSignal<Phase>("ready");
  const [count, setCount] = createSignal(3);
  const [daily, setDaily] = createSignal<NitroStart | null>(null);
  const [race, setRace] = createSignal<NitroRace>();
  const [state, setState] = createSignal<View>();
  const [result, setResult] = createSignal<NitroRunResult | null>(null);
  const [failed, setFailed] = createSignal(false);
  const [soundOn, setSoundOn] = createSignal(true);
  const [difficulty, setDifficulty] = createSignal<NitroDifficulty>("normal");
  const audio = new NitroAudio();
  let keys: NitroKey[] = [];
  let startedAt = 0;
  let frame = 0;
  let round = 0;
  let crashesHeard = 0;
  let nearMissesHeard = 0;
  let countTimer = 0;

  const sound = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (soundOn()) audio.play(name);
  };

  const elapsed = (): number =>
    Math.max(0, Math.floor(performance.now() - startedAt));

  const finish = async (current: NitroRace): Promise<void> => {
    cancelAnimationFrame(frame);
    setPhase("finished");
    setFocusMode(false);
    setState(view(current));
    audio.stopEngine();
    sound("finish");
    const id = round;
    const saved = await submitNitroRun({ keys });
    if (id !== round) return;
    setResult(saved);
    setFailed(saved === null && isAuthenticated());
  };

  const loop = (): void => {
    const current = race();
    const today = daily();
    if (current === undefined || today === null) return;
    current.advanceTo(elapsed());
    if (current.crashes > crashesHeard) {
      crashesHeard = current.crashes;
      sound("crash");
    }
    if (current.nearMisses > nearMissesHeard) {
      nearMissesHeard = current.nearMisses;
      sound("boost");
    }
    if (soundOn()) audio.setEngine(current.speedCmS / NITRO_MAX_SPEED);
    setState(view(current));
    if (current.finished) {
      void finish(current);
      return;
    }
    frame = requestAnimationFrame(loop);
  };

  const go = (): void => {
    startedAt = performance.now();
    setPhase("racing");
    sound("go");
    frame = requestAnimationFrame(loop);
  };

  /** 3, 2, 1, go: keys pressed before the start count for nothing. */
  const countdown = (): void => {
    setPhase("countdown");
    setFocusMode(true);
    setCount(3);
    sound("tick");
    const id = round;
    const next = (): void => {
      if (id !== round) return;
      if (count() === 1) {
        go();
        return;
      }
      setCount(count() - 1);
      sound("tick");
      countTimer = window.setTimeout(next, COUNT_MS);
    };
    countTimer = window.setTimeout(next, COUNT_MS);
  };

  /** Sets up a new race: its own seed, so the words and traffic are new. */
  const reset = async (): Promise<void> => {
    const id = ++round;
    cancelAnimationFrame(frame);
    window.clearTimeout(countTimer);
    setFocusMode(false);
    setPhase("ready");
    setResult(null);
    setFailed(false);
    keys = [];
    crashesHeard = 0;
    nearMissesHeard = 0;
    audio.stopEngine();
    // a guest's road is made here, and isn't ranked
    const today = isAuthenticated()
      ? await startNitroRace(difficulty())
      : {
          day: "",
          difficulty: difficulty(),
          seed: Math.floor(Math.random() * 2 ** 31),
          bestM: null,
        };
    if (id !== round) return;
    setDaily(today);
    if (today === null) {
      setFailed(true);
      return;
    }
    const next = new NitroRace(today.seed, today.difficulty);
    setRace(next);
    setState(view(next));
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isRestartKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      void reset();
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const current = race();
    if (current === undefined || daily() === null) return;
    const key = event.key === "Backspace" ? "\b" : event.key.toLowerCase();
    if (key !== " " && key !== "\b" && !/^[a-z]$/.test(key)) return;
    if (
      phase() !== "ready" &&
      phase() !== "countdown" &&
      phase() !== "racing"
    ) {
      return;
    }
    event.preventDefault();

    if (phase() === "ready") {
      void beginNitroRace();
      if (soundOn()) audio.enable();
      countdown();
      return;
    }
    if (phase() !== "racing") return;

    const before = {
      words: current.wordsDone,
      typos: current.typos,
      charges: current.charges,
    };
    const t = Math.min(elapsed(), NITRO_DURATION_MS - 1);
    keys.push({ t, c: key });
    current.press(t, key);
    if (current.charges < before.charges) sound("jump");
    else if (current.wordsDone > before.words) sound("word");
    else if (current.typos > before.typos) sound("typo");
    setState(view(current));
  };

  onMount(() => {
    window.addEventListener("keydown", onKeyDown, true);
    void reset();
  });
  onCleanup(() => {
    round++;
    cancelAnimationFrame(frame);
    window.clearTimeout(countTimer);
    setFocusMode(false);
    window.removeEventListener("keydown", onKeyDown, true);
    audio.close();
  });

  const crashAgo = (): number => state()?.crashAgo ?? 100_000;
  const crashing = (): boolean => crashAgo() < CRASH_SHOW_MS;
  const typoing = (): boolean => (state()?.typoAgo ?? 100_000) < TYPO_SHOW_MS;
  /** a wobble that dies down after a crash */
  const shake = (): number =>
    crashing()
      ? Math.sin(crashAgo() / 28) * 10 * (1 - crashAgo() / CRASH_SHOW_MS)
      : 0;
  /** the car you hit tumbles off the road to the side */
  const flung = (): number => crashAgo() / CRASH_SHOW_MS;
  const side = (): number => ((state()?.crashLane ?? 1) <= 1 ? -1 : 1);
  const secondsLeft = (): number =>
    Math.max(0, Math.ceil((NITRO_DURATION_MS - (state()?.timeMs ?? 0)) / 1000));
  const posCm = (): number => state()?.posCm ?? 0;
  const speedRatio = (): number => state()?.speedRatio ?? 0;
  /** the faster you go, the more the picture trembles */
  const rumble = (): number =>
    phase() === "racing"
      ? Math.sin((state()?.timeMs ?? 0) / 11) * speedRatio() ** 2 * 1.6
      : 0;
  const nearMissing = (): boolean => (state()?.nearMissAgo ?? 100_000) < 800;

  return (
    <div class="content-grid grid content-start gap-8">
      <ConfigBar>
        <ConfigGroup
          label="Difficulty"
          options={["easy", "normal", "hard"] as const}
          value={difficulty()}
          onSelect={(value) => {
            setDifficulty(value);
            void reset();
          }}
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
              if (soundOn()) audio.stopEngine();
              else audio.enable();
              setSoundOn(!soundOn());
            }}
          />
          <Button
            variant="text"
            class="px-2 py-3"
            to="/leaderboards/games"
            search={{ game: "nitro", level: difficulty() }}
            text="leaderboard"
            fa={{ icon: "fa-crown", fixedWidth: true }}
          />
        </div>
      </ConfigBar>

      <div class="flex items-baseline justify-center gap-6 text-2xl tabular-nums">
        <Show
          when={phase() === "racing" || phase() === "finished"}
          fallback={
            <span class="text-base text-sub">
              type a word to change lane · space to nitro over a car · backspace
              drops a word
              <Show when={daily()?.bestM}>
                {(best) => <> · your best today {best()} m</>}
              </Show>
            </span>
          }
        >
          <span class="text-main" aria-live="off">
            {secondsLeft()}s
          </span>
          <span class="text-text">{state()?.distanceM ?? 0} m</span>
          <span class="text-sub">{state()?.speedKmh ?? 0} km/h</span>
        </Show>
      </div>

      <section aria-label="Road" class="grid gap-2">
        <div
          class="[container-type:size] relative aspect-16/10 max-h-[62svh] w-full overflow-hidden rounded-double bg-bg ring-2 ring-sub/50"
          style={{
            transform: `translate(${shake() * 1.5}px, ${shake() * 0.6 + rumble()}px)`,
          }}
        >
          <RoadScene
            posCm={posCm()}
            speedRatio={speedRatio()}
            lanes={3}
            tint={(lane) =>
              state()?.danger[lane] === true
                ? "danger"
                : state()?.lane === lane
                  ? "active"
                  : undefined
            }
          />
          <Index each={lanes}>
            {(lane) => (
              <For
                each={[
                  state()?.words[lane()] ?? "",
                  ...(state()?.upcoming[lane()] ?? []),
                ].slice(0, WORD_DEPTHS.length)}
              >
                {(word, slot) => (
                  <span
                    data-lane={lane()}
                    data-slot={slot()}
                    class={cn(
                      "absolute -translate-x-1/2 -translate-y-1/2 rounded-lg bg-bg/80 px-2.5 py-0.5 leading-tight font-bold whitespace-nowrap text-text/80 [text-shadow:0_1px_3px_var(--bg-color)]",
                      {
                        "bg-bg text-text": slot() === 0,
                        "ring-2 ring-main":
                          slot() === 0 && state()?.lane === lane(),
                        "ring-2 ring-error":
                          slot() === 0 && state()?.danger[lane()] === true,
                        "bg-error/50": slot() === 0 && typoing(),
                      },
                    )}
                    style={{
                      left: `${roadX(WORD_DEPTHS[slot()] ?? 0, lane())}%`,
                      top: `${roadY(WORD_DEPTHS[slot()] ?? 0)}%`,
                      "font-size": wordSize(WORD_DEPTHS[slot()] ?? 0),
                      opacity: slot() === 0 ? 1 : 0.9 - slot() * 0.15,
                    }}
                  >
                    <Show
                      when={slot() === 0 && state()?.target === lane()}
                      fallback={word}
                    >
                      <span class="text-main underline decoration-2 underline-offset-4">
                        {word.slice(0, state()?.typed)}
                      </span>
                      <span class="text-text">
                        {word.slice(state()?.typed)}
                      </span>
                    </Show>
                  </span>
                )}
              </For>
            )}
          </Index>
          <Index each={[...(state()?.cars ?? [])].reverse()}>
            {(car) => (
              <RearCar
                class="text-error"
                x={roadX(depthOf(car().rel), car().lane)}
                y={roadY(depthOf(car().rel))}
                scale={depthOf(car().rel)}
              />
            )}
          </Index>
          <Show when={crashing() && (state()?.crashLane ?? -1) >= 0}>
            <RearCar
              class="text-error"
              x={
                roadX(CONTACT_DEPTH, state()?.crashLane ?? 1) +
                side() * flung() * 45
              }
              y={roadY(CONTACT_DEPTH) - Math.sin(flung() * Math.PI) * 14}
              scale={CONTACT_DEPTH}
              spin={side() * flung() * 540}
              fade={1 - flung()}
            />
          </Show>
          <RearCar
            class="text-main"
            x={roadX(PLAYER_DEPTH, state()?.lane ?? 1)}
            y={roadY(PLAYER_DEPTH)}
            scale={PLAYER_DEPTH}
            lift={state()?.jumping ? 14 : 0}
            spin={shake()}
            smooth
          />
          <Show when={crashing()}>
            <div
              class="pointer-events-none absolute inset-0 bg-error"
              style={{ opacity: `${0.5 * (1 - crashAgo() / CRASH_SHOW_MS)}` }}
            ></div>
            <span class="pointer-events-none absolute top-[38%] left-1/2 -translate-x-1/2 text-4xl text-error [text-shadow:0_0_12px_var(--bg-color)] sm:text-6xl">
              crash!
            </span>
          </Show>
          <Show when={nearMissing()}>
            <span class="pointer-events-none absolute top-[30%] left-1/2 -translate-x-1/2 text-2xl text-main [text-shadow:0_0_10px_var(--bg-color)] sm:text-4xl">
              near miss! +speed
            </span>
          </Show>
          <Show when={phase() === "countdown"}>
            <div class="pointer-events-none absolute inset-0 grid place-items-center bg-bg/40">
              <span class="text-6xl text-main sm:text-8xl">{count()}</span>
            </div>
          </Show>
          <Show when={phase() === "ready"}>
            <div class="pointer-events-none absolute inset-0 grid place-items-center bg-bg/50">
              <span class="text-2xl text-text sm:text-4xl">
                press any key to start
              </span>
            </div>
          </Show>
        </div>
        <div
          class="mx-auto h-2 w-full max-w-md overflow-hidden rounded bg-sub-alt"
          role="progressbar"
          aria-label="Speed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(speedRatio() * 100)}
        >
          <div
            class={cn("h-full rounded bg-main", {
              "bg-error": speedRatio() > 0.85,
            })}
            style={{ width: `${speedRatio() * 100}%` }}
          ></div>
        </div>
        <div class="flex justify-center gap-6 text-em-sm text-sub">
          <span>
            nitro{" "}
            <span class="text-main">
              {"●".repeat(state()?.charges ?? 0)}
              {"○".repeat(3 - (state()?.charges ?? 0))}
            </span>
          </span>
          <span>combo {state()?.combo ?? 0}</span>
          <span>every race is a new road</span>
        </div>
      </section>

      <Show when={phase() === "finished"}>
        <header class="text-center" role="status">
          <h2 class="m-0 text-3xl text-text">Time is up</h2>
        </header>
        <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
          <Stat
            big
            label="distance"
            value={`${result()?.distanceM ?? state()?.distanceM ?? 0} m`}
          />
          <Show when={result()}>
            {(saved) => (
              <>
                <Stat label="words" value={saved().wordsDone} />
                <Stat label="crashes" value={saved().crashes} />
                <Stat label="best today" value={`${saved().bestM} m`} />
                <Show when={saved().rank !== null}>
                  <Stat label="board rank" value={saved().rank ?? 0} />
                </Show>
              </>
            )}
          </Show>
        </div>
      </Show>

      <Show when={failed()}>
        <p role="alert" class="text-center text-error">
          Could not reach the server. Check your connection and retry
        </p>
      </Show>

      <div class="grid justify-items-center gap-4">
        <Button
          variant="text"
          class="px-8 py-4"
          fa={{ icon: "fa-redo-alt", fixedWidth: true }}
          balloon={{ text: "new race" }}
          onClick={() => void reset()}
          dataset={{ "aria-label": "new race" }}
        />
        <span class="text-em-xs text-sub">
          <Kbd hotkey={getRestartKey()} /> new race · only your best race of the
          day counts
        </span>
      </div>
    </div>
  );
}
