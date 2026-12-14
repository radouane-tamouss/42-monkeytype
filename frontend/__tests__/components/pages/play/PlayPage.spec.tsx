import { cleanup, render, screen, within } from "@solidjs/testing-library";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/solid-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PlayPage } from "../../../../src/ts/components/pages/play/PlayPage";

vi.hoisted(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

describe("play page", () => {
  afterEach(cleanup);

  it("shows every game under its category", async () => {
    const router = createRouter({
      routeTree: createRootRoute({ component: PlayPage }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(() => <RouterProvider router={router} />);

    const links = async (category: string): Promise<(string | null)[]> =>
      within(await screen.findByRole("region", { name: category }))
        .getAllByRole("link")
        .map((it) => it.getAttribute("href"));

    const all = [
      ...(await links("racing & action")),
      ...(await links("words")),
      ...(await links("memory & focus")),
      ...(await links("numbers")),
      ...(await links("code")),
    ];
    expect(new Set(all).size).toBe(116);
    expect(await links("racing & action")).toContain("/play/race");
    expect(await links("racing & action")).toContain("/play/action/slice");
    expect(await links("code")).toContain("/play/arcade/printf");
    expect(screen.getAllByText("new")).toHaveLength(71);
  });

  it("goes back to where it was left", async () => {
    const scrollTo = vi
      .spyOn(window, "scrollTo")
      .mockImplementation(() => undefined);
    sessionStorage.setItem("playScroll", "900");
    const router = createRouter({
      routeTree: createRootRoute({ component: PlayPage }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(() => <RouterProvider router={router} />);

    await vi.waitFor(() =>
      expect(scrollTo).toHaveBeenCalledWith({
        top: 900,
        behavior: "instant",
      }),
    );
    sessionStorage.clear();
    scrollTo.mockRestore();
  });
});
