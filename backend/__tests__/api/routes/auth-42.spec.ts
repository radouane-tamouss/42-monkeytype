import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import auth42 from "../../../src/api/routes/auth-42";

vi.mock("../../../src/services/ft-account", () => ({
  signInFtUser: vi.fn().mockResolvedValue("test-token"),
}));

vi.mock("../../../src/utils/ft-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../src/utils/ft-api")>()),
  fetchFtUser: vi.fn().mockResolvedValue({ user: {}, photo: null }),
}));

const app = express().use("/auth/42", auth42);
const nonce = "00000000-0000-4000-8000-000000000000";
const frontend = "http://127.0.0.1:3000";

describe("42 login", () => {
  beforeEach(() => {
    vi.stubEnv("MODE", "dev");
    vi.stubEnv("FT_CLIENT_ID", "test-id");
    vi.stubEnv("FT_CLIENT_SECRET", "test-secret");
    vi.stubEnv("FT_FRONTEND_URL", "http://localhost:3000");
    vi.stubEnv("FT_REDIRECT_URI", "http://localhost:5005/auth/42/callback");
  });

  afterEach(() => vi.unstubAllEnvs());

  it("sets the OAuth cookie on the callback host and returns to the initiating frontend", async () => {
    const start = await request(app)
      .get("/auth/42/login")
      .set("Host", "127.0.0.1:5005")
      .query({ nonce, origin: frontend })
      .expect(302);
    const login = new URL(String(start.headers["location"]));
    expect(login.origin).toBe("http://localhost:5005");

    const authorize = await request(app)
      .get(login.pathname + login.search)
      .set("Host", login.host)
      .expect(302);
    const state = new URL(
      String(authorize.headers["location"]),
    ).searchParams.get("state");
    const cookie =
      String(authorize.headers["set-cookie"]?.[0]).split(";")[0] ?? "";

    const callback = await request(app)
      .get("/auth/42/callback")
      .set("Host", login.host)
      .set("Cookie", cookie)
      .query({ state, code: "test-code" })
      .expect(302);
    expect(callback.headers["location"]).toBe(
      `${frontend}/login#ft_token=test-token&ft_nonce=${nonce}`,
    );
  });

  it("rejects arbitrary frontend origins", async () => {
    const response = await request(app)
      .get("/auth/42/login")
      .query({ origin: "https://example.org" })
      .expect(302);
    expect(new URL(String(response.headers["location"])).origin).toBe(
      "http://localhost:3000",
    );
  });
});
