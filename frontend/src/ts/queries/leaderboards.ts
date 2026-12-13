import {
  GetLeaderboardQuery,
  GetLeaderboardRankQuery,
} from "@monkeytype/contracts/leaderboards";
import { queryOptions } from "@tanstack/solid-query";
import Ape from "../ape";
import { fetchAttackLeaderboard, fetchAttackRank } from "../ape/attack";
import { fetchGameBoard } from "../ape/games";
import { fetchNitroBoard } from "../ape/nitro";
import { fetchRaceLeaderboard, fetchRaceRank } from "../ape/race";
import {
  isFiltered,
  pageSize,
  Selection,
} from "../states/leaderboard-selection";

const queryKeys = {
  root: (options: Selection & { userSpecific?: true }) => [
    //don't use baseKey, we require the key to have the options at the same position for user and non user specific
    options.userSpecific === true || isFiltered(options)
      ? "user"
      : "leaderboard",
    "leaderboard",
    options.type,
    {
      mode: options.mode,
      mode2: options.mode2,
      language: options.language,
      difficulty: options.difficulty,
      words: options.words,
      level: options.level,
      scope: options.scope,
      friendsOnly: options.friendsOnly,
      ftScope: options.ftScope,
      previous: options.previous,
    },
  ],
  data: (options: Selection & { page: number }) => [
    ...queryKeys.root(options),
    { page: options.page },
  ],
  rank: (options: Selection) =>
    queryKeys.root({ ...options, userSpecific: true }), //rank is always user specific
};

export const getLeaderboardQueryOptions = (
  options: Selection & {
    page: number;
  }, // oxlint-disable-next-line typescript/explicit-function-return-type
) =>
  queryOptions({
    queryKey: queryKeys.data(options),
    queryFn: async () => {
      if (options.type === "attack") {
        return fetchAttackLeaderboard(
          options.difficulty,
          options.page,
          pageSize,
        );
      }

      if (options.type === "spelling" || options.type === "sprint") {
        const board = await fetchGameBoard(
          options.type,
          options.scope,
          options.level,
        );
        if (board === null) throw new Error("Failed to get game leaderboard");
        const start = options.page * pageSize;
        return {
          count: board.entries.length,
          entries: board.entries.slice(start, start + pageSize),
        };
      }

      if (options.type === "nitro") {
        // the whole board comes at once, the page shows a slice of it
        const board = await fetchNitroBoard(options.scope, options.level);
        if (board === null) throw new Error("Failed to get nitro leaderboard");
        const start = options.page * pageSize;
        return {
          count: board.entries.length,
          entries: board.entries.slice(start, start + pageSize),
        };
      }

      if (options.type === "race") {
        return fetchRaceLeaderboard(options.words, options.page, pageSize);
      }

      const baseQuery = {
        friendsOnly: options.friendsOnly ? true : undefined,
        ftScope: options.ftScope,
        pageSize,
        page: options.page,
      };

      let request;

      if (options.type === "weekly") {
        request = Ape.leaderboards.getWeeklyXp({
          query: {
            ...baseQuery,
            weeksBefore: options.previous ? 1 : undefined,
          },
        });
      } else {
        const modeQuery: GetLeaderboardQuery = {
          ...baseQuery,
          mode: options.mode,
          mode2: options.mode2,
          language: options.language,
        };

        if (options.type === "allTime") {
          request = Ape.leaderboards.get({ query: modeQuery });
        } else {
          request = Ape.leaderboards.getDaily({
            query: {
              ...modeQuery,
              daysBefore: options.previous ? 1 : undefined,
            },
          });
        }
      }

      const response = await request;
      if (response.status !== 200) {
        throw new Error(
          `Failed to get ${options.type} leaderboard data: ${
            response.body.message
          }`,
        );
      }

      return response.body.data;
    },
    //5 minutes for alltime, one minute for others
    staleTime: options.type === "allTime" ? 1000 * 60 * 5 : 1000 * 60,
  });

// oxlint-disable-next-line typescript/explicit-function-return-type
export const getRankQueryOptions = (options: Selection) =>
  queryOptions({
    queryKey: queryKeys.rank(options),
    queryFn: async () => {
      if (options.type === "attack") {
        return fetchAttackRank(options.difficulty);
      }
      if (options.type === "spelling" || options.type === "sprint") {
        const board = await fetchGameBoard(
          options.type,
          options.scope,
          options.level,
        );
        if (board === null) throw new Error("Failed to get game rank");
        return board.me;
      }
      if (options.type === "nitro") {
        const board = await fetchNitroBoard(options.scope, options.level);
        if (board === null) throw new Error("Failed to get nitro rank");
        return board.me;
      }
      if (options.type === "race") {
        return fetchRaceRank(options.words);
      }

      let request;
      if (options.type === "weekly") {
        request = Ape.leaderboards.getWeeklyXpRank({
          query: {
            friendsOnly: options.friendsOnly ? true : undefined,
            ftScope: options.ftScope,
            weeksBefore: options.previous ? 1 : undefined,
          },
        });
      } else {
        const baseQuery: GetLeaderboardRankQuery = {
          mode: options.mode,
          mode2: options.mode2,
          language: options.language,
          friendsOnly: options.friendsOnly ? true : undefined,
          ftScope: options.ftScope,
        };
        if (options.type === "allTime") {
          request = Ape.leaderboards.getRank({ query: baseQuery });
        } else {
          request = Ape.leaderboards.getDailyRank({
            query: {
              ...baseQuery,
              daysBefore: options.previous ? 1 : undefined,
            },
          });
        }
      }

      const response = await request;
      if (response.status !== 200) {
        throw new Error(
          `Failed to get ${options.type} leaderboard rank: ${
            response.body.message
          }`,
        );
      }
      return response.body.data;
    },
    //5 minutes for alltime, one minute for others
    staleTime: options.type === "allTime" ? 1000 * 60 * 5 : 1000 * 60,
  });
