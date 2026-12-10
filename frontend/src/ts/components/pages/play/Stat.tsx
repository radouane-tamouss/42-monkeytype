import { JSXElement } from "solid-js";

import { cn } from "../../../utils/cn";

/** One figure, laid out like the typing test's result stats. */
export function Stat(props: {
  label: string;
  value: string | number;
  big?: boolean;
}): JSXElement {
  return (
    <div>
      <div class={cn("text-sub", { "text-2xl": props.big })}>{props.label}</div>
      <div
        class={cn("text-3xl leading-tight text-main tabular-nums", {
          "text-6xl": props.big,
        })}
      >
        {props.value}
      </div>
    </div>
  );
}
