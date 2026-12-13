import {
  For,
  Index,
  JSXElement,
  Show,
  createEffect,
  createMemo,
  createSignal,
  on,
  onCleanup,
} from "solid-js";

import { NitroAudio } from "../../../play/nitro/audio";
import { cn } from "../../../utils/cn";
import { RearCar } from "./RearCar";
import { PLAYER_DEPTH, roadX, roadY } from "./road";
import { RoadScene } from "./RoadScene";

type Racer = {
  id: string;
  name: string;
  progress: number;
  isYou: boolean;
  finished: boolean;
};

/** How far a whole race drives the road, and how far ahead rivals show. */
const TRACK_CM = 60_000;
const AHEAD_CM = 18_000;
const BEHIND_CM = 2500;

/** The engine follows your typing: this far back, and flat out at this speed. */
const WINDOW_MS = 1500;
const TOP_WPM = 140;

const paints = ["text-error", "text-text", "text-sub", "text-error-extra"];

/** Depth on the road of a car `rel` centimetres ahead of you (or behind). */
function depthAt(rel: number): number {
  if (rel >= 0) {
    return PLAYER_DEPTH * (1 - Math.min(rel, AHEAD_CM) / AHEAD_CM) ** 2;
  }
  return Math.min(1.08, PLAYER_DEPTH + (-rel / BEHIND_CM) * 0.2);
}

