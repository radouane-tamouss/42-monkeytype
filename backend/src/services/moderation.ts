import { Configuration } from "@monkeytype/schemas/configuration";
import * as LeaderboardsDAL from "../dal/leaderboards";
import { addImportantLog, getLogsCollection } from "../dal/logs";
import * as ResultDAL from "../dal/result";
import * as UserDAL from "../dal/user";
import { purgeUserFromDailyLeaderboards } from "../utils/daily-leaderboards";
import MonkeyError from "../utils/error";
import { purgeUserFromXpLeaderboards } from "./weekly-xp-leaderboard";

const FLAG_EVENTS = [
  "anticheat_rejected",
  "incorrect_result_hash",
  "duplicate_result",
  "invalid_result_spacing",
  "highwpm_user_result",
  "nitro_rejected",
];

export type Flag = {
  time: string;
  name: string;
  event: string;
  details: string;
};

/** The latest suspicious submissions, newest first. */
export async function getFlags(limit = 30): Promise<Flag[]> {
  const logs = await getLogsCollection()
    .find({ event: { $in: FLAG_EVENTS } })
    .sort({ timestamp: -1 })
    .limit(limit)
    .toArray();
  const users = await UserDAL.getUsersCollection()
    .find(
      { uid: { $in: logs.map((it) => it.uid) } },
      { projection: { uid: true, name: true } },
    )
    .toArray();
  const names = new Map(users.map((it) => [it.uid, it.name]));

  return logs.map((it) => ({
    time: new Date(it.timestamp).toISOString(),
    name: names.get(it.uid) ?? it.uid,
    event: it.event,
    details: JSON.stringify(it.message).slice(0, 200),
  }));
}

/** Bans or unbans a student. Banning takes them off every leaderboard. */
export async function setBanned(
  name: string,
  banned: boolean,
  configuration: Configuration,
): Promise<void> {
  const uid = await getUid(name);
  await UserDAL.setBanned(uid, banned);
  if (banned) await purgeFromRecentBoards(uid, configuration);
  await LeaderboardsDAL.rebuildAllTime();
  await addImportantLog("user_ban_toggled", { banned }, uid);
}

/**
 * Deletes every result and personal best of a student and takes them off the
 * leaderboards. The account stays.
 */
export async function removeScores(
  name: string,
  configuration: Configuration,
): Promise<void> {
  const uid = await getUid(name);
  await ResultDAL.deleteAll(uid);
  await UserDAL.clearPb(uid);
  await purgeFromRecentBoards(uid, configuration);
  await LeaderboardsDAL.rebuildAllTime();
  await addImportantLog("user_scores_removed", {}, uid);
}

/** Gives a student a badge and shows it next to their name. */
export async function grantBadge(name: string, badgeId: number): Promise<void> {
  const uid = await getUid(name);
  const user = await UserDAL.getUser(uid, "grant badge");
  const others = (user.inventory?.badges ?? [])
    .filter((it) => it.id !== badgeId)
    .map(({ id }) => ({ id }));
  await UserDAL.getUsersCollection().updateOne(
    { uid },
    {
      $set: {
        "inventory.badges": [...others, { id: badgeId, selected: true }],
      },
    },
  );
  await LeaderboardsDAL.rebuildAllTime();
  await addImportantLog("user_badge_granted", { badgeId }, uid);
}

async function getUid(name: string): Promise<string> {
  const user = await UserDAL.findByName(name);
  if (user === undefined) throw new MonkeyError(404, `No user named ${name}`);
  return user.uid;
}

async function purgeFromRecentBoards(
  uid: string,
  configuration: Configuration,
): Promise<void> {
  await purgeUserFromDailyLeaderboards(uid, configuration.dailyLeaderboards);
  await purgeUserFromXpLeaderboards(uid, configuration.leaderboards.weeklyXp);
}
