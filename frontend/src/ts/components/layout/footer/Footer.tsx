import { JSXElement } from "solid-js";

import { getIsScreenshotting } from "../../../states/core";
import { isFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { isLoadingShown } from "../../core/PageSwitcher";
import { Keytips } from "./Keytips";
import { ThemeIndicator } from "./ThemeIndicator";

export function Footer(): JSXElement {
  return (
    <footer
      class={cn("relative text-xs text-sub", {
        "opacity-0": getIsScreenshotting(),
      })}
      data-focused={isFocusMode() ? "" : undefined}
      inert={isLoadingShown()}
    >
      <Keytips />

      <div
        class={cn("-m-2 flex justify-between gap-8 transition-opacity", {
          "opacity-0": isFocusMode(),
        })}
      >
        <div class="flex flex-col items-start xs:flex-row">
          <Button
            variant="text"
            text="source"
            fa={{
              icon: "fa-code",
              fixedWidth: true,
            }}
            href="https://github.com/radouane-tamouss/42-monkeytype"
          />
          {/* GPL-3.0: credit the project this is built on */}
          <Button
            variant="text"
            text="based on Monkeytype"
            fa={{
              icon: "fa-code-branch",
              fixedWidth: true,
            }}
            href="https://github.com/monkeytypegame/monkeytype"
          />
        </div>
        <div class="flex flex-col items-end text-right lg:flex-row">
          <ThemeIndicator />
        </div>
      </div>
    </footer>
  );
}
