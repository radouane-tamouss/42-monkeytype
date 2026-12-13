import { JSXElement } from "solid-js";

import { isFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";

/** The play modes' counterpart of the typing test's config bar. */
export function ConfigBar(props: {
  game: "race" | "attack" | "nitro" | "spelling" | "sprint";
  children?: JSXElement;
}): JSXElement {
  return (
    <div
      class={cn(
        "flex flex-wrap items-start justify-center gap-4 text-em-sm transition-opacity duration-125",
        { "pointer-events-none opacity-0": isFocusMode() },
      )}
    >
      <nav aria-label="Game" class="flex rounded bg-sub-alt px-2">
        <Button
          variant="text"
          to="/play/race"
          class={cn("px-2 py-3", { "text-main": props.game === "race" })}
          text="race"
          fa={{ icon: "fa-flag-checkered", fixedWidth: true }}
        />
        <Button
          variant="text"
          to="/play/attack"
          class={cn("px-2 py-3", { "text-main": props.game === "attack" })}
          text="attack"
          fa={{ icon: "fa-crosshairs", fixedWidth: true }}
        />
        <Button
          variant="text"
          to="/play/nitro"
          class={cn("px-2 py-3", { "text-main": props.game === "nitro" })}
          text="nitro"
          fa={{ icon: "fa-bolt", fixedWidth: true }}
        />
        <Button
          variant="text"
          to="/play/spelling"
          class={cn("px-2 py-3", { "text-main": props.game === "spelling" })}
          text="spelling"
          fa={{ icon: "fa-volume-up", fixedWidth: true }}
        />
        <Button
          variant="text"
          to="/play/sprint"
          class={cn("px-2 py-3", { "text-main": props.game === "sprint" })}
          text="c sprint"
          fa={{ icon: "fa-code", fixedWidth: true }}
        />
      </nav>
      {props.children}
    </div>
  );
}
