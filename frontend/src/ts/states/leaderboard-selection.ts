import { AttackDifficultySchema } from "@monkeytype/schemas/attack";
import { LanguageSchema } from "@monkeytype/schemas/languages";
import {
  NitroDifficultySchema,
  NitroScopeSchema,
} from "@monkeytype/schemas/nitro";
import { ModeSchema } from "@monkeytype/schemas/shared";
import { z } from "zod";
import { createLocalStorageSignal } from "../hooks/createLocalStorageSignal";

import { get as getServerConfiguration } from "../ape/server-configuration";
import { SearchFlagSchema } from "../router/search-params";
import { getUserData } from "../queries/user";

export const pageSize = 50;

const FtScopeSchema = z.enum(["campus", "promo"]);

export type LeaderboardType = Selection["type"];
const XpSelection = z.object({
  type: z.literal("weekly"),
  friendsOnly: z.boolean(),
  ftScope: FtScopeSchema.optional(),
  previous: z.boolean(),
  language: z.never().optional(),
  mode: z.never().optional(),
  mode2: z.never().optional(),
  difficulty: z.never().optional(),
  words: z.never().optional(),
  level: z.never().optional(),
  scope: z.never().optional(),
});
const AttackSelection = z.object({
  type: z.literal("attack"),
  friendsOnly: z.boolean(),
  ftScope: FtScopeSchema.optional(),
  previous: z.boolean(),
  difficulty: AttackDifficultySchema,
  language: z.never().optional(),
  mode: z.never().optional(),
  mode2: z.never().optional(),
  words: z.never().optional(),
  level: z.never().optional(),
  scope: z.never().optional(),
});
const RaceWordsSchema = z.enum(["10", "25", "50"]);
const RaceSelection = z.object({
  type: z.literal("race"),
  friendsOnly: z.boolean(),
  ftScope: FtScopeSchema.optional(),
  previous: z.boolean(),
  words: RaceWordsSchema,
  level: z.never().optional(),
  scope: z.never().optional(),
  difficulty: z.never().optional(),
  language: z.never().optional(),
  mode: z.never().optional(),
  mode2: z.never().optional(),
});
const SpeedSelection = z.object({
  type: z.enum(["daily", "allTime"]),
  friendsOnly: z.boolean(),
  ftScope: FtScopeSchema.optional(),
  previous: z.boolean(),
  mode: ModeSchema,
  mode2: z.string(),
  language: LanguageSchema,
  difficulty: z.never().optional(),
  words: z.never().optional(),
  level: z.never().optional(),
  scope: z.never().optional(),
});

const NitroSelection = z.object({
  type: z.literal("nitro"),
  friendsOnly: z.boolean(),
  ftScope: FtScopeSchema.optional(),
  previous: z.boolean(),
  level: NitroDifficultySchema,
  scope: NitroScopeSchema,
  difficulty: z.never().optional(),
  language: z.never().optional(),
  mode: z.never().optional(),
  mode2: z.never().optional(),
  words: z.never().optional(),
});

export const SelectionSchema = SpeedSelection.or(XpSelection)
  .or(AttackSelection)
  .or(RaceSelection)
  .or(NitroSelection)
  // separate literals, so checking the type narrows the selection
  .or(NitroSelection.extend({ type: z.literal("spelling") }))
  .or(NitroSelection.extend({ type: z.literal("sprint") }));
export type Selection = z.infer<typeof SelectionSchema>;

/**
 * The leaderboards url search params. Takes strings in (see the router's
 * search serializer); an invalid value is dropped, falling back to its default.
 */
export const LeaderboardSearchSchema = z.object({
  type: z
    .enum([
      "allTime",
      "daily",
      "weekly",
      "attack",
      "race",
      "nitro",
      "spelling",
      "sprint",
    ])
    .optional()
    .catch(undefined),
  mode: ModeSchema.optional().catch(undefined),
  mode2: z.string().optional().catch(undefined),
  language: LanguageSchema.optional().catch(undefined),
  difficulty: AttackDifficultySchema.optional().catch(undefined),
  words: RaceWordsSchema.optional().catch(undefined),
  level: NitroDifficultySchema.optional().catch(undefined),
  scope: NitroScopeSchema.optional().catch(undefined),
  yesterday: SearchFlagSchema,
  lastWeek: SearchFlagSchema,
  friendsOnly: SearchFlagSchema,
  /** my 42 campus or promo only */
  ftScope: FtScopeSchema.optional().catch(undefined),
  /** 1-based */
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  /** jump to the page containing the user once their rank is known */
  goToUserPage: SearchFlagSchema,
});
export type LeaderboardSearch = z.infer<typeof LeaderboardSearchSchema>;

