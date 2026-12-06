import { Binary } from "mongodb";
import * as db from "../init/db";
import type { FtPhoto, FtUser } from "../utils/ft-api";

type DBFtProfile = Omit<FtUser, "id" | "email"> & {
  uid: string;
  ftId: number;
  updatedAt: number;
};

type DBFtPhoto = { uid: string; type: string; data: Binary };

export async function upsert(uid: string, user: FtUser): Promise<void> {
  const { id, login, image, campus, promo } = user;
  await db.collection<DBFtProfile>("ft-profiles").updateOne(
    { uid },
    {
      $set: {
        uid,
        ftId: id,
        login,
        image,
        campus,
        promo,
        updatedAt: Date.now(),
      },
    },
    { upsert: true },
  );
}

export async function savePhoto(uid: string, photo: FtPhoto): Promise<void> {
  await db
    .collection<DBFtPhoto>("ft-photos")
    .updateOne(
      { uid },
      { $set: { uid, type: photo.type, data: new Binary(photo.data) } },
      { upsert: true },
    );
}

export async function getPhoto(uid: string): Promise<FtPhoto | null> {
  const found = await db.collection<DBFtPhoto>("ft-photos").findOne({ uid });
  if (found === null) return null;
  return { type: found.type, data: Buffer.from(found.data.buffer) };
}

export async function deleteByUid(uid: string): Promise<void> {
  await db.collection<DBFtProfile>("ft-profiles").deleteOne({ uid });
  await db.collection<DBFtPhoto>("ft-photos").deleteOne({ uid });
}
