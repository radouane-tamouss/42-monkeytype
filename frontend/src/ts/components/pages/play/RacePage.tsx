import { RaceWordCount } from "@monkeytype/schemas/race";
import { createSignal, JSXElement, onCleanup, onMount, Show } from "solid-js";

import { submitRaceResult } from "../../../ape/race";
import { RaceDifficulty, RaceEngine } from "../../../play/race/engine";
import { pickRaceWords } from "../../../play/race/words";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { toLeaderboardSearch } from "../../../states/leaderboard-selection";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { ConfigGroup } from "./ConfigGroup";
import { OnlineRace } from "./OnlineRace";
import { RaceTrack } from "./RaceTrack";
import { Stat } from "./Stat";
import { TypingArea } from "./TypingArea";

const places = ["1st", "2nd", "3rd", "4th"];

function SoloRace(props: { modes: JSXElement }): JSXElement {
  const [difficulty, setDifficulty] = createSignal<RaceDifficulty>("normal");
  const [wordCount, setWordCount] = createSignal<RaceWordCount>(25);
  const [engine, setEngine] = createSignal<RaceEngine>();
  const [state, setState] = createSignal<ReturnType<RaceEngine["snapshot"]>>();
  const [listen, setListen] = createSignal(false);
  const [error, setError] = createSignal("");
  const [rank, setRank] = createSignal<number | null>(null);
  let timer = 0;
  let round = 0;

  const publish = (): void => {
    const race = engine();
    if (race === undefined) return;
    const now = performance.now();
    race.tick(now);
    setState(race.snapshot(now));
    if (state()?.phase === "finished") {
      window.clearInterval(timer);
      setFocusMode(false);
      void submit();
    }
  };

  const submit = async (): Promise<void> => {
    const result = state();
    if (!result?.completed) return;
    const id = round;
    const saved = await submitRaceResult({
      words: wordCount(),
      wpm: result.wpm,
      acc: result.accuracy,
      elapsedMs: Math.round(result.elapsedMs),
    });
    if (id === round) setRank(saved);
  };

  /** Puts a new race on the grid. */
  const reset = async (): Promise<void> => {
    const id = ++round;
    window.clearInterval(timer);
    setFocusMode(false);
    setError("");
    setRank(null);
    try {
      const words = await pickRaceWords(wordCount());
      if (id !== round) return;
      setEngine(new RaceEngine(words, difficulty()));
      publish();
    } catch {
      if (id !== round) return;
      setError("Could not load the words. Check your connection and retry");
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isRestartKey(event)) {
      event.preventDefault();
      event.stopPropagation();
      void reset();
      return;
    }
    const race = engine();
    if (race === undefined || state()?.phase !== "grid") return;
    if (event.key.length !== 1 && event.key !== "Enter") return;
    if (event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    race.start(performance.now());
    setFocusMode(true);
    publish();
    timer = window.setInterval(publish, 50);
  };

  onMount(() => void reset());
  onCleanup(() => {
    round++;
    window.clearInterval(timer);
    setFocusMode(false);
  });

  const idleCars = ["you", "apex", "drift", "turbo"].map((name) => ({
    id: name,
    name,
    progress: 0,
    isYou: name === "you",
    finished: false,
  }));
  const phase = () => state()?.phase ?? "grid";

  return (
    <div class="content-grid grid content-start gap-8">
      <ConfigBar game="race">
        {props.modes}
        <ConfigGroup
          label="Opponents"
          options={["easy", "normal", "expert"] as const}
          value={difficulty()}
          onSelect={(value) => {
            setDifficulty(value);
            void reset();
          }}
        />
        <ConfigGroup
          label="Listen"
          options={["off", "on"] as const}
          value={listen() ? "on" : "off"}
          onSelect={(value) => setListen(value === "on")}
        />
        <ConfigGroup
          label="Words"
          options={[10, 25, 50] as const}
          value={wordCount()}
          onSelect={(value) => {
            setWordCount(value);
            void reset();
          }}
        />
      </ConfigBar>

      <RaceTrack
        racers={state()?.cars ?? idleCars}
        racing={phase() === "racing"}
        chars={engine()?.words.join(" ").length ?? 0}
        lights={phase() === "countdown" ? 4 - (state()?.countdown ?? 3) : 0}
        go={phase() === "racing"}
      />

      {/* stays mounted after the flag so the restart key still works */}
      <Show when={engine()}>
        {(race) => (
          <div class={cn("grid gap-2", { "sr-only": phase() === "finished" })}>
            <div class="flex items-baseline gap-4 text-2xl tabular-nums">
              <Show
                when={phase() !== "grid"}
                fallback={
                  <span class="text-base text-sub">
                    press any key to start the engines
                  </span>
                }
              >
                <span class="text-main" aria-live="polite">
                  {phase() === "countdown"
                    ? state()?.countdown
                    : `${state()?.index}/${race().words.length}`}
                </span>
                <Show when={phase() === "racing"}>
                  <span class="text-sub">{state()?.wpm}</span>
                </Show>
              </Show>
            </div>
            <TypingArea
              words={race().words}
              index={state()?.index ?? 0}
              current={state()?.current ?? ""}
              listen={listen() && phase() === "racing"}
              onKeyDown={onKeyDown}
              onInput={(value) => {
                race().input(value, performance.now());
                publish();
              }}
            />
          </div>
        )}
      </Show>

      <Show when={phase() === "finished"}>
        <header class="text-center" role="status">
          <h2 class="m-0 text-3xl text-text">
            {state()?.completed ? "Race finished" : "Time is up"}
          </h2>
        </header>
        <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
          <Stat
            big
            label="place"
            value={
              state()?.completed
                ? (places[(state()?.place ?? 4) - 1] ?? "4th")
                : "dnf"
            }
          />
          <Stat big label="wpm" value={state()?.wpm ?? 0} />
          <Stat label="acc" value={`${state()?.accuracy ?? 100}%`} />
          <Stat
            label="time"
            value={`${((state()?.elapsedMs ?? 0) / 1000).toFixed(1)}s`}
          />
          <Stat label="opponents" value={difficulty()} />
          <Show when={(rank() ?? 0) > 0}>
            <Stat label="board rank" value={rank() ?? 0} />
          </Show>
        </div>
      </Show>

      <Show when={error()}>
        <p role="alert" class="text-center text-error">
          {error()}
        </p>
      </Show>

      <div class="grid justify-items-center gap-4">
        <Button
          variant="text"
          class="px-8 py-4"
          fa={{ icon: "fa-redo-alt", fixedWidth: true }}
          balloon={{ text: "new race" }}
          onClick={() => void reset()}
          dataset={{ "aria-label": "new race" }}
        />
        <Button
          variant="text"
          to="/leaderboards"
          search={toLeaderboardSearch({
            type: "race",
            words: `${wordCount()}`,
            friendsOnly: false,
            previous: false,
          })}
          text="leaderboard"
          fa={{ icon: "fa-crown", fixedWidth: true }}
        />
        <span class="text-em-xs text-sub">
          <Kbd hotkey={getRestartKey()} /> new race · fix a word before space
        </span>
      </div>
    </div>
  );
}

// oxlint-disable-next-line monkeytype-rules/one-component-per-file
export function RacePage(): JSXElement {
  const [mode, setMode] = createSignal<"computer" | "multiplayer">("computer");
  const modes = (): JSXElement => (
    <ConfigGroup
      label="Opponent type"
      options={["computer", "multiplayer"] as const}
      value={mode()}
      onSelect={setMode}
    />
  );

  return (
    <Show
      when={mode() === "computer"}
      fallback={
        <OnlineRace modes={modes()} onComputer={() => setMode("computer")} />
      }
    >
      <SoloRace modes={modes()} />
    </Show>
  );
}
