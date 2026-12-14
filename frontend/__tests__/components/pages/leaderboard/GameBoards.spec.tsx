import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@solidjs/testing-library";
import { QueryClientProvider } from "@tanstack/solid-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/solid-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GameLeaderboardsPage } from "../../../../src/ts/components/pages/leaderboard/GameLeaderboardsPage";
import { queryClient } from "../../../../src/ts/queries";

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

const entry = {
  rank: 1,
  uid: "a",
  name: "student",
  day: "2026-12-13",
};

vi.mock("../../../../src/ts/auth/state", async (original) => ({
  ...(await original()),
  isAuthenticated: () => true,
  getUserId: () => "a",
}));
vi.mock("../../../../src/ts/ape/games", () => ({
  fetchGameBoard: vi.fn(async () => ({
    entries: [{ ...entry, score: 8, accuracy: 72 }],
    me: null,
  })),
  fetchScoreBoard: vi.fn(async () => ({
    entries: [{ ...entry, score: 4210, accuracy: 0 }],
    me: null,
  })),
}));
vi.mock("../../../../src/ts/ape/nitro", () => ({
  fetchNitroBoard: vi.fn(async () => ({
    entries: [{ ...entry, distanceM: 3012, wordsDone: 82 }],
    me: null,
  })),
}));

function renderPage(url: string): void {
  const root = createRootRoute();
  const userData = createRoute({ getParentRoute: () => root, id: "userData" });
  const page = createRoute({
    getParentRoute: () => userData,
    path: "/leaderboards/games",
    validateSearch: (search: Record<string, string>) => search,
    component: GameLeaderboardsPage,
  });
  const router = createRouter({
    routeTree: root.addChildren([userData.addChildren([page])]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  render(() => (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  ));
}

async function pick(category: string, game: string): Promise<void> {
  const tabs = await screen.findByRole("navigation", { name: "categories" });
  fireEvent.click(
    within(tabs).getByRole("button", { name: new RegExp(`^${category}`) }),
  );
  fireEvent.click(screen.getByRole("button", { name: game }));
}

describe("games leaderboards", () => {
  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  it("shows who played each game", async () => {
    renderPage("/leaderboards/games?game=snake");

    expect((await screen.findAllByText("student")).length).toBeGreaterThan(0);
    expect((await screen.findAllByText("4210")).length).toBeGreaterThan(0);

    await pick("racing & action", "nitro");
    expect((await screen.findAllByText("3012 m")).length).toBeGreaterThan(0);

    await pick("code", "c sprint");
    expect((await screen.findAllByText("8")).length).toBeGreaterThan(0);
  });

  it("can go back and forth between boards of different shapes", async () => {
    renderPage("/leaderboards/games?game=snake");
    const shows = async (
      category: string,
      game: string,
      value: string,
    ): Promise<void> => {
      await pick(category, game);
      expect((await screen.findAllByText(value)).length).toBeGreaterThan(0);
    };

    await shows("racing & action", "nitro", "3012 m");
    await shows("racing & action", "word snake", "4210");
    await shows("racing & action", "nitro", "3012 m");
    await shows("words", "spelling", "8");
    await shows("racing & action", "nitro", "3012 m");
    await shows("racing & action", "word snake", "4210");
  });
});
