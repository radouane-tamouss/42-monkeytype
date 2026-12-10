import { JSXElement } from "solid-js";

import { AttackShipKind } from "../../../play/attack/config";
import { cn } from "../../../utils/cn";

type Kind = AttackShipKind | "player";

// all drawn nose to the right in a 64x32 box; enemies are mirrored
const hulls: Record<Kind, string> = {
  player:
    "M10 12 L22 11 L18 2 L30 2 L42 11 L62 16 L42 21 L30 30 L18 30 L22 21 L10 20 Z",
  fighter:
    "M10 11 L26 11 L20 3 L34 3 L44 12 L62 16 L44 20 L34 29 L20 29 L26 21 L10 21 Z",
  scout: "M10 13 L24 12 L12 4 L36 9 L62 16 L36 23 L12 28 L24 20 L10 19 Z",
  launcher:
    "M10 8 L34 8 L38 2 L52 4 L48 11 L60 16 L48 21 L52 28 L38 30 L34 24 L10 24 Z",
  carrier:
    "M10 6 L20 1 L46 3 L54 10 L62 12 L62 20 L54 22 L46 29 L20 31 L10 26 Z",
  shuttle: "M10 12 Q24 4 44 8 L62 16 L44 24 Q24 28 10 20 Z",
  drone: "M10 16 L34 4 L58 16 L34 28 Z",
};

export function Ship(props: { kind: Kind; class?: string }): JSXElement {
  return (
    <svg
      viewBox="0 0 64 32"
      aria-hidden="true"
      class={cn("block w-full overflow-visible", props.class)}
    >
      <g
        transform={
          props.kind === "player" ? undefined : "translate(64 0) scale(-1 1)"
        }
      >
        <path
          d="M10 13 L0 16 L10 19 Z"
          class={cn("attack-thruster", {
            "fill-main": props.kind === "player",
            "fill-error": props.kind !== "player",
          })}
        ></path>
        <path d={hulls[props.kind]} fill="currentColor"></path>
        <path d="M14 16 L38 16" class="stroke-bg/40 stroke-[1.5]"></path>
        <ellipse cx="42" cy="16" rx="6" ry="3" class="fill-bg"></ellipse>
        <rect x="8" y="12" width="3" height="8" class="fill-bg/60"></rect>
      </g>
    </svg>
  );
}
