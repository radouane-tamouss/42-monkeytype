import { arcadeGames } from "../play/arcade-info";
import { quickGamePage, seoPages, SITE_NAME } from "../constants/seo";

const pages = [
  ...seoPages,
  ...Object.entries(arcadeGames).map(([id, game]) => quickGamePage(id, game)),
];

let defaultDescription: string | undefined;

/** Gives a game page its own tab title and description. False for others. */
export function applySeo(path: string): boolean {
  const tag = document.querySelector('meta[name="description"]');
  defaultDescription ??= tag?.getAttribute("content") ?? "";
  const page = pages.find((it) => it.path === path);
  tag?.setAttribute("content", page?.description ?? defaultDescription);
  if (page === undefined) return false;
  document.title = `${page.title} | ${SITE_NAME}`;
  return true;
}
