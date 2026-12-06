import { UserNameSchema } from "@monkeytype/schemas/users";
import * as BlocklistDal from "../dal/blocklist";
import * as FtProfilesDal from "../dal/ft-profiles";
import * as UserDAL from "../dal/user";
import * as db from "../init/db";
import FirebaseAdmin from "../init/firebase-admin";
import { isFirebaseError } from "../utils/error";
import type { FtPhoto, FtUser } from "../utils/ft-api";

/**
 * Creates or refreshes the account of a student 42 just authenticated, and
 * returns a Firebase custom token that signs the browser in to it.
 */
export async function signInFtUser(
  user: FtUser,
  photo: FtPhoto | null,
  backendUrl: string,
): Promise<string> {
  const uid = `ft42_${user.id}`;
  const exists =
    (await db.collection("users").countDocuments({ uid }, { limit: 1 })) > 0;
  const name = exists ? undefined : await pickName(uid, user);

  if (
    name !== undefined &&
    (await BlocklistDal.contains({ name, email: user.email }))
  ) {
    throw new Error(`Blocked 42 user ${user.login}`);
  }

  await saveAuthUser(uid, user);
  if (name !== undefined) await UserDAL.addUser(name, user.email, uid);
  // kept on the user document, where profiles and leaderboards read it
  const ftAvatar = await storePhoto(uid, photo, backendUrl);
  const fields = {
    ftAvatar,
    ftCampus: user.campus,
    ftPromo: user.promo,
  };
  const $set: Record<string, string> = {};
  const $unset: Record<string, ""> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === null) $unset[key] = "";
    else $set[key] = value;
  }
  await db.collection("users").updateOne(
    { uid },
    {
      ...(Object.keys($set).length > 0 && { $set }),
      ...(Object.keys($unset).length > 0 && { $unset }),
    },
  );
  await FtProfilesDal.upsert(uid, user);

  // the claim marks tokens that came through 42, see the auth middleware
  return FirebaseAdmin().auth().createCustomToken(uid, { ft42: true });
}

/**
 * Keeps our copy of the photo and returns its address. Without a new one, an
 * earlier copy stays.
 */
async function storePhoto(
  uid: string,
  photo: FtPhoto | null,
  backendUrl: string,
): Promise<string | null> {
  if (photo !== null) await FtProfilesDal.savePhoto(uid, photo);
  else if ((await FtProfilesDal.getPhoto(uid)) === null) return null;
  const url = new URL(`/auth/42/photo/${uid}`, backendUrl);
  // a new address makes browsers load a changed photo
  url.searchParams.set("v", `${Date.now()}`);
  return url.toString();
}

/** The intra login, or a variant of it if that name can't be used. */
async function pickName(uid: string, user: FtUser): Promise<string> {
  const suffix = `_${user.id}`;
  const candidates = [
    user.login,
    `${user.login.slice(0, 16 - suffix.length)}${suffix}`,
    `student${suffix}`,
  ];
  for (const candidate of candidates) {
    if (
      UserNameSchema.safeParse(candidate).success &&
      (await UserDAL.isNameAvailable(candidate, uid))
    ) {
      return candidate;
    }
  }
  throw new Error(`No username available for 42 user ${user.login}`);
}

async function saveAuthUser(uid: string, user: FtUser): Promise<void> {
  const auth = FirebaseAdmin().auth();
  const properties = {
    email: user.email,
    emailVerified: true,
    displayName: user.login,
    ...(user.image !== null && { photoURL: user.image }),
  };
  try {
    await auth.updateUser(uid, properties);
  } catch (e) {
    if (!isFirebaseError(e) || e.errorInfo.code !== "auth/user-not-found") {
      // oxlint-disable-next-line only-throw-error
      throw e;
    }
    await auth.createUser({ uid, ...properties });
  }
}