/** Presentation only: progress comes from the race engine or room state. */
export function RaceTrack(props: {
  racers: Racer[];
  racing: boolean;
  /** How many characters the race takes. */
  chars: number;
  /** Start lights: how many are lit, and whether they turned green. */
  lights: number;
  go: boolean;
}): JSXElement {
  const audio = new NitroAudio();
  const [muted, setMuted] = createSignal(false);
  const [posCm, setPosCm] = createSignal(0);
  const [speed, setSpeed] = createSignal(0);

  const you = (): Racer | undefined => props.racers.find((r) => r.isYou);
  const target = (): number => (you()?.progress ?? 0) * TRACK_CM;

  // ease the road towards where you really are, so it flows between keys
  let frame = 0;
  let last = 0;
  let typed: { at: number; chars: number }[] = [];
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    const gap = target() - posCm();
    const step = gap * Math.min(1, dt * 6);
    setPosCm(posCm() + step);

    const chars = (you()?.progress ?? 0) * props.chars;
    // a new race starts over
    if (chars < (typed.at(-1)?.chars ?? 0)) typed = [];
    typed.push({ at: now, chars });
    while ((typed[0]?.at ?? now) < now - WINDOW_MS) typed.shift();
    const perSecond = (chars - (typed[0]?.chars ?? chars)) / (WINDOW_MS / 1000);
    const wanted = Math.min(1, (perSecond * 12) / TOP_WPM);
    setSpeed(speed() + (wanted - speed()) * Math.min(1, dt * 4));
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);
  onCleanup(() => {
    cancelAnimationFrame(frame);
    audio.close();
  });

  // browsers only allow sound after a key press or click
  const wake = (): void => {
    if (!muted()) audio.enable();
  };
  window.addEventListener("keydown", wake);
  window.addEventListener("pointerdown", wake);
  onCleanup(() => {
    window.removeEventListener("keydown", wake);
    window.removeEventListener("pointerdown", wake);
  });

  const play = (name: Parameters<NitroAudio["play"]>[0]): void => {
    if (!muted()) audio.play(name);
  };

  // memos, so a sound plays when the value really changes, not on every frame
  const lights = createMemo(() => props.lights);
  const go = createMemo(() => props.go);
  const finished = createMemo(() => you()?.finished ?? false);

  createEffect(
    on(lights, (lights) => {
      if (lights > 0) {
        audio.enable();
        play("tick");
      }
    }),
  );
  createEffect(
    on(go, (go) => {
      if (go) play("go");
    }),
  );
  createEffect(
    on(finished, (done) => {
      if (done) {
        audio.stopEngine();
        play("finish");
      }
    }),
  );
  createEffect(() => {
    if (props.racing && !muted() && !(you()?.finished ?? false)) {
      // a quiet idle while you are not typing
      audio.setEngine(Math.max(0.08, speed()));
    } else {
      audio.stopEngine();
    }
  });

  const lanes = (): number => Math.max(2, props.racers.length);
  // you drive in a middle lane, clear of the edge of the road
  const laneOf = (index: number): number => {
    const own = props.racers.findIndex((r) => r.isYou);
    if (own < 0) return index;
    const middle = Math.floor((lanes() - 1) / 2);
    if (index === own) return middle;
    return index === middle ? own : index;
  };
  const rivals = (): { racer: Racer; lane: number; rel: number }[] =>
    props.racers
      .map((racer, index) => ({
        racer,
        lane: laneOf(index),
        rel: (racer.progress - (you()?.progress ?? 0)) * TRACK_CM,
      }))
      .filter(
        ({ racer, rel }) => !racer.isYou && rel < AHEAD_CM && rel > -BEHIND_CM,
      );
  const yourLane = (): number =>
    laneOf(
      Math.max(
        0,
        props.racers.findIndex((r) => r.isYou),
      ),
    );

  return (
    <section aria-label="Race track" class="grid gap-2">
      <div class="[container-type:size] relative aspect-16/8 max-h-[40svh] w-full overflow-hidden rounded-double bg-bg ring-2 ring-sub/50">
        <RoadScene posCm={posCm()} speedRatio={speed()} lanes={lanes()} />
        <div
          class="absolute top-2 left-1/2 z-2 flex -translate-x-1/2 items-center gap-2"
          aria-hidden="true"
        >
          <Index each={[1, 2, 3]}>
            {(light) => (
              <span
                class={cn(
                  "size-3 rounded-full bg-sub-alt ring-1 ring-sub/50",
                  light() <= props.lights && "bg-error",
                  props.go && "bg-main",
                )}
              ></span>
            )}
          </Index>
        </div>
        <button
          type="button"
          class="absolute top-2 right-2 z-2 text-em-xs text-sub hover:text-text"
          onClick={() => setMuted(!muted())}
        >
          sound {muted() ? "off" : "on"}
        </button>
        <For each={rivals()}>
          {(item) => (
            <>
              <RearCar
                class={paints[item.lane % paints.length]}
                x={roadX(depthAt(item.rel), item.lane, lanes())}
                y={roadY(depthAt(item.rel))}
                scale={depthAt(item.rel)}
                smooth
              />
              <span
                class="pointer-events-none absolute z-1 -translate-x-1/2 text-em-xs text-text [text-shadow:0_0_6px_var(--bg-color)]"
                style={{
                  left: `${roadX(depthAt(item.rel), item.lane, lanes())}%`,
                  top: `${roadY(depthAt(item.rel)) + 1}%`,
                }}
              >
                {item.racer.name}
              </span>
            </>
          )}
        </For>
        <RearCar
          class="text-main"
          x={roadX(PLAYER_DEPTH, yourLane(), lanes())}
          y={roadY(PLAYER_DEPTH)}
          scale={PLAYER_DEPTH}
          smooth
        />
        <ol class="sr-only">
          <For each={props.racers}>
            {(racer) => (
              <li>
                <div
                  role="progressbar"
                  aria-label={`${racer.name} race progress`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(racer.progress * 100)}
                ></div>
                <Show when={racer.finished}>finished</Show>
              </li>
            )}
          </For>
        </ol>
      </div>
      <ProgressBars racers={props.racers} />
    </section>
  );
}

/** A thin bar per racer under the picture, so the gaps are easy to read. */
function ProgressBars(props: { racers: Racer[] }): JSXElement {
  return (
    <div class="grid gap-1" aria-hidden="true">
      <Index each={props.racers}>
        {(racer) => (
          <div class="flex items-center gap-2 text-em-xs">
            <span
              class={cn("w-16 truncate text-sub", racer().isYou && "text-main")}
            >
              {racer().name}
            </span>
            <div class="h-1.5 grow rounded-full bg-sub-alt">
              <div
                class={cn(
                  "h-full rounded-full bg-sub transition-[width] duration-150 ease-linear motion-reduce:transition-none",
                  racer().isYou && "bg-main",
                )}
                style={{ width: `${racer().progress * 100}%` }}
              ></div>
            </div>
            <Show when={racer().finished}>
              <span class="text-main">finished</span>
            </Show>
          </div>
        )}
      </Index>
    </div>
  );
}
