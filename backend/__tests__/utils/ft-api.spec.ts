import { afterEach, describe, expect, it, vi } from "vitest";
import { __testing, getAuthorizeUrl } from "../../src/utils/ft-api";

const me = {
  id: 42,
  login: "jdoe",
  email: "jdoe@student.example.com",
  image: { link: "https://cdn.example.com/jdoe.jpg" },
  campus: [
    { id: 1, name: "Paris" },
    { id: 2, name: "Khouribga" },
  ],
  campus_users: [
    { campus_id: 1, is_primary: false },
    { campus_id: 2, is_primary: true },
  ],
};

describe("42 api", () => {
  it("keeps the photo and the primary campus", () => {
    expect(__testing.parseFtUser(me)).toEqual({
      id: 42,
      login: "jdoe",
      email: "jdoe@student.example.com",
      image: "https://cdn.example.com/jdoe.jpg",
      campus: "Khouribga",
      promo: null,
    });
  });

  it("names the promo after the pool", () => {
    const user = __testing.parseFtUser({
      ...me,
      pool_month: "September",
      pool_year: "2024",
    });
    expect(user.promo).toEqual("september 2024");
  });

  it("accepts a student without photo or campus", () => {
    const user = __testing.parseFtUser({
      id: 7,
      login: "x",
      email: "x@student.example.com",
      image: { link: null },
    });
    expect(user.image).toBeNull();
    expect(user.campus).toBeNull();
  });

  it("asks only for public data and sends the state", () => {
    const url = new URL(
      getAuthorizeUrl(
        { clientId: "id", clientSecret: "secret", redirectUri: "http://a/cb" },
        "abc",
      ),
    );
    expect(url.searchParams.get("scope")).toBe("public");
    expect(url.searchParams.get("state")).toBe("abc");
    expect(url.search).not.toContain("secret");
  });

  describe("photo", () => {
    afterEach(() => vi.unstubAllGlobals());
    const link = "https://cdn.intra.42.fr/users/a/jdoe.jpg";

    it("never sends the token to another host", async () => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      const photo = await __testing.fetchPhoto(
        [
          "https://evil.example.com/a.jpg",
          "http://cdn.intra.42.fr/a.jpg",
          null,
        ],
        "token",
      );
      expect(photo).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("keeps an image the server allows", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            new Response("img", { headers: { "content-type": "image/jpeg" } }),
          ),
      );
      const photo = await __testing.fetchPhoto([link], "token");
      expect(photo?.type).toBe("image/jpeg");
    });

    it("signs in without a photo when refused", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(new Response("no", { status: 403 })),
      );
      expect(await __testing.fetchPhoto([link], "token")).toBeNull();
    });
  });
});
