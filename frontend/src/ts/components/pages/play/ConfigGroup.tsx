import { For, JSXElement } from "solid-js";

import { Button } from "../../common/Button";

export function ConfigGroup<T extends string | number>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onSelect: (value: T) => void;
}): JSXElement {
  return (
    <div
      role="group"
      aria-label={props.label}
      class="flex rounded bg-sub-alt px-2"
    >
      <For each={props.options}>
        {(option) => (
          <Button
            variant="text"
            class="px-2 py-3"
            text={`${option}`}
            active={props.value === option}
            onClick={() => props.onSelect(option)}
          />
        )}
      </For>
    </div>
  );
}
