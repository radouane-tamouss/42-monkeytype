import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@solidjs/testing-library";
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
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
  });

  it("shows the games of the category that is clicked", async () => {
    const router = createRouter({
      routeTree: createRootRoute({ component: PlayPage }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
    render(() => <RouterProvider router={router} />);

    const category = async (title: string): Promise<HTMLElement> =>
      await screen.findByRole("button", { name: new RegExp(`^${title}`) });
    expect(await category("words")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "racing & action" }),
    ).toBeInTheDocument();

    let fresh = 0;
    const links = async (title: string): Promise<(string | null)[]> => {
      fireEvent.click(await category(title));
      fresh += screen.queryAllByText("new").length;
      return within(screen.getByRole("region", { name: title }))
        .getAllByRole("link")
        .map((it) => it.getAttribute("href"));
    };

    const action = await links("racing & action");
    const words = await links("words");
    const memory = await links("memory & focus");
    const numbers = await links("numbers");
    const code = await links("code");

    expect(new Set([action, words, memory, numbers, code].flat()).size).toBe(
      116,
    );
    expect(action).toContain("/play/race");
    expect(action).toContain("/play/action/slice");
    expect(code).toContain("/play/arcade/printf");
    expect(fresh).toBe(71);
    expect(sessionStorage.getItem("playCategory")).toBe("code");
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
    scrollTo.mockRestore();
  });
});
