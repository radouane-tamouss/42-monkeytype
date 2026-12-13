import { For, JSXElement, Show } from "solid-js";

import { cn } from "../../../utils/cn";
import {
  HORIZON,
  bands,
  laneArea,
  picY,
  roadLeft,
  roadProps,
  roadWidth,
  streaks,
  strip,
  type RoadProp,
} from "./road";
const STARS = [
  { x: 8, y: 5, r: 0.35 },
  { x: 22, y: 11, r: 0.25 },
  { x: 35, y: 4, r: 0.3 },
  { x: 48, y: 9, r: 0.25 },
  { x: 112, y: 6, r: 0.3 },
  { x: 126, y: 12, r: 0.25 },
  { x: 140, y: 4, r: 0.35 },
  { x: 152, y: 10, r: 0.25 },
  { x: 62, y: 3, r: 0.25 },
  { x: 99, y: 3, r: 0.25 },
];

/** Dark stripes across the lower part of the sun, like a retro poster. */
const SUN_SLITS = [
  { y: 24.5, h: 0.5 },
  { y: 26.2, h: 0.8 },
  { y: 27.6, h: 1.1 },
];

/** Lines of the glowing grid, fanning out from the vanishing point. */
const GRID_FANS = Array.from({ length: 17 }, (_, i) => -160 + i * 20);

/** Towers on the horizon: x, width, height in the 160 x 90 picture. */
const SKYLINE = [
  { x: 2, w: 5, h: 5 },
  { x: 8, w: 4, h: 9 },
  { x: 13, w: 6, h: 6 },
  { x: 20, w: 4, h: 11 },
  { x: 25, w: 5, h: 7 },
  { x: 32, w: 4, h: 5 },
  { x: 38, w: 6, h: 9 },
  { x: 46, w: 4, h: 6 },
  { x: 52, w: 5, h: 4 },
  { x: 106, w: 4, h: 5 },
  { x: 111, w: 6, h: 8 },
  { x: 119, w: 4, h: 12 },
  { x: 124, w: 5, h: 6 },
  { x: 131, w: 6, h: 9 },
  { x: 139, w: 4, h: 6 },
  { x: 145, w: 5, h: 10 },
  { x: 152, w: 6, h: 5 },
];

function Prop(props: { prop: RoadProp; side: number }): JSXElement {
  const t = (): number => props.prop.t;
  const u = (): number => 0.15 + t() * 1.9;
  const x = (): number =>
    props.side < 0
      ? roadLeft(t()) - roadWidth(t()) * 0.12
      : roadLeft(t()) + roadWidth(t()) * 1.12;
  const y = (): number => picY(t());
  return (
    <Show
      when={props.prop.kind !== 1}
      fallback={
        <>
          <rect
            x={x() - u() * 0.4}
            y={y() - u() * 8}
            width={u() * 0.8}
            height={u() * 8}
            class="fill-main/30"
          ></rect>
          <rect
            x={x() - u() * 0.15}
            y={y() - u() * 8}
            width={u() * 0.3}
            height={u() * 8}
            class="fill-main"
          ></rect>
        </>
      }
    >
      <rect
        x={x() - u() * 0.14}
        y={y() - u() * 9}
        width={u() * 0.28}
        height={u() * 9}
        class="fill-sub"
      ></rect>
      <rect
        x={props.side < 0 ? x() : x() - u() * 2.4}
        y={y() - u() * 9.2}
        width={u() * 2.4}
        height={u() * 0.5}
        class="fill-sub"
      ></rect>
      <rect
        x={props.side < 0 ? x() + u() * 1.6 : x() - u() * 2.4}
        y={y() - u() * 8.7}
        width={u() * 0.8}
        height={u() * 0.5}
        class="fill-text"
      ></rect>
    </Show>
  );
}

