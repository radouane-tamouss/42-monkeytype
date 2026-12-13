import { JSXElement } from "solid-js";

import { cn } from "../../../utils/cn";

export function RearCar(props: {
  x: number;
  y: number;
  scale: number;
  class?: string;
  lift?: number;
  spin?: number;
  fade?: number;
  smooth?: boolean;
}): JSXElement {
  return (
    <div
      class={cn(
        // sized by width, or by height on a flat picture
        "absolute w-[min(24cqw,40cqh)]",
        props.smooth &&
          "transition-[left,transform] duration-150 ease-out motion-reduce:transition-none",
        props.class,
      )}
      style={{
        left: `${props.x}%`,
        top: `${props.y}%`,
        transform: `translate(-50%, -100%) translateY(${-(props.lift ?? 0)}%) rotate(${props.spin ?? 0}deg) scale(${0.1 + props.scale * 0.9})`,
        "transform-origin": "50% 100%",
        opacity: props.fade ?? 1,
      }}
    >
      <svg viewBox="0 0 80 46" aria-hidden="true" class="block w-full">
        <ellipse cx="40" cy="43" rx="38" ry="3" class="fill-bg/70"></ellipse>
        {/* tyres */}
        <rect x="5" y="30" width="12" height="14" rx="3" class="fill-bg"></rect>
        <rect
          x="63"
          y="30"
          width="12"
          height="14"
          rx="3"
          class="fill-bg"
        ></rect>
        {/* roof and rear window */}
        <path
          d="M17 22 L22 9 Q24 5 30 5 L50 5 Q56 5 58 9 L63 22 Z"
          fill="currentColor"
        ></path>
        <path
          d="M24 20 L27 10 Q28 8 31 8 L49 8 Q52 8 53 10 L56 20 Z"
          class="fill-bg/85"
        ></path>
        <path d="M26 19 L29 10 L33 10 L30 19 Z" class="fill-text/20"></path>
        {/* body */}
        <path
          d="M3 33 L4 25 Q5 21 10 21 L70 21 Q75 21 76 25 L77 33 Q77 37 72 37 L8 37 Q3 37 3 33 Z"
          fill="currentColor"
        ></path>
        <path d="M4 27 L76 27" class="stroke-bg/30 stroke-[0.8]"></path>
        {/* spoiler */}
        <rect
          x="14"
          y="17"
          width="52"
          height="3"
          rx="1.5"
          fill="currentColor"
        ></rect>
        <rect x="18" y="19" width="3" height="4" class="fill-bg/60"></rect>
        <rect x="59" y="19" width="3" height="4" class="fill-bg/60"></rect>
        {/* tail lights, plate, exhausts */}
        <rect
          x="7"
          y="23"
          width="20"
          height="5"
          rx="2"
          class="fill-error"
        ></rect>
        <rect
          x="53"
          y="23"
          width="20"
          height="5"
          rx="2"
          class="fill-error"
        ></rect>
        <rect
          x="9"
          y="24"
          width="16"
          height="1.5"
          rx="0.75"
          class="fill-text/70"
        ></rect>
        <rect
          x="55"
          y="24"
          width="16"
          height="1.5"
          rx="0.75"
          class="fill-text/70"
        ></rect>
        <rect
          x="32"
          y="29"
          width="16"
          height="6"
          rx="1"
          class="fill-text"
        ></rect>
        <circle cx="21" cy="36" r="2.4" class="fill-sub"></circle>
        <circle cx="59" cy="36" r="2.4" class="fill-sub"></circle>
      </svg>
    </div>
  );
}

/** The picture shared by the typing games: sky, sun, skyline, grid and road. */
