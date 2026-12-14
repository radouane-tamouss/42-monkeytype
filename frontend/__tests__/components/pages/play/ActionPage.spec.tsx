import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/solid-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ActionPage } from "../../../../src/ts/components/pages/play/ActionPage";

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

// keyboard layouts load over the network, which tests don't have
vi.mock("../../../../src/ts/utils/json-data", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getLayout: vi.fn(async () => ({ keys: {} })),
}));

describe("action page", () => {
  afterEach(cleanup);

  it.each(["slice", "zombies", "balloons"])(
    "starts %s and takes a typed word off the screen",
    async (game) => {
      const root = createRootRoute();
      const userData = createRoute({
        getParentRoute: () => root,
        id: "userData",
      });
      const page = createRoute({
        getParentRoute: () => userData,
        path: "/play/action/$game",
        component: ActionPage,
      });
      const router = createRouter({
        routeTree: root.addChildren([userData.addChildren([page])]),
        history: createMemoryHistory({
          initialEntries: [`/play/action/${game}`],
        }),
      });
      const { container } = render(() => <RouterProvider router={router} />);
      fireEvent.click(await screen.findByRole("button", { name: "start" }));

      const label = container.querySelector(".rounded.bg-bg");
      const word = label?.textContent ?? "";
      expect(word.length).toBeGreaterThan(2);

      for (const key of word.split("")) fireEvent.keyDown(window, { key });

      expect(await screen.findByText(/^\+\d+$/)).toBeInTheDocument();
    },
  );
});
