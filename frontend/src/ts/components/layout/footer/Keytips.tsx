import { JSXElement, Show } from "solid-js";

import { getConfig } from "../../../config/store";
import { getRoutePage } from "../../../states/router";
import { isFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { CommandlineHotkey } from "../../core/hotkeys/CommandlineHotkey";
import { QuickRestartHotkey } from "../../core/hotkeys/QuickRestartHotkey";

export function Keytips(): JSXElement {
  return (
    <Show when={getConfig.showKeyTips}>
      <div
        class={cn("mb-8 flex flex-col items-center gap-2 transition-opacity", {
          "opacity-0": isFocusMode(),
        })}
      >
        <Show
          when={
            ![
              "play",
              "attack",
              "race",
              "nitro",
              "spelling",
              "sprint",
              "chain",
              "snake",
              "action",
              "tower",
              "sweeper",
              "bomb",
              "dungeon",
              "guess",
              "lastletter",
              "memory",
              "scramble",
              "arcade",
            ].includes(getRoutePage())
          }
        >
          <div class="flex items-center gap-2">
            <QuickRestartHotkey />
            <span>- restart test</span>
          </div>
        </Show>

        <div class="flex items-center gap-2">
          <CommandlineHotkey />
          <span>- command line</span>
        </div>
      </div>
    </Show>
  );
}
