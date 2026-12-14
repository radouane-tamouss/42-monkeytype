import { ACTION_IDS, ActionId } from "@monkeytype/util/action";
import { ArcadeId } from "@monkeytype/util/arcade";
import {
  JSXElement,
  For,
  createSignal,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { actionGames } from "../../../play/action-info";
import { ArcadeInfo, arcadeGames } from "../../../play/arcade-games";
import { getAttackBest } from "../../../play/attack/bests";
import {
  gamesByCategory,
  isNewGame,
  ListedGame,
  listedGames,
} from "../../../play/game-list";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { ActionArt } from "./ActionArt";
import { Car } from "./Car";
import { Ship } from "./Ship";

function attackBestLabel(): string {
  const scores = (["easy", "normal", "expert"] as const)
    .map((difficulty) => getAttackBest(difficulty)?.score)
    .filter((score): score is number => score !== undefined);
  if (scores.length === 0) return "no personal best yet";
  return `personal best ${Math.max(...scores)}`;
}

const iconClass = "flex h-14 items-center text-5xl text-main";
const cardClass =
  "relative grid h-auto justify-start justify-items-start gap-3 rounded-double p-6 text-left";

type OwnCard = { picture: () => JSXElement; blurb: () => string };

function NewBadge(props: { id: string }): JSXElement {
  return (
    <Show when={isNewGame(props.id)}>
      <span class="absolute top-4 right-4 rounded-full bg-main px-3 py-1 text-em-xs text-bg">
        new
      </span>
    </Show>
  );
}

const actionCard = (id: ActionId): OwnCard => ({
  picture: () => <ActionArt name={actionGames[id].cover} class="size-14" />,
  blurb: () => actionGames[id].blurb,
});

/** The games with a page of their own, the rest are arcade games. */
const ownCards = {
  slice: actionCard("slice"),
  zombies: actionCard("zombies"),
  balloons: actionCard("balloons"),
  race: {
    picture: () => (
      <Car model="sports" moving={false} class="h-14 w-36 text-main" />
    ),
    blurb: () => "Out-type three computer drivers to the flag",
  },
  attack: {
    picture: () => <Ship kind="player" class="h-14 w-28 text-main" />,
    blurb: () =>
      `Shoot down ships by typing their words · ${attackBestLabel()}`,
  },
  nitro: {
    picture: () => (
      <Car model="super" moving={false} class="h-14 w-36 text-main" />
    ),
    blurb: () => "Type a word to change lane, nitro over cars · daily board",
  },
  spelling: {
    picture: () => (
      <Fa icon="fa-volume-up" fixedWidth={true} class={iconClass} />
    ),
    blurb: () => "Hear a word and type it · three lives",
  },
  sprint: {
    picture: () => <Fa icon="fa-code" fixedWidth={true} class={iconClass} />,
    blurb: () => "Type C code against the clock · 60 seconds",
  },
  chain: {
    picture: () => <Fa icon="fa-cubes" fixedWidth={true} class={iconClass} />,
    blurb: () => "Pop colour groups by typing · don't let them pile up",
  },
  snake: {
    picture: () => <Fa icon="fa-route" fixedWidth={true} class={iconClass} />,
    blurb: () => "Steer by typing · eat before you starve",
  },
  tower: {
    picture: () => (
      <Fa icon="fa-layer-group" fixedWidth={true} class={iconClass} />
    ),
    blurb: () => "Type and time it · stack as high as you can",
  },
  sweeper: {
    picture: () => <Fa icon="fa-bomb" fixedWidth={true} class={iconClass} />,
    blurb: () => "Open the minefield by typing · level after level",
  },
  bomb: {
    picture: () => (
      <Fa icon="fa-stopwatch" fixedWidth={true} class={iconClass} />
    ),
    blurb: () => "Find a word with these letters · before it blows",
  },
  dungeon: {
    picture: () => <Fa icon="fa-dragon" fixedWidth={true} class={iconClass} />,
    blurb: () => "Fight monsters by typing · floor after floor",
  },
  guess: {
    picture: () => <Fa icon="fa-th" fixedWidth={true} class={iconClass} />,
    blurb: () => "Find the hidden word in six tries · keep your streak",
  },
  "last-letter": {
    picture: () => <Fa icon="fa-link" fixedWidth={true} class={iconClass} />,
    blurb: () => "Chain words end to start · before time runs out",
  },
  memory: {
    picture: () => <Fa icon="fa-brain" fixedWidth={true} class={iconClass} />,
    blurb: () => "Remember the words, type them back · one more each level",
  },
  scramble: {
    picture: () => <Fa icon="fa-random" fixedWidth={true} class={iconClass} />,
    blurb: () => "Unjumble the letters · every word buys time",
  },
} satisfies Record<string, OwnCard>;

const isOwn = (id: string): id is keyof typeof ownCards =>
  Object.hasOwn(ownCards, id);

const titleOf = (id: string): string | undefined =>
  listedGames.find((it) => it.id === id)?.title;

const isActionId = (id: string): id is ActionId =>
  (ACTION_IDS as readonly string[]).includes(id);

function OwnCardBody(props: { id: keyof typeof ownCards }): JSXElement {
  const card = (): OwnCard => ownCards[props.id];
  return (
    <>
      <NewBadge id={props.id} />
      {card().picture()}
      <span class="text-2xl">
        {props.id === "spelling" ? "spelling bee" : titleOf(props.id)}
      </span>
      <span class="text-em-sm opacity-70">{card().blurb()}</span>
    </>
  );
}

function OwnGameCard(props: { id: keyof typeof ownCards }): JSXElement {
  // a card is for one game only, so this never changes
  // oxlint-disable-next-line solid/reactivity
  const id = props.id;
  return (
    <Show
      when={isActionId(id) ? id : undefined}
      keyed
      fallback={
        <Button
          to={`/play/${id as Exclude<typeof id, ActionId>}`}
          class={cardClass}
        >
          <OwnCardBody id={id} />
        </Button>
      }
    >
      {(game) => (
        <Button to="/play/action/$game" params={{ game }} class={cardClass}>
          <OwnCardBody id={game} />
        </Button>
      )}
    </Show>
  );
}

function ArcadeCard(props: { id: ArcadeId }): JSXElement {
  const info = (): ArcadeInfo => arcadeGames[props.id];
  return (
    <Button
      to="/play/arcade/$game"
      params={{ game: props.id }}
      class={cardClass}
    >
      <NewBadge id={props.id} />
      <Fa icon={info().icon} fixedWidth={true} class={iconClass} />
      <span class="text-2xl">{info().title}</span>
      <span class="text-em-sm opacity-70">{info().blurb}</span>
    </Button>
  );
}

function GameCard(props: { game: ListedGame }): JSXElement {
  const own = (): keyof typeof ownCards | undefined =>
    isOwn(props.game.id) ? props.game.id : undefined;
  return (
    <Show
      when={own()}
      keyed
      fallback={<ArcadeCard id={props.game.id as ArcadeId} />}
    >
      {(id) => <OwnGameCard id={id} />}
    </Show>
  );
}

const scrollKey = "playScroll";

/**
 * Keeps the place in the long list, through a refresh or a visit to a game. The
 * page is only built once the user is loaded, too late for the browser to do it.
 */
function useKeptScroll(): void {
  let frame = 0;
  const save = (): void => {
    // leaving scrolls to the top while this page is still fading out
    if (window.location.pathname !== "/play") return;
    sessionStorage.setItem(scrollKey, String(window.scrollY));
  };
  onMount(() => {
    const top = Number(sessionStorage.getItem(scrollKey));
    frame = requestAnimationFrame(() => {
      // instant, or the smooth scrolling of the page would be saved halfway
      if (top > 0) window.scrollTo({ top, behavior: "instant" });
      window.addEventListener("scroll", save, { passive: true });
    });
  });
  onCleanup(() => {
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", save);
  });
}

const categoryKey = "playCategory";

const categoryIcons = {
  action: "fa-rocket",
  words: "fa-font",
  memory: "fa-brain",
  numbers: "fa-calculator",
  code: "fa-code",
} as const;

export function PlayPage(): JSXElement {
  useKeptScroll();
  // kept like the scroll position, so a refresh shows the same games
  const [openId, setOpenId] = createSignal(sessionStorage.getItem(categoryKey));
  const open = (id: string): void => {
    setOpenId(id);
    sessionStorage.setItem(categoryKey, id);
  };
  const shown = () =>
    gamesByCategory.find((it) => it.id === openId()) ?? gamesByCategory[0];

  return (
    <div class="content-grid grid content-start gap-6">
      <div class="flex items-baseline justify-between gap-4">
        <h1 class="m-0 text-3xl text-text">play</h1>
        <span class="text-em-sm text-sub tabular-nums">
          {listedGames.length} games
        </span>
      </div>
      <nav
        class="flex flex-wrap justify-center gap-2 rounded-double bg-sub-alt p-2"
        aria-label="categories"
      >
        <For each={gamesByCategory}>
          {(category) => (
            <Button
              class="flex-auto gap-2 px-3 py-2 whitespace-nowrap"
              variant={shown()?.id === category.id ? "button" : "text"}
              active={shown()?.id === category.id}
              onClick={() => open(category.id)}
            >
              <Fa icon={categoryIcons[category.id]} fixedWidth={true} />
              <span>{category.title}</span>
              <span class="text-em-sm tabular-nums opacity-70">
                {category.games.length}
              </span>
            </Button>
          )}
        </For>
      </nav>
      <Show when={shown()} keyed>
        {(category) => (
          <section
            class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            aria-label={category.title}
          >
            <For each={category.games}>
              {(game) => <GameCard game={game} />}
            </For>
          </section>
        )}
      </Show>
    </div>
  );
}
