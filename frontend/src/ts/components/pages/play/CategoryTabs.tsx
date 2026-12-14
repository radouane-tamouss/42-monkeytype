import { For, JSXElement } from "solid-js";

import { CategoryId } from "../../../play/arcade-info";
import { gamesByCategory } from "../../../play/game-list";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";

const icons = {
  action: "fa-rocket",
  words: "fa-font",
  memory: "fa-brain",
  numbers: "fa-calculator",
  code: "fa-code",
} as const;

/** One tab per kind of game, so a long list can be read a part at a time. */
export function CategoryTabs(props: {
  selected: CategoryId;
  onSelect: (id: CategoryId) => void;
}): JSXElement {
  return (
    <nav
      class="flex flex-wrap justify-center gap-2 rounded-double bg-sub-alt p-2"
      aria-label="categories"
    >
      <For each={gamesByCategory}>
        {(category) => (
          <Button
            class="flex-auto gap-2 px-3 py-2 whitespace-nowrap"
            variant={props.selected === category.id ? "button" : "text"}
            active={props.selected === category.id}
            onClick={() => props.onSelect(category.id)}
          >
            <Fa icon={icons[category.id]} fixedWidth={true} />
            <span>{category.title}</span>
            <span class="text-em-sm tabular-nums opacity-70">
              {category.games.length}
            </span>
          </Button>
        )}
      </For>
    </nav>
  );
}
