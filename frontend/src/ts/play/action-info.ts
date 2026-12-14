import type { ActionId, ThingKind } from "@monkeytype/util/action";

import type { ArtName } from "../components/pages/play/ActionArt";

export type ActionInfo = {
  title: string;
  /** on the Play page and the start screen */
  cover: ArtName;
  blurb: string;
  rule: string;
  /** what each thing looks like, plain ones take turns */
  plain: ArtName[];
  special: Partial<Record<ThingKind, ArtName>>;
};

export const actionGames: Record<ActionId, ActionInfo> = {
  slice: {
    title: "fruit slicer",
    cover: "melon",
    blurb: "Slice flying fruit · dodge the bombs",
    rule: "Type a fruit's word to slice it before it falls. Never type a bomb's word. A star pays five times, a snowflake slows time.",
    plain: ["apple", "orange", "melon", "cherry", "pear"],
    special: { bomb: "bomb", gold: "star", ice: "ice" },
  },
  zombies: {
    title: "zombie siege",
    cover: "zombie",
    blurb: "Shoot the horde before it reaches your castle",
    rule: "Type a zombie's word to shoot it. The big ones take three words. A snowflake slows the horde.",
    plain: ["zombie"],
    special: { big: "brute", ice: "ice" },
  },
  balloons: {
    title: "balloon party",
    cover: "balloon",
    blurb: "Pop every balloon before it floats away",
    rule: "Type a balloon's word to pop it. A present pays five times, a snowflake slows time.",
    plain: ["balloon", "greyBalloon"],
    special: { gold: "gift", ice: "ice" },
  },
};
