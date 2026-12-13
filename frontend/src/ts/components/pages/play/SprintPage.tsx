import {
  createSprintGame,
  SPRINT_MAX_KEYS,
  SPRINT_SECONDS,
  SprintKey,
} from "@monkeytype/util/sprint";
import {
  createMemo,
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { beginGame, startGame, submitGame } from "../../../ape/games";
import { getRestartKey, isRestartKey } from "../../../play/restart-key";
import { getSprintBest, saveSprintBest } from "../../../play/sprint/best";
import { toLeaderboardSearch } from "../../../states/leaderboard-selection";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { Kbd } from "../../common/Kbd";
import { ConfigBar } from "./ConfigBar";
import { Stat } from "./Stat";

type View = { text: string; pos: number; wpm: number; accuracy: number };

/** The snippet as a code editor shows it: one numbered row per line. */
function Editor(props: {
  text: string;
  pos: number;
  wrong: boolean;
  onClick: () => void;
}): JSXElement {
  const lines = createMemo(() => {
    let start = 0;
    return props.text.split("\n").map((line) => {
      const row = { line, start };
      start += line.length + 1;
      return row;
    });
  });

  return (
    // a click anywhere on the code goes back to typing
    <div
      class="w-full max-w-3xl cursor-text justify-self-center overflow-x-auto rounded-double bg-sub-alt py-4 font-mono text-xl leading-relaxed text-sub sm:text-2xl"
      onClick={() => props.onClick()}
    >
      <For each={lines()}>
        {(row, i) => {
          // where the cursor is on this line, its end being the Enter key
          const at = (): number => props.pos - row.start;
          const here = (): boolean => at() >= 0 && at() <= row.line.length;
          const typed = (): number =>
            Math.min(row.line.length, Math.max(0, at()));
          return (
            <div class={cn("flex gap-4 px-4", here() && "bg-bg/50")}>
              <span class="w-[2ch] shrink-0 text-right opacity-50 select-none">
                {i() + 1}
              </span>
              <code class="whitespace-pre [tab-size:4]">
                <span class="text-text">{row.line.slice(0, typed())}</span>
                <Show when={here()}>
                  <span
                    class={cn(
                      "rounded-sm text-bg",
                      props.wrong ? "bg-error" : "bg-caret",
                    )}
                  >
                    {row.line[at()] ?? "↵"}
                  </span>
                </Show>
                <span>{row.line.slice(here() ? at() + 1 : typed())}</span>
              </code>
            </div>
          );
        }}
      </For>
    </div>
  );
}

export function SprintPage(): JSXElement {
  let game = createSprintGame(1);
  let keys: SprintKey[] = [];
  let ranked = false;
  let round = 0;
  let inputRef: HTMLInputElement | undefined;
  let startedAt = 0;
  let timer: ReturnType<typeof setInterval> | undefined;

  const view = (): View => ({
    text: game.text,
    pos: game.pos,
    wpm: game.wpm((performance.now() - startedAt) / 1000),
    accuracy: game.accuracy,
  });

  const [state, setState] = createSignal<View>({ ...view(), wpm: 0 });
  const [left, setLeft] = createSignal(SPRINT_SECONDS);
  const [done, setDone] = createSignal(false);
  const [wrong, setWrong] = createSignal(false);
  const [newBest, setNewBest] = createSignal(false);
  const [best, setBest] = createSignal(getSprintBest());
  const [loading, setLoading] = createSignal(true);
  /** what happened to the finished sprint on the server */
  const [saved, setSaved] = createSignal("");

  const stop = (): void => {
    clearInterval(timer);
    timer = undefined;
    setFocusMode(false);
  };

  const finish = (): void => {
    stop();
    const wpm = game.wpm(SPRINT_SECONDS);
    setState({ ...view(), wpm });
    setDone(true);
    setNewBest(saveSprintBest(wpm));
    setBest(getSprintBest());
    void save();
  };

  const save = async (): Promise<void> => {
    const id = round;
    if (!ranked) return;
    setSaved("saving...");
    const result = await submitGame("sprint", { keys });
    if (id !== round) return;
    setSaved(
      result === null
        ? "not saved"
        : result.rank === null
          ? "saved"
          : `saved, rank ${result.rank} today`,
    );
  };

  const tick = (): void => {
    const remaining = SPRINT_SECONDS - (performance.now() - startedAt) / 1000;
    setLeft(Math.max(0, Math.ceil(remaining)));
    if (remaining <= 0) finish();
    else setState(view());
  };

  const type = (char: string): void => {
    if (done() || loading()) return;
    // the clock starts with the first key
    if (timer === undefined) {
      startedAt = performance.now();
      timer = setInterval(tick, 200);
      if (ranked) void beginGame("sprint");
      setFocusMode(true);
    }
    const t = Math.floor(performance.now() - startedAt);
    if (t >= SPRINT_SECONDS * 1000 || keys.length >= SPRINT_MAX_KEYS) return;
    keys.push({ t, c: char });
    setWrong(!game.type(char));
    setState(view());
  };

  /** A new sprint, on a seed from the server so it can be ranked. */
  const reset = async (): Promise<void> => {
    stop();
    const id = ++round;
    setLoading(true);
    setDone(false);
    setWrong(false);
    setNewBest(false);
    setSaved("");
    setLeft(SPRINT_SECONDS);
    inputRef?.focus();
    const issued = await startGame("sprint", "normal");
    if (id !== round) return;
    ranked = issued !== null;
    game = createSprintGame(
      issued?.seed ?? Math.floor(Math.random() * 2 ** 31),
    );
    keys = [];
    startedAt = 0;
    setState({ ...view(), wpm: 0 });
    setLoading(false);
  };

  /** Types what the field holds. Waits out accents still being composed. */
  const take = (input: HTMLInputElement, composing: boolean): void => {
    if (composing) return;
    for (const char of input.value) type(char);
    input.value = "";
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (isRestartKey(event) && (timer !== undefined || done())) {
      event.preventDefault();
      event.stopPropagation();
      void reset();
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      type("\n");
    }
  };

  onMount(() => void reset());
  onCleanup(() => {
    round++;
    stop();
  });

  return (
    <div class="content-grid grid content-start gap-8">
      <ConfigBar game="sprint">
        <Button
          variant="text"
          class="px-2 py-3"
          to="/leaderboards"
          search={toLeaderboardSearch({
            type: "sprint",
            level: "normal",
            scope: "daily",
            friendsOnly: false,
            previous: false,
          })}
          text="leaderboard"
          fa={{ icon: "fa-crown", fixedWidth: true }}
        />
      </ConfigBar>

      <div class="flex items-baseline justify-center gap-8 tabular-nums">
        <span class="text-3xl text-main">{left()}</span>
        <span class="text-sub">{state().wpm} wpm</span>
        <span class="text-sub">{state().accuracy}% accuracy</span>
      </div>

      <Show
        when={!done()}
        fallback={
          <div class="grid justify-items-center gap-6">
            <div class="flex flex-wrap items-end justify-center gap-x-12 gap-y-4">
              <Stat big label="wpm" value={state().wpm} />
              <Stat label="accuracy" value={`${state().accuracy}%`} />
              <Stat label="best" value={best()} />
            </div>
            <Show when={newBest()}>
              <p class="m-0 text-main">
                <Fa icon="fa-crown" fixedWidth={true} /> new personal best
              </p>
            </Show>
            <p class="m-0 text-sub" role="status">
              {saved()}
            </p>
            <Button
              class="px-8 py-4"
              text="play again"
              fa={{ icon: "fa-redo-alt", fixedWidth: true }}
              onClick={() => void reset()}
            />
          </div>
        }
      >
        <Show
          when={!loading()}
          fallback={<p class="m-0 text-center text-sub">loading...</p>}
        >
          <Editor
            text={state().text}
            pos={state().pos}
            wrong={wrong()}
            onClick={() => inputRef?.focus()}
          />
        </Show>
        <p class="m-0 text-center text-sub">
          type the code, Enter for a new line, indentation is done for you
          <Show when={best() > 0}> · your best {best()} wpm</Show>
        </p>
      </Show>

      <input
        ref={(el) => {
          inputRef = el;
          el.setAttribute("autocapitalize", "off");
          el.setAttribute("autocorrect", "off");
          el.spellcheck = false;
        }}
        class="sr-only"
        autocomplete="off"
        aria-label="Type the code"
        onInput={(event) => take(event.currentTarget, event.isComposing)}
        onCompositionEnd={(event) => take(event.currentTarget, false)}
        onKeyDown={onKeyDown}
        onPaste={(event) => event.preventDefault()}
        onDrop={(event) => event.preventDefault()}
      />

      <span class="justify-self-center text-em-xs text-sub">
        <Kbd hotkey={getRestartKey()} /> new sprint
      </span>
    </div>
  );
}
