import { For, JSXElement } from "solid-js";

import { cn } from "../../../utils/cn";

export type CarModel = "sports" | "super" | "muscle" | "hatch";

// side view, facing right, wheel arches centred on x=29 and x=93
const arches = "L104 33 A11 11 0 0 0 82 33 L40 33 A11 11 0 0 0 18 33";

const models: Record<CarModel, { body: string; glass: string[] }> = {
  sports: {
    body: `M3 31 L4 22 Q6 18 14 17 L32 15 Q46 5 62 5 Q76 6 88 17 L108 20 Q118 22 118 28 L117 33 ${arches} L6 33 Z`,
    glass: ["M37 16 Q47 8 59 8 L60 16 Z", "M64 8 Q74 9 82 16 L65 16 Z"],
  },
  super: {
    body: `M3 31 L4 20 L24 18 L44 15 Q56 8 68 9 Q80 11 90 19 L112 24 Q119 26 118 31 L116 33 ${arches} L5 33 Z M3 11 L19 11 L19 14 L13 14 L15 19 L11 19 L9 14 L3 14 Z`,
    glass: ["M49 16 Q58 11 68 12 Q76 13 83 19 L50 18 Z"],
  },
  muscle: {
    body: `M3 31 L3 18 L24 16 L38 6 L72 6 L86 17 L116 20 L118 31 L116 33 ${arches} L5 33 Z`,
    glass: ["M31 16 L40 9 L54 9 L54 16 Z", "M58 9 L70 9 L80 17 L58 17 Z"],
  },
  hatch: {
    body: `M7 31 L7 17 Q10 6 22 6 L62 6 Q74 7 86 18 L108 21 Q116 23 116 31 L114 33 ${arches} L9 33 Z`,
    glass: [
      "M13 16 Q15 10 22 10 L43 10 L43 16 Z",
      "M47 10 L63 10 L77 17 L47 17 Z",
    ],
  },
};

const spokes = [0, 72, 144, 216, 288];

export function Car(props: {
  model: CarModel;
  moving: boolean;
  class?: string;
}): JSXElement {
  return (
    <svg
      viewBox="0 0 122 46"
      aria-hidden="true"
      class={cn("block overflow-visible", props.class)}
    >
      <ellipse cx="61" cy="43" rx="58" ry="3" class="fill-bg/70"></ellipse>
      <path d={models[props.model].body} fill="currentColor"></path>
      <For each={models[props.model].glass}>
        {(pane) => <path d={pane} class="fill-bg/85"></path>}
      </For>
      <path d="M6 24 L112 25" class="stroke-bg/25 stroke-[1]"></path>
      <path
        d="M55 18 L57 31 M42 31 L80 31"
        class="fill-none stroke-bg/35"
      ></path>
      <rect
        x="61"
        y="20"
        width="6"
        height="1.8"
        rx="0.9"
        class="fill-bg/60"
      ></rect>
      <path d="M112 23 L117 25 L117 27 L111 26 Z" class="fill-text"></path>
      <path d="M4 22 L9 21 L9 25 L4 26 Z" class="fill-error"></path>
      <For each={[29, 93]}>
        {(x) => (
          <g transform={`translate(${x} 34)`}>
            <circle r="9.5" class="fill-bg stroke-sub stroke-[1]"></circle>
            <g
              class={cn({
                "animate-spin [animation-duration:0.4s]": props.moving,
              })}
            >
              <circle r="5.8" class="fill-sub"></circle>
              <For each={spokes}>
                {(angle) => (
                  <path
                    d="M0 -1.5 L0 -5"
                    transform={`rotate(${angle})`}
                    class="stroke-bg stroke-[1.8]"
                  ></path>
                )}
              </For>
              <circle r="1.6" class="fill-text"></circle>
            </g>
          </g>
        )}
      </For>
    </svg>
  );
}
