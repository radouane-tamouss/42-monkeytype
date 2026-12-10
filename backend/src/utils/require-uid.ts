import { Request, Response } from "express";

import { verifyIdToken } from "./auth";
import { isFtAuthEnabled } from "./ft-api";

/** For plain express routes: the signed in user, or a 401 response. */
export async function requireUid(
  req: Request,
  res: Response,
): Promise<string | undefined> {
  const header = req.headers.authorization;
  if (header === undefined || !header.startsWith("Bearer ")) {
    res.status(401).json({ message: "Authentication required" });
    return undefined;
  }
  try {
    const decoded = await verifyIdToken(header.slice("Bearer ".length));
    // 42 students only, as on the ts-rest routes
    if (isFtAuthEnabled() && decoded["ft42"] !== true) {
      res.status(401).json({ message: "Sign in with 42 required" });
      return undefined;
    }
    return decoded.uid;
  } catch {
    res.status(401).json({ message: "Invalid authentication" });
    return undefined;
  }
}
