import { Index, JSXElement, Show } from "solid-js";

import { cn } from "../../../utils/cn";
import { Car, CarModel } from "./Car";

type Racer = {
  id: string;
  name: string;
  progress: number;
  isYou: boolean;
  finished: boolean;
};

type Style = { model: CarModel; paint: string };

const yours: Style = { model: "sports", paint: "text-main" };
const rivals: Style[] = [
  { model: "super", paint: "text-error" },
  { model: "muscle", paint: "text-text" },
  { model: "hatch", paint: "text-sub" },
  { model: "super", paint: "text-text" },
  { model: "muscle", paint: "text-error-extra" },
];

/** Presentation only: progress comes from the race engine or room state. */
export function RaceTrack(props: {
  racers: Racer[];
  racing: boolean;
  /** Start lights: how many are lit, and whether they turned green. */
  lights: number;
  go: boolean;
}): JSXElement {
  const styleOf = (index: number): Style => {
    const racer = props.racers[index];
    if (racer?.isYou !== false) return yours;
    const before = props.racers.slice(0, index).filter((r) => !r.isYou).length;
    return rivals[before % rivals.length] as Style;
  };

  return (
    <section aria-label="Race track" class="grid gap-2">
      <div class="flex items-center justify-center gap-2" aria-hidden="true">
        <Index each={[1, 2, 3]}>
          {(light) => (
            <span
              class={cn(
                "size-3 rounded-full bg-sub-alt",
                light() <= props.lights && "bg-error",
                props.go && "bg-main",
              )}
            ></span>
          )}
        </Index>
      </div>
      <ol class="m-0 list-none rounded-double border-y-4 border-sub/40 bg-sub-alt p-0">
        <Index each={props.racers}>
          {(racer, index) => (
            <li class="relative h-16 border-dashed border-sub/30 not-last:border-b-2 sm:h-20">
              <span
                class={cn("absolute top-1 left-3 z-1 text-em-xs text-sub", {
                  "text-main": racer().isYou,
                })}
              >
                {racer().name}
              </span>
              <div
                class="absolute inset-y-0 right-8 w-3 bg-[conic-gradient(var(--sub-color)_25%,transparent_0_50%,var(--sub-color)_0_75%,transparent_0)] bg-size-[12px_12px]"
                aria-hidden="true"
              ></div>
              <div
                role="progressbar"
                aria-label={`${racer().name} race progress`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(racer().progress * 100)}
                class="absolute right-[calc(2rem+6rem)] bottom-1 left-3 transition-transform duration-150 ease-linear motion-reduce:transition-none sm:right-[calc(2rem+8rem)]"
                style={{ transform: `translateX(${racer().progress * 100}%)` }}
              >
                <Car
                  model={styleOf(index).model}
                  moving={
                    props.racing &&
                    !racer().finished &&
                    (!racer().isYou || racer().progress > 0)
                  }
                  class={cn(
                    "absolute bottom-0 left-0 w-24 sm:w-32",
                    styleOf(index).paint,
                  )}
                />
              </div>
              <Show when={racer().finished}>
                <span class="absolute top-1 right-12 text-em-xs text-main">
                  finished
                </span>
              </Show>
            </li>
          )}
        </Index>
      </ol>
    </section>
  );
}
