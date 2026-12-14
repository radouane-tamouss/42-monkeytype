import { JSXElement } from "solid-js";

import { cn } from "../../../utils/cn";

// flat shapes in the theme's colours, each drawn in a 64x64 box: the accent for
// what you aim at, grey for the rest, and the error colour for danger only
const art = {
  apple: () => (
    <>
      <path
        class="fill-main"
        d="M32 18C24 10 8 14 8 32c0 14 9 26 16 26 3 0 5-2 8-2s5 2 8 2c7 0 16-12 16-26 0-18-16-22-24-14Z"
      ></path>
      <path class="fill-none stroke-sub stroke-4" d="M32 18V7"></path>
    </>
  ),
  orange: () => (
    <>
      <circle class="fill-main" cx="32" cy="32" r="27"></circle>
      <path
        class="stroke-bg stroke-3"
        d="M32 12v40M12 32h40M18 18l28 28M46 18 18 46"
      ></path>
      <circle class="fill-main" cx="32" cy="32" r="6"></circle>
    </>
  ),
  melon: () => (
    <>
      <path class="fill-main" d="M3 24h58c0 18-13 32-29 32S3 42 3 24Z"></path>
      <path
        class="stroke-bg stroke-4 [stroke-linecap:round]"
        d="M20 32v2M32 40v2M44 32v2"
      ></path>
    </>
  ),
  cherry: () => (
    <>
      <path
        class="fill-none stroke-sub stroke-4"
        d="M19 42C22 24 34 14 46 8M44 38c-2-14 0-22 2-30"
      ></path>
      <circle class="fill-main" cx="18" cy="47" r="13"></circle>
      <circle class="fill-main" cx="45" cy="45" r="13"></circle>
    </>
  ),
  pear: () => (
    <>
      <path
        class="fill-main"
        d="M32 10c-9 0-9 12-12 18-4 7-10 9-10 18 0 10 10 14 22 14s22-4 22-14c0-9-6-11-10-18-3-6-3-18-12-18Z"
      ></path>
      <path class="stroke-sub stroke-4" d="M32 11V3"></path>
    </>
  ),
  bomb: () => (
    <>
      <circle class="fill-error" cx="29" cy="38" r="22"></circle>
      <rect
        class="fill-error"
        x="36"
        y="12"
        width="14"
        height="12"
        rx="2"
      ></rect>
      <path
        class="fill-none stroke-sub stroke-3"
        d="M46 14c3-6 8-7 11-4"
      ></path>
      <path
        class="stroke-bg stroke-5 [stroke-linecap:round]"
        d="m20 29 18 18m0-18L20 47"
      ></path>
    </>
  ),
  star: () => (
    <path
      class="fill-text"
      d="m32 4 8 18 20 2-15 14 4 20-17-10-17 10 4-20L4 24l20-2Z"
    ></path>
  ),
  ice: () => (
    <path
      class="fill-none stroke-text stroke-5 [stroke-linecap:round]"
      d="M32 5v54M9 18l46 28M55 18 9 46M24 9l8 7 8-7M24 55l8-7 8 7"
    ></path>
  ),
  zombie: () => (
    <>
      <path
        class="fill-none stroke-sub stroke-7 [stroke-linecap:round]"
        d="m32 46-8 14m12-14 6 14M26 34 8 34M26 41 11 42"
      ></path>
      <path class="fill-sub" d="M22 30q10-6 20 0l-2 20H24Z"></path>
      <circle class="fill-sub" cx="30" cy="16" r="12"></circle>
      <circle class="fill-bg" cx="25" cy="14" r="3"></circle>
      <circle class="fill-bg" cx="34" cy="13" r="2"></circle>
    </>
  ),
  brute: () => (
    <>
      <path class="fill-text" d="M12 62V34q0-12 20-12t20 12v28Z"></path>
      <path class="fill-text" d="M18 8 8 2l4 16ZM46 8l10-6-4 16Z"></path>
      <circle class="fill-text" cx="32" cy="18" r="16"></circle>
      <path class="stroke-bg stroke-5" d="m21 13 8 5m14-5-8 5"></path>
      <path class="stroke-bg stroke-3" d="M23 27h18"></path>
    </>
  ),
  castle: () => (
    <>
      <path
        class="fill-sub"
        d="M6 62V14h9v7h7v-7h9v12h9v-6h5v6h5v-6h5v6h4v36Z"
      ></path>
      <path class="fill-bg" d="M22 62V48q0-9 10-9t10 9v14Z"></path>
      <path class="stroke-sub stroke-2" d="M10 14V2"></path>
      <path class="fill-main" d="m11 2 14 4-14 5Z"></path>
    </>
  ),
  balloon: () => <Balloon class="fill-main" />,
  greyBalloon: () => <Balloon class="fill-sub" />,
  gift: () => (
    <>
      <rect class="fill-text" x="8" y="26" width="48" height="34" rx="3"></rect>
      <rect class="fill-text" x="4" y="17" width="56" height="12" rx="3"></rect>
      <path class="stroke-main stroke-8" d="M32 17v43"></path>
      <path
        class="fill-none stroke-main stroke-4"
        d="M32 17C20 1 8 12 32 17c12-16 24-5 0 0"
      ></path>
    </>
  ),
} satisfies Record<string, () => JSXElement>;

export type ArtName = keyof typeof art;

function Balloon(props: { class: string }): JSXElement {
  return (
    <>
      <path
        class="fill-none stroke-sub stroke-2"
        d="M32 47c-6 6 6 9 0 16"
      ></path>
      <path
        class={props.class}
        d="M32 2c14 0 22 10 22 22S42 46 32 46 10 36 10 24 18 2 32 2Z"
      ></path>
      <path class={props.class} d="m32 43-5 8h10Z"></path>
    </>
  );
}

export function ActionArt(props: {
  name: ArtName;
  class?: string;
}): JSXElement {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      class={cn("block overflow-visible", props.class)}
    >
      {art[props.name]()}
    </svg>
  );
}
