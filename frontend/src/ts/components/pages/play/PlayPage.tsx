import { JSXElement } from "solid-js";

import { getAttackBest } from "../../../play/attack/bests";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Car } from "./Car";
import { Ship } from "./Ship";

function attackBestLabel(): string {
  const scores = (["easy", "normal", "expert"] as const)
    .map((difficulty) => getAttackBest(difficulty)?.score)
    .filter((score): score is number => score !== undefined);
  if (scores.length === 0) return "no personal best yet";
  return `personal best ${Math.max(...scores)}`;
}

export function PlayPage(): JSXElement {
  return (
    <div class="content-grid grid content-start gap-8">
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Button
          to="/play/race"
          class="grid h-auto justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Car model="sports" moving={false} class="h-20 w-52 text-main" />
          <span class="text-3xl">race</span>
          <span class="text-em-sm opacity-70">
            Out-type three computer drivers to the flag
          </span>
        </Button>
        <Button
          to="/play/attack"
          class="grid h-auto justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Ship kind="player" class="h-20 w-40 text-main" />
          <span class="text-3xl">attack</span>
          <span class="text-em-sm opacity-70">
            Shoot down ships by typing their words · {attackBestLabel()}
          </span>
        </Button>
        <Button
          to="/play/nitro"
          class="grid h-auto justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Car model="super" moving={false} class="h-20 w-52 text-main" />
          <span class="text-3xl">nitro</span>
          <span class="text-em-sm opacity-70">
            Type a word to change lane, nitro over cars · daily board
          </span>
        </Button>
        <Button
          to="/play/spelling"
          class="grid h-auto justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-volume-up"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">spelling bee</span>
          <span class="text-em-sm opacity-70">
            Hear a word and type it · three lives
          </span>
        </Button>
        <Button
          to="/play/sprint"
          class="grid h-auto justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-code"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">c sprint</span>
          <span class="text-em-sm opacity-70">
            Type C code against the clock · 60 seconds
          </span>
        </Button>
      </div>
    </div>
  );
}
