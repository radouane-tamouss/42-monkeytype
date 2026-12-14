import { ARCADE_IDS } from "@monkeytype/util/arcade";
import { JSXElement, For } from "solid-js";

import { arcadeGames } from "../../../play/arcade-games";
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
      <div class="flex flex-wrap items-center justify-between gap-4 rounded-double bg-sub-alt p-4">
        <span class="flex items-center gap-3 text-text">
          <Fa icon="fa-star" class="text-2xl text-main" />
          Liked the games? A star on GitHub helps other students find them.
        </span>
        <Button
          variant="button"
          class="bg-main px-4 py-2 text-bg"
          text="star on GitHub"
          fa={{ icon: "fa-github", variant: "brand", fixedWidth: true }}
          href="https://github.com/radouane-tamouss/42-monkeytype"
        />
      </div>
      <div class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Button
          to="/play/race"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Car model="sports" moving={false} class="h-20 w-52 text-main" />
          <span class="text-3xl">race</span>
          <span class="text-em-sm opacity-70">
            Out-type three computer drivers to the flag
          </span>
        </Button>
        <Button
          to="/play/attack"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Ship kind="player" class="h-20 w-40 text-main" />
          <span class="text-3xl">attack</span>
          <span class="text-em-sm opacity-70">
            Shoot down ships by typing their words · {attackBestLabel()}
          </span>
        </Button>
        <Button
          to="/play/nitro"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Car model="super" moving={false} class="h-20 w-52 text-main" />
          <span class="text-3xl">nitro</span>
          <span class="text-em-sm opacity-70">
            Type a word to change lane, nitro over cars · daily board
          </span>
        </Button>
        <Button
          to="/play/spelling"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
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
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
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
        <Button
          to="/play/chain"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-cubes"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">chain pop</span>
          <span class="text-em-sm opacity-70">
            Pop colour groups by typing · don&apos;t let them pile up
          </span>
        </Button>
        <Button
          to="/play/snake"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-route"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word snake</span>
          <span class="text-em-sm opacity-70">
            Steer by typing · eat before you starve
          </span>
        </Button>
        <Button
          to="/play/tower"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-layer-group"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word tower</span>
          <span class="text-em-sm opacity-70">
            Type and time it · stack as high as you can
          </span>
        </Button>
        <Button
          to="/play/sweeper"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-bomb"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word sweeper</span>
          <span class="text-em-sm opacity-70">
            Open the minefield by typing · level after level
          </span>
        </Button>
        <Button
          to="/play/bomb"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-stopwatch"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word bomb</span>
          <span class="text-em-sm opacity-70">
            Find a word with these letters · before it blows
          </span>
        </Button>
        <Button
          to="/play/dungeon"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-dragon"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word dungeon</span>
          <span class="text-em-sm opacity-70">
            Fight monsters by typing · floor after floor
          </span>
        </Button>
        <Button
          to="/play/guess"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-th"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word guess</span>
          <span class="text-em-sm opacity-70">
            Find the hidden word in six tries · keep your streak
          </span>
        </Button>
        <Button
          to="/play/last-letter"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-link"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">last letter</span>
          <span class="text-em-sm opacity-70">
            Chain words end to start · before time runs out
          </span>
        </Button>
        <Button
          to="/play/memory"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-brain"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word memory</span>
          <span class="text-em-sm opacity-70">
            Remember the words, type them back · one more each level
          </span>
        </Button>
        <Button
          to="/play/scramble"
          class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
        >
          <Fa
            icon="fa-random"
            fixedWidth={true}
            class="flex h-20 items-center text-6xl text-main"
          />
          <span class="text-3xl">word scramble</span>
          <span class="text-em-sm opacity-70">
            Unjumble the letters · every word buys time
          </span>
        </Button>
        <For each={ARCADE_IDS}>
          {(id) => (
            <Button
              to="/play/arcade/$game"
              params={{ game: id }}
              class="grid h-auto justify-start justify-items-start gap-4 rounded-double p-8 text-left"
            >
              <Fa
                icon={arcadeGames[id].icon}
                fixedWidth={true}
                class="flex h-20 items-center text-6xl text-main"
              />
              <span class="text-3xl">{arcadeGames[id].title}</span>
              <span class="text-em-sm opacity-70">{arcadeGames[id].blurb}</span>
            </Button>
          )}
        </For>
      </div>
    </div>
  );
}
