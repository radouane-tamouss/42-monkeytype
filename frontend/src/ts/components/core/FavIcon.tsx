import { Link } from "@solidjs/meta";
import { createMemo, JSXElement } from "solid-js";

import { Theme } from "../../constants/themes";
import { ftDigitsPath } from "../common/FtMark";

export function FavIcon(props: { theme: Theme }): JSXElement {
  const icon = createMemo<string>(() => {
    let { main, bg } = props.theme;
    if (bg === main) {
      bg = "#111";
      main = "#eee";
    }

    // a square keycap: the keyboard outline is too fine at this size
    const svgPre = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -60 300 300">
      <rect y="-60" width="300" height="300" rx="75" fill="${main}"/>
      <path d="${ftDigitsPath}" fill="none" stroke="${bg}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    `;
    return `data:image/svg+xml;base64,${btoa(svgPre)}`;
  });

  return (
    <Link id="favicon" rel="shortcut icon" type="image/svg+xml" href={icon()} />
  );
}