export function RoadScene(props: {
  /** how far the car has driven, in cm: the road slides by it */
  posCm: number;
  /** 0 to 1, how fast: the faster, the more streaks */
  speedRatio: number;
  lanes: number;
  /** tints a lane: the one you are in, or one with a car coming */
  tint?: (lane: number) => "active" | "danger" | undefined;
}): JSXElement {
  const lanes = (): number[] => {
    const out: number[] = [];
    for (let i = 0; i < props.lanes; i++) out.push(i);
    return out;
  };
  const dividers = (): number[] => {
    const out: number[] = [];
    for (let i = 1; i < props.lanes; i++) out.push(i / props.lanes);
    return out;
  };
  return (
    <svg
      viewBox="0 0 160 90"
      preserveAspectRatio="none"
      aria-hidden="true"
      class="absolute inset-0 size-full"
    >
      <rect width="160" height={HORIZON} class="fill-main/10"></rect>
      <rect y="14" width="160" height="14" class="fill-main/10"></rect>
      <rect y="22" width="160" height="6" class="fill-main/15"></rect>
      <For each={STARS}>
        {(star) => (
          <circle
            cx={star.x}
            cy={star.y}
            r={star.r}
            class="fill-text/60"
          ></circle>
        )}
      </For>
      <circle cx="80" cy="26" r="17" class="fill-main/10"></circle>
      <circle cx="80" cy="26" r="13" class="fill-main/70"></circle>
      <For each={SUN_SLITS}>
        {(slit) => (
          <rect
            x="64"
            y={slit.y}
            width="32"
            height={slit.h}
            class="fill-bg"
          ></rect>
        )}
      </For>
      <For each={SKYLINE}>
        {(tower) => (
          <rect
            x={tower.x}
            y={HORIZON - tower.h}
            width={tower.w}
            height={tower.h}
            class="fill-sub-alt"
          ></rect>
        )}
      </For>
      <rect y={HORIZON} width="160" height="62" class="fill-sub-alt/60"></rect>
      <For each={GRID_FANS}>
        {(x) => (
          <path
            d={`M80 ${HORIZON} L${x} 90`}
            class="fill-none stroke-main/25 stroke-[0.3]"
          ></path>
        )}
      </For>
      <For each={bands(props.posCm)}>
        {(band) => (
          <rect
            y={picY(band.t1)}
            width="160"
            height={0.15 + band.t1 * 0.7}
            class="fill-main/50"
          ></rect>
        )}
      </For>
      <polygon points="72,28 88,28 176,90 -16,90" class="fill-bg"></polygon>
      <For each={bands(props.posCm)}>
        {(band) => (
          <Show when={band.odd}>
            <polygon points={strip(band, 0, 1)} class="fill-main/5"></polygon>
            <For each={dividers()}>
              {(at) => (
                <polygon
                  points={strip(band, at - 0.0065, at + 0.0065)}
                  class="fill-text/70"
                ></polygon>
              )}
            </For>
          </Show>
        )}
      </For>
      <path
        d="M72 28 L-16 90 M88 28 L176 90"
        class="fill-none stroke-main/30 stroke-[2.4]"
      ></path>
      <path
        d="M72 28 L-16 90 M88 28 L176 90"
        class="fill-none stroke-main stroke-[0.9]"
      ></path>
      <For each={lanes()}>
        {(lane) => (
          <polygon
            points={laneArea(lane, props.lanes)}
            class={cn("fill-none", {
              "fill-main/10": props.tint?.(lane) === "active",
              "fill-error/25": props.tint?.(lane) === "danger",
            })}
          ></polygon>
        )}
      </For>
      <For each={roadProps(props.posCm)}>
        {(prop) => (
          <For each={[-1, 1]}>{(side) => <Prop prop={prop} side={side} />}</For>
        )}
      </For>
      <For each={streaks(props.posCm, props.speedRatio)}>
        {(streak) => (
          <path
            d={streak.d}
            class="fill-none stroke-text"
            style={{ opacity: streak.opacity, "stroke-width": streak.width }}
          ></path>
        )}
      </For>
    </svg>
  );
}
