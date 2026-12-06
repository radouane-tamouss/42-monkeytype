import { JSXElement } from "solid-js";

import { cn } from "../../utils/cn";

/** Keyboard outline with a slit on its left side, on a 300x180 box. */
const framePath =
  "M10 120v10a40 40 0 0 0 40 40h200a40 40 0 0 0 40-40V50a40 40 0 0 0-40-40H50a40 40 0 0 0-40 40v60";

/** Strokes of the "42", on the same box. */
export const ftDigitsPath =
  "M70 50v40h50M120 50v80M170 50h40a20 20 0 0 1 0 40h-20a20 20 0 0 0 0 40h40";

/** The site's mark: "42" typed on a keyboard. Takes the text color. */
export function FtMark(props: { class?: string }): JSXElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 300 180"
      class={cn("fill-none stroke-current stroke-[20]", props.class)}
      aria-hidden="true"
    >
      <path d={framePath}></path>
      <path
        d={ftDigitsPath}
        class="[stroke-linecap:round] [stroke-linejoin:round]"
      ></path>
    </svg>
  );
}
