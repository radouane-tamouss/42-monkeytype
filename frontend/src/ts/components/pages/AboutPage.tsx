import { useQuery } from "@tanstack/solid-query";
import { For, JSXElement } from "solid-js";

import {
  getSpeedHistogramQueryOptions,
  getTypingStatsQueryOptions,
} from "../../queries/public";
import { getTheme } from "../../theme/state";
import { getNumberWithMagnitude } from "../../utils/numbers";
import AsyncContent from "../common/AsyncContent";
import { Button } from "../common/Button";
import { ChartJs } from "../common/ChartJs";
import { H2, H3 } from "../common/Headers";
import { CommandlineHotkey } from "../core/hotkeys/CommandlineHotkey";
import { QuickRestartHotkey } from "../core/hotkeys/QuickRestartHotkey";

export function AboutPage(): JSXElement {
  const typingStats = useQuery(() => getTypingStatsQueryOptions());

  const speedHistogram = useQuery(() => getSpeedHistogramQueryOptions());

  const numberOfHistogramRecords = (data?: { y: number }[]) => {
    if (data === undefined) return "";
    const sum = getNumberWithMagnitude(
      data.reduce((sum, it) => (sum += it.y), 0),
    );
    return `${sum.roundedTo2} ${sum.orderOfMagnitude}`;
  };

  return (
    <div class="content-grid grid gap-8">
      <section class="text-center text-sub">
        A typing test and typing games for 42 students.
      </section>
      <section>
        <AsyncContent
          alwaysShowContent
          queries={{ typingStats }}
          errorMessage="Failed to get global typing stats"
        >
          {({ typingStatsData }) => (
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <For
                each={
                  [
                    [
                      "total tests started",
                      () => typingStatsData()?.testsStarted,
                    ],
                    ["total typing time", () => typingStatsData()?.timeTyping],
                    [
                      "total tests completed",
                      () => typingStatsData()?.testsCompleted,
                    ],
                  ] as const
                }
              >
                {([title, stat]) => (
                  <div class="text-center">
                    <div class="text-sub">{title}</div>
                    <div class="text-5xl">{stat()?.text ?? "-"}</div>
                    <div class="text-xl">{stat()?.subText ?? "-"}</div>
                  </div>
                )}
              </For>
            </div>
          )}
        </AsyncContent>
      </section>
      <section class="h-48 w-full">
        <AsyncContent
          alwaysShowContent
          queries={{ speedHistogram }}
          errorMessage="Failed to get global speed stats for histogram"
        >
          {({ speedHistogramData }) => (
            <>
              <ChartJs
                name="SpeedHistogram"
                type="bar"
                data={{
                  labels: speedHistogramData()?.labels ?? [],
                  datasets: [
                    {
                      yAxisID: "count",
                      label: "Users",
                      data: speedHistogramData()?.data ?? [],
                      minBarLength: 2,
                      backgroundColor: getTheme().main,
                      borderColor: getTheme().main,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  hover: {
                    mode: "nearest",
                    intersect: false,
                  },
                  scales: {
                    x: {
                      axis: "x",
                      bounds: "ticks",
                      display: true,
                      title: {
                        display: false,
                        text: "Bucket",
                      },
                      offset: true,
                    },
                    count: {
                      axis: "y",
                      beginAtZero: true,
                      min: 0,
                      ticks: {
                        autoSkip: true,
                        autoSkipPadding: 20,
                        stepSize: 10,
                      },
                      display: true,
                      title: {
                        display: true,
                        text: "Users",
                      },
                    },
                  },
                  plugins: {
                    annotation: {
                      annotations: [],
                    },
                    tooltip: {
                      animation: { duration: 250 },
                      intersect: false,
                      mode: "index",
                      callbacks: {
                        afterLabel: (context) => {
                          return (
                            (context.raw as { topPercentage?: string })
                              .topPercentage ?? ""
                          );
                        },
                      },
                    },
                  },
                }}
              />
              <div class="text-right text-xs text-sub">
                distribution of time 60 leaderboard results (wpm) <br />
                {numberOfHistogramRecords(speedHistogramData()?.data)} total
                results
              </div>
            </>
          )}
        </AsyncContent>
      </section>
      <section>
        <H2 fa={{ icon: "fa-info-circle" }} text="about" />
        <p>
          42 Monkeytype is made for 42 students. It starts from
          Monkeytype&apos;s typing test and adds games and campus competition of
          its own.
        </p>
      </section>
      <section>
        <H3 fa={{ icon: "fa-bullhorn" }} text="what we added" />
        <ul class="list-disc pl-5">
          <li>sign in with your 42 account, with your intra photo</li>
          <li>leaderboards by campus, promo and friends</li>
          <li>30 and 120 second leaderboards</li>
          <li>
            <Button
              variant="text"
              text="Typing Attack"
              to="/play/attack"
              class="p-0"
            />
            : survive waves of words, with its own leaderboard
          </li>
          <li>
            <Button variant="text" text="Race" to="/play/race" class="p-0" />:
            type your way to the finish line first
          </li>
          <li>
            <Button variant="text" text="Nitro" to="/play/nitro" class="p-0" />:
            type to change lane through traffic, with daily and all-time boards
          </li>
          <li>
            <Button
              variant="text"
              text="Spelling bee"
              to="/play/spelling"
              class="p-0"
            />
            : type the word you hear, three lives
          </li>
          <li>
            <Button
              variant="text"
              text="C sprint"
              to="/play/sprint"
              class="p-0"
            />
            : type C code for 60 seconds
          </li>
          <li>
            <Button
              variant="text"
              text="Chain pop"
              to="/play/chain"
              class="p-0"
            />
            : pop colour groups by typing their words
          </li>
          <li>
            <Button
              variant="text"
              text="Word snake"
              to="/play/snake"
              class="p-0"
            />
            : steer a snake by typing
          </li>
          <li>
            <Button
              variant="text"
              text="Word tower"
              to="/play/tower"
              class="p-0"
            />
            : time your last letter to stack blocks
          </li>
          <li>
            <Button
              variant="text"
              text="Word sweeper"
              to="/play/sweeper"
              class="p-0"
            />
            : open a minefield by typing
          </li>
          <li>
            <Button
              variant="text"
              text="Word bomb"
              to="/play/bomb"
              class="p-0"
            />
            : beat the fuse with a word holding its letters
          </li>
          <li>
            <Button
              variant="text"
              text="Word dungeon"
              to="/play/dungeon"
              class="p-0"
            />
            : fight monsters floor after floor by typing
          </li>
          <li>
            <Button
              variant="text"
              text="Word guess"
              to="/play/guess"
              class="p-0"
            />
            : find the hidden word, one after another
          </li>
          <li>
            <Button
              variant="text"
              text="Last letter"
              to="/play/last-letter"
              class="p-0"
            />
            : chain words end to start against the clock
          </li>
          <li>
            <Button
              variant="text"
              text="Word memory"
              to="/play/memory"
              class="p-0"
            />
            : type the words back from memory
          </li>
          <li>
            <Button
              variant="text"
              text="Word scramble"
              to="/play/scramble"
              class="p-0"
            />
            : unjumble words against the clock
          </li>
          <li>
            <Button variant="text" text="More games" to="/play" class="p-0" />:
            thirty quick ones, from mirrored words to binary
          </li>
          <li>
            <Button
              variant="text"
              text="Games leaderboards"
              to="/leaderboards/games"
              class="p-0"
            />
            : see who played each game, today or all time
          </li>
          <li>Every game can be played without signing in</li>
        </ul>
        <p>
          Want more?{" "}
          <Button
            variant="text"
            text="Open an issue"
            href="https://github.com/radouane-tamouss/42-monkeytype/issues/new"
            class="p-0"
          />{" "}
          to suggest a feature or report a bug.
        </p>
      </section>
      <section>
        <H3 fa={{ icon: "fa-keyboard" }} text="keybinds" />
        <p>
          You can use <QuickRestartHotkey /> to restart the typing test. Open
          the command line by pressing <CommandlineHotkey /> - there you can
          access all the functionality you need without touching your mouse.
        </p>
      </section>
      <section>
        <H3 fa={{ icon: "fa-list-ol" }} text="stats" />
        <dl class="grid">
          <dt class="col-1 mr-4">wpm</dt>
          <dd class="col-2">
            - total number of characters in the correctly typed words (including
            spaces), divided by 5 and normalised to 60 seconds.
          </dd>

          <dt class="col-1 mr-4">raw wpm</dt>
          <dd class="col-2">
            {" "}
            - calculated just like wpm, but also includes incorrect words.
          </dd>

          <dt class="col-1 mr-4">acc</dt>
          <dd class="col-2"> - percentage of correctly pressed keys.</dd>

          <dt class="col-1 mr-4">char</dt>
          <dd class="col-2">
            - correct characters / incorrect characters. Calculated after the
            test has ended.
          </dd>

          <dt class="col-1 mr-4">consistency</dt>
          <dd class="col-2">
            - based on the variance of your raw wpm. Closer to 100% is better.
            Calculated using the coefficient of variation of raw wpm and mapped
            onto a scale from 0 to 100.
          </dd>
        </dl>
      </section>
      <section>
        <H3 fa={{ icon: "fa-code-branch" }} text="credits" />
        <p>
          Built on{" "}
          <Button
            variant="text"
            text="Monkeytype"
            href="https://github.com/monkeytypegame/monkeytype"
            class="p-0"
          />{" "}
          by Miodec and its contributors, under the GPL-3.0 license.
        </p>
      </section>
    </div>
  );
}
