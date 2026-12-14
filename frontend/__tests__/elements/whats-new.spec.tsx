import { render, screen } from "@solidjs/testing-library";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/solid-router";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Banners } from "../../src/ts/components/layout/overlays/Banners";
import * as WhatsNew from "../../src/ts/elements/whats-new";
import { getBanners } from "../../src/ts/states/banners";

// the real module fetches keyboard layouts on import, with no server to answer
vi.mock("../../src/ts/states/test", () => ({ isFocusMode: () => false }));

describe("what's new banner", () => {
  it("links to the games, their boards and the about page, and stays closed once dismissed", async () => {
    const router = createRouter({
      routeTree: createRootRoute(),
      history: createMemoryHistory(),
    });
    WhatsNew.show();
    render(() => (
      <RouterContextProvider router={router}>
        {() => <Banners />}
      </RouterContextProvider>
    ));

    const hrefOf = (name: string): string | null =>
      screen.getByRole("link", { name }).getAttribute("href");
    expect(hrefOf("110+ typing games")).toBe("/play");
    expect(hrefOf("leaderboard")).toBe("/leaderboards/games");
    expect(hrefOf("See what's new")).toBe("/about");

    await userEvent.click(screen.getByRole("button"));
    WhatsNew.show();

    expect(getBanners()).toHaveLength(0);
  });
});
