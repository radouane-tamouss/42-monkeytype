/**
 * The site is one page drawn by scripts. This gives each public page its own
 * HTML file with its title and description, and writes the sitemap.
 *
 *   node frontend/scripts/seo.ts <dist folder> <site address>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { quickGamePage, seoPages, SITE_NAME } from "../src/ts/constants/seo.ts";
import { arcadeGames } from "../src/ts/play/arcade-info.ts";

const [dist, address] = process.argv.slice(2);
if (dist === undefined || address === undefined) {
  throw new Error("usage: node seo.ts <dist folder> <site address>");
}
const site = address.replace(/\/+$/, "");

const pages = [
  ...seoPages,
  ...Object.entries(arcadeGames).map(([id, game]) => quickGamePage(id, game)),
];

const escape = (text: string): string =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

/** Links between the games, for crawlers and for browsers without scripts. */
const links = pages
  .map((page) => `<li><a href="${page.path}">${escape(page.title)}</a></li>`)
  .join("");

const template = readFileSync(join(dist, "index.html"), "utf8");

for (const page of pages) {
  const title = escape(`${page.title} | ${SITE_NAME}`);
  const description = escape(page.description);
  const url = `${site}${page.path}`;
  const data = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: page.title,
    description: page.description,
    url,
    genre: "Typing game",
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  }).replaceAll("<", "\\u003c");

  // the minifier may drop quotes, so tags are removed and written again
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(
      /<meta\s[^>]*?(?:name|property)=["']?(?:name|description|og:title|og:description|og:url|twitter:title)(?=["'\s/>])[^>]*?(?:content=(?:"[^"]*"|'[^']*'|[^\s>]+))[^>]*>/gi,
      "",
    )
    .replace(
      /<\/head>/i,
      () =>
        `<title>${title}</title>` +
        `<meta name="description" content="${description}">` +
        `<link rel="canonical" href="${url}">` +
        `<meta property="og:type" content="website">` +
        `<meta property="og:title" content="${title}">` +
        `<meta property="og:description" content="${description}">` +
        `<meta property="og:url" content="${url}">` +
        `<meta name="twitter:title" content="${title}">` +
        `<script type="application/ld+json">${data}</script></head>`,
    )
    .replace(
      /<\/body>/i,
      () =>
        `<noscript><h1>${escape(page.title)}</h1><p>${description}</p>` +
        `<ul>${links}</ul></noscript></body>`,
    );

  const file = join(dist, `${page.path.slice(1)}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

writeFileSync(
  join(dist, "sitemap.xml"),
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...pages.map((page) => `  <url><loc>${site}${page.path}</loc></url>`),
    "</urlset>",
    "",
  ].join("\n"),
);
writeFileSync(
  join(dist, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`,
);
console.log(`wrote ${pages.length} pages for ${site}`);
