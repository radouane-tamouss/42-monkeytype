import { Link } from "@tanstack/solid-router";
import { z } from "zod";

import { addBanner } from "../states/banners";
import { LocalStorageWithSchema } from "../utils/local-storage-with-schema";

/** Raise to show the banner again after a new announcement. */
const VERSION = 2;

const seenVersion = new LocalStorageWithSchema({
  key: "seenWhatsNew",
  schema: z.number(),
  fallback: 0,
});

/** Announces the features added by this edition, until the user closes it. */
export function show(): void {
  if (seenVersion.get() >= VERSION) return;

  addBanner({
    level: "success",
    icon: "fas fa-bullhorn",
    // a function: built when the banner renders, inside the router context.
    // Building the Link here, outside it, throws
    customContent: () => (
      <>
        New game: <Link to="/play/nitro">Nitro</Link>. Type to drive through
        traffic and top the daily board.{" "}
        <Link to="/about">See what&apos;s new</Link>
      </>
    ),
    onClose: () => {
      seenVersion.set(VERSION);
    },
  });
}
