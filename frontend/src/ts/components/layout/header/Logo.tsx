import { Link } from "@tanstack/solid-router";
import { JSXElement } from "solid-js";

import { getRoutePage } from "../../../states/router";
import { isFocusMode } from "../../../states/test";
import { restartTest } from "../../../test/test-logic";
import { cn } from "../../../utils/cn";
import { FtMark } from "../../common/FtMark";

export function Logo(): JSXElement {
  return (
    <Link
      to="/"
      class="group/logo -m-2 flex h-6 w-max gap-2 rounded-[0.8rem] p-2"
      aria-label="42 Monkeytype Home"
      style={{
        "box-sizing": "content-box",
        "font-family": "Lexend Deca ,sans-serif",
      }}
      data-ui-element="logo"
      onClick={() => {
        if (getRoutePage() === "test") void restartTest();
      }}
    >
      <FtMark
        class={cn("h-full text-main transition-colors", {
          "text-sub": isFocusMode(),
        })}
      />
      <div class="hidden h-6 place-content-center text-[2rem] leading-0 sm:grid">
        <div
          class={cn(
            "-mt-[1.65em] hidden pl-[0.5em] text-[0.315em] leading-0 text-sub transition-colors duration-125 group-focus-visible/logo:text-transparent lg:block",
            {
              "text-transparent": isFocusMode(),
            },
          )}
          data-ui-element="logoSubtext"
        >
          42 network
        </div>
        <h1
          class={cn("-mt-[0.11em] text-text transition-colors duration-250", {
            "text-sub": isFocusMode(),
          })}
          data-ui-element="logoText"
        >
          monkeytype
        </h1>
      </div>
    </Link>
  );
}
