import { NITRO_HIT_CM } from "@monkeytype/util/nitro";

/** How far ahead the road shows, in centimetres. */
export const VIEW_CM = 7000;
export const BEHIND_CM = 1000;
/** Where on the road a car is when it touches the player. */
export const CONTACT_DEPTH = 0.64;
export const PLAYER_DEPTH = 0.86;
export const BAND_CM = 1200;
export const HORIZON = 28;

/** Road geometry in the 160 x 90 picture: t is 0 at the horizon, 1 at the bottom. */
export const roadLeft = (t: number): number => 72 - 88 * t;
export const roadWidth = (t: number): number => 16 + 176 * t;
export const picY = (t: number): number => HORIZON + 62 * t;

/** How deep on the road something `rel` centimetres ahead of the player is. */
export function depthOf(rel: number): number {
  const f = (Math.min(rel, VIEW_CM) - NITRO_HIT_CM) / (VIEW_CM - NITRO_HIT_CM);
  return Math.min(1.1, CONTACT_DEPTH * (1 - f) ** 2);
}

/** Percent across the picture of a lane's centre at that depth. */
export function roadX(t: number, lane: number, lanes = 3): number {
  return ((roadLeft(t) + (roadWidth(t) * (lane + 0.5)) / lanes) / 160) * 100;
}

/** Percent down the picture at that depth. */
export function roadY(t: number): number {
  return (picY(t) / 90) * 100;
}

/** A lane's patch of road, for tinting it. */
export function laneArea(lane: number, lanes: number): string {
  const at = (t: number, across: number): string =>
    `${roadLeft(t) + roadWidth(t) * across},${picY(t)}`;
  const from = lane / lanes;
  const to = (lane + 1) / lanes;
  return `${at(0.02, from)} ${at(0.02, to)} ${at(1, to)} ${at(1, from)}`;
}

export type RoadProp = { t: number; kind: number };
const PROP_CM = 1500;

/** Lamp posts and trees beside the road, far ones first. */
export function roadProps(posCm: number): RoadProp[] {
  const found: RoadProp[] = [];
  const first = Math.floor((posCm - BEHIND_CM) / PROP_CM);
  const last = Math.ceil((posCm + VIEW_CM) / PROP_CM);
  for (let k = last; k >= first; k--) {
    const rel = k * PROP_CM - posCm;
    if (rel > VIEW_CM || rel < -BEHIND_CM) continue;
    found.push({ t: depthOf(rel), kind: ((k % 3) + 3) % 3 });
  }
  return found;
}

/** One lamp post or tree on a side of the road (-1 left, 1 right). */

export type Band = { t0: number; t1: number; odd: boolean };

/** Stripes across the road that slide towards you as you drive. */
export function bands(posCm: number): Band[] {
  const first = Math.floor((posCm - BEHIND_CM) / BAND_CM);
  const found: Band[] = [];
  for (let k = first; k * BAND_CM < posCm + VIEW_CM; k++) {
    const t0 = depthOf(k * BAND_CM + BAND_CM - posCm);
    const t1 = depthOf(k * BAND_CM - posCm);
    if (t1 > t0) found.push({ t0, t1, odd: k % 2 !== 0 });
  }
  return found;
}

/** A stripe along the road between two depths, `from` to `to` across it (0 to 1). */
export function strip(b: Band, from: number, to: number): string {
  const at = (t: number, across: number): string =>
    `${roadLeft(t) + roadWidth(t) * across},${picY(t)}`;
  return `${at(b.t0, from)} ${at(b.t0, to)} ${at(b.t1, to)} ${at(b.t1, from)}`;
}

export type Streak = { d: string; opacity: number; width: number };

/** Lines flying out of the vanishing point, more of them the faster you go. */
export function streaks(posCm: number, speed: number): Streak[] {
  if (speed < 0.3) return [];
  const found: Streak[] = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const angle = Math.PI * (0.1 + (0.8 * i) / (count - 1));
    const p = (posCm / 2600 + i * 0.381) % 1;
    const r0 = 6 + p * p * 120;
    const r1 = r0 + 4 + p * 36 * speed;
    const point = (r: number): string =>
      `${80 + Math.cos(angle) * r},${HORIZON + Math.sin(angle) * r}`;
    found.push({
      d: `M${point(r0)} L${point(r1)}`,
      opacity: Math.min(0.7, (speed - 0.25) * p * 1.4),
      width: 0.3 + p * 0.7,
    });
  }
  return found;
}

/** A car seen from behind, standing on the road at its position. */
