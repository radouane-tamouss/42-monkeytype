import { SCORE_GAMES } from "@monkeytype/util/score-games";
import { useLocation } from "@tanstack/solid-router";
import { JSXElement, Show } from "solid-js";

import { isAuthenticated } from "../../../auth/state";
import { isFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";

/** A game's settings: the play modes' counterpart of the config bar. */
export function ConfigBar(props: { children?: JSXElement }): JSXElement {
  const location = useLocation();
  /** the game in the address, if it is one without a button of its own */
  const boardGame = (): string | undefined => {
    const id = location().pathname.split("/").pop() ?? "";
    return SCORE_GAMES.includes(id) ? id : undefined;
  };

  return (
    <div
      class={cn(
        "flex flex-wrap items-start justify-center gap-4 text-em-sm transition-opacity duration-125",
        { "pointer-events-none opacity-0": isFocusMode() },
      )}
    >
      {props.children}
      <Show when={boardGame()}>
        {(game) => (
          <div class="flex rounded bg-sub-alt px-2">
            <Button
              variant="text"
              class="px-2 py-3"
              to="/leaderboards/games"
              search={{ game: game() }}
              text="leaderboard"
              fa={{ icon: "fa-crown", fixedWidth: true }}
            />
          </div>
        )}
      </Show>
      <Show when={!isAuthenticated()}>
        <Button
          variant="text"
          class="px-2 py-3"
          to="/login"
          text="sign in with 42 to save your scores"
          fa={{ icon: "fa-crown", fixedWidth: true }}
        />
      </Show>
    </div>
  );
}
