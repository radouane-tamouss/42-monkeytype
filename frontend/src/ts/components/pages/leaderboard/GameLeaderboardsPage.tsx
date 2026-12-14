import { NitroScope } from "@monkeytype/schemas/nitro";
import { queryOptions, useQuery } from "@tanstack/solid-query";
import { useNavigate, useSearch } from "@tanstack/solid-router";
import { createSignal, For, JSXElement, Show } from "solid-js";

import { fetchScoreBoard } from "../../../ape/games";
import { CategoryId } from "../../../play/arcade-info";
import { listedGames, ListedGame } from "../../../play/game-list";
import { queryClient } from "../../../queries";
import { getLeaderboardQueryOptions } from "../../../queries/leaderboards";
import {
  LeaderboardSearchSchema,
  toSelection,
} from "../../../states/leaderboard-selection";
import { Button } from "../../common/Button";
import { LoadingCircle } from "../../common/LoadingCircle";
import { CategoryTabs } from "../play/CategoryTabs";
import { Table } from "./Table";

/** The games with boards of their own shape, the rest just have a score. */
const ownBoards = ["race", "attack", "nitro", "spelling", "sprint"] as const;
type OwnBoard = (typeof ownBoards)[number];

const isOwnBoard = (id: string): id is OwnBoard =>
  (ownBoards as readonly string[]).includes(id);

/** The top of one game's board, whichever server route holds it. */
async function fetchBoard(
  game: string,
  level: string | undefined,
  scope: NitroScope,
): Promise<object[]> {
  if (isOwnBoard(game)) {
    // each takes the level under its own name, the others are dropped
    const search = LeaderboardSearchSchema.parse({
      type: game,
      level,
      difficulty: level,
      words: level,
      scope,
    });
    const page = await queryClient.query(
      getLeaderboardQueryOptions({ ...toSelection(search), page: 0 }),
    );
    return page.entries;
  }
  const board = await fetchScoreBoard(game, scope);
  if (board === null) throw new Error("Failed to get the leaderboard");
  return board.entries;
}

type Board = {
  /** which columns the entries fit */
  type: OwnBoard | "score";
  entries: Parameters<typeof Table>[0]["entries"];
};

function boardQuery(
  game: string,
  level: string | undefined,
  scope: NitroScope,
) {
  return queryOptions({
    queryKey: ["gameBoard", game, level, scope],
    // the shape travels with the rows: for a moment after switching games the
    // previous rows are still there, and other columns can't read them
    queryFn: async (): Promise<Board> => ({
      type: isOwnBoard(game) ? game : "score",
      entries: (await fetchBoard(game, level, scope)) as Board["entries"],
    }),
    staleTime: 0,
  });
}

export function GameLeaderboardsPage(): JSXElement {
  const search = useSearch({ from: "/userData/leaderboards/games" });
  const navigate = useNavigate();

  const game = (): ListedGame =>
    listedGames.find((it) => it.id === search().game) ??
    (listedGames[0] as ListedGame);
  const level = (): string | undefined => {
    const levels = game().levels;
    const asked = levels?.find((it) => it.id === search().level)?.id;
    // the middle one, unless another was asked for
    return asked ?? levels?.[1]?.id;
  };
  const scope = (): NitroScope =>
    game().daily ? (search().scope ?? "alltime") : "alltime";

  // the tab being looked through, the shown game's own until another is picked
  const [browsed, setBrowsed] = createSignal<CategoryId>();
  const category = (): CategoryId => browsed() ?? game().category;
  const games = (): ListedGame[] =>
    listedGames.filter((it) => it.category === category());

  const show = (next: {
    game: string;
    level?: string;
    scope?: NitroScope;
  }): void => {
    void navigate({ to: "/leaderboards/games", search: next, replace: true });
  };

  const board = useQuery(() => boardQuery(game().id, level(), scope()));

  return (
    <div class="content-grid grid content-start gap-6">
      <div class="grid justify-items-start gap-2">
        <h1 class="m-0 text-3xl text-text">games leaderboards</h1>
        <Button
          variant="text"
          class="p-0"
          to="/leaderboards"
          text="typing leaderboards"
          fa={{ icon: "fa-keyboard" }}
        />
      </div>

      <div class="grid gap-3">
        <CategoryTabs selected={category()} onSelect={setBrowsed} />
        <nav aria-label="Game" class="flex flex-wrap gap-2">
          <For each={games()}>
            {(it) => (
              <Button
                class="px-3 py-1.5 text-em-sm"
                text={it.title}
                active={it.id === game().id}
                onClick={() => show({ game: it.id, scope: search().scope })}
              />
            )}
          </For>
        </nav>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4">
        <h2 class="m-0 text-2xl text-main">{game().title}</h2>
        <div class="flex flex-wrap gap-4">
          <Show when={game().levels}>
            <div class="flex gap-2">
              <For each={game().levels}>
                {(it) => (
                  <Button
                    class="px-3 py-1.5 text-em-sm"
                    text={it.text}
                    active={it.id === level()}
                    onClick={() =>
                      show({ game: game().id, level: it.id, scope: scope() })
                    }
                  />
                )}
              </For>
            </div>
          </Show>
          <Show when={game().daily}>
            <div class="flex gap-2">
              <For each={["daily", "alltime"] as const}>
                {(it) => (
                  <Button
                    class="px-3 py-1.5 text-em-sm"
                    text={it === "daily" ? "today" : "all time"}
                    active={it === scope()}
                    onClick={() =>
                      show({ game: game().id, level: level(), scope: it })
                    }
                  />
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>

      <Show
        when={!board.isLoading}
        fallback={
          <div class="flex justify-center pt-4 text-4xl">
            <LoadingCircle />
          </div>
        }
      >
        <Show
          when={!board.isError}
          fallback={
            <p class="m-0 rounded bg-sub-alt p-4 text-error">
              couldn&apos;t load this leaderboard, try again later
            </p>
          }
        >
          <Show when={board.data?.type} keyed>
            {(type) => (
              <Table
                type={type}
                entries={board.data?.entries ?? []}
                filtered={false}
                scrollToUser={() => false}
              />
            )}
          </Show>
        </Show>
      </Show>
    </div>
  );
}
