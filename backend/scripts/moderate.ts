import "dotenv/config";
import { getLiveConfiguration } from "../src/init/configuration";
import * as db from "../src/init/db";
import * as RedisClient from "../src/init/redis";
import * as Moderation from "../src/services/moderation";

const USAGE = `usage: pnpm --filter @monkeytype/backend moderate <command>
  flags                      latest suspicious submissions
  ban <login>                ban and take off the leaderboards
  unban <login>
  badge <login> <id>         give and show a badge, 18 is Maintainer
  remove-scores <login> --yes  delete all results and personal bests`;

async function run(): Promise<void> {
  const [command, name, extra] = process.argv.slice(2);
  const needsName = ["ban", "unban", "badge", "remove-scores"].includes(
    command ?? "",
  );
  if (
    (!needsName && command !== "flags") ||
    (needsName && (name ?? "") === "")
  ) {
    throw new Error(USAGE);
  }
  const badgeId = Number(extra);
  if (command === "badge" && !(Number.isInteger(badgeId) && badgeId > 0)) {
    throw new Error(USAGE);
  }
  if (command === "remove-scores" && extra !== "--yes") {
    throw new Error(`This can't be undone, add --yes to confirm\n${USAGE}`);
  }

  await db.connect();
  // without redis the daily and weekly boards would silently keep the entries
  await RedisClient.connect();
  if (!RedisClient.isConnected()) throw new Error("Redis is not reachable");
  const configuration = await getLiveConfiguration();

  if (command === "flags") {
    console.table(await Moderation.getFlags());
    return;
  }
  if (command === "badge") {
    await Moderation.grantBadge(name as string, badgeId);
  } else if (command === "remove-scores") {
    await Moderation.removeScores(name as string, configuration);
  } else {
    await Moderation.setBanned(
      name as string,
      command === "ban",
      configuration,
    );
  }
  console.log(`done: ${command} ${name}`);
}

run().then(
  () => process.exit(0),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