// the last shown selection, used when opening the leaderboards without one.
// the leaderboards page sets it (useLeaderboardSearch)
const [getLastSelection, setLastSelection] = lsSelection();
export { setTypingSelection as setLastSelection };

/** The typing boards are the main ones, the others belong to the games. */
export function isTyping(selection: Selection): boolean {
  return ["allTime", "daily", "weekly"].includes(selection.type);
}

// a game's board is not remembered: leaderboards open on typing
function setTypingSelection(selection: Selection): void {
  if (isTyping(selection)) setLastSelection(selection);
}

/** The search params showing `selection` on the 0-based `page`. */
export function toLeaderboardSearch(
  selection: Selection,
  page = 0,
): LeaderboardSearch {
  const previous = selection.previous ? true : undefined;
  return {
    type: selection.type,
    mode: selection.mode,
    mode2: selection.mode2,
    language: selection.language,
    difficulty: selection.difficulty,
    words: selection.words,
    level: selection.level,
    scope: selection.scope,
    page: page + 1,
    lastWeek: selection.type === "weekly" ? previous : undefined,
    yesterday: selection.type === "daily" ? previous : undefined,
    friendsOnly: selection.friendsOnly ? true : undefined,
    ftScope: selection.ftScope,
  };
}

/** Search params with the last shown selection, if `search` has no selection. */
export function getMissingLeaderboardSearch(
  search: LeaderboardSearch,
): LeaderboardSearch | undefined {
  if (search.type !== undefined) return undefined;
  return toLeaderboardSearch(getLastSelection());
}

/** Whether only some of the players are listed, ranked among themselves. */
export function isFiltered(selection: Selection): boolean {
  if (!isTyping(selection)) return false;
  return selection.friendsOnly || selection.ftScope !== undefined;
}

/** The selection `search` shows (filters need a signed in user). */
export function toSelection(search: LeaderboardSearch): Selection {
  if (search.type === undefined) return getLastSelection();
  const friendsOnly =
    (search.friendsOnly ?? false) &&
    getUserData() !== undefined &&
    getServerConfiguration()?.connections.enabled !== false;

  const ftScope = getUserData() !== undefined ? search.ftScope : undefined;

  if (search.type === "weekly") {
    return {
      type: "weekly",
      friendsOnly,
      ftScope,
      previous: search.lastWeek ?? false,
    };
  }
  if (search.type === "attack") {
    return {
      type: "attack",
      friendsOnly: false,
      previous: false,
      difficulty: search.difficulty ?? "normal",
    };
  }
  if (search.type === "race") {
    return {
      type: "race",
      friendsOnly: false,
      previous: false,
      words: search.words ?? "25",
    };
  }
  if (
    search.type === "nitro" ||
    search.type === "spelling" ||
    search.type === "sprint"
  ) {
    return {
      type: search.type,
      friendsOnly: false,
      previous: false,
      level: search.level ?? "normal",
      scope: search.scope ?? "daily",
    };
  }
  return {
    type: search.type,
    friendsOnly,
    ftScope,
    mode: search.mode ?? "time",
    mode2: search.mode2 ?? "15",
    language: search.language ?? "english",
    previous: search.type === "daily" && (search.yesterday ?? false),
  };
}

function lsSelection(): ReturnType<typeof createLocalStorageSignal<Selection>> {
  return createLocalStorageSignal<Selection>({
    key: "leaderboardSelector",
    schema: SelectionSchema,
    fallback: {
      type: "allTime",
      mode: "time",
      mode2: "15",
      language: "english",
      friendsOnly: false,
      previous: false,
    },
    migrate: (value) => {
      if (value === null || typeof value !== "object") {
        return {} as Selection;
      }
      const result = value as Selection;
      if ("lastWeek" in result) {
        delete result["lastWeek"];
        result.previous = true;
      } else if ("yesterday" in result) {
        delete result["yesterday"];
        result.previous = true;
      }

      if (!["daily", "allTime"].includes(result.type)) {
        delete result.mode;
        delete result.mode2;
        delete result.language;
      }
      if (result.type !== "attack") {
        delete result.difficulty;
      }
      if (result.type !== "race") {
        delete result.words;
      }
      if (!["nitro", "spelling", "sprint"].includes(result.type)) {
        delete result.level;
        delete result.scope;
      }
      return result;
    },
  });
}
