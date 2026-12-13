import { RaceLobby, RaceRoom, RaceWordCount } from "@monkeytype/schemas/race";
import {
  createSignal,
  For,
  JSXElement,
  onCleanup,
  onMount,
  Show,
} from "solid-js";

import { raceRooms } from "../../../ape/race";
import { RaceEngine } from "../../../play/race/engine";
import { pickRaceWords } from "../../../play/race/words";
import { setFocusMode } from "../../../states/test";
import { cn } from "../../../utils/cn";
import { Button } from "../../common/Button";
import { Fa } from "../../common/Fa";
import { ConfigBar } from "./ConfigBar";
import { RaceTrack } from "./RaceTrack";
import { TypingArea } from "./TypingArea";

type Local = ReturnType<RaceEngine["snapshot"]>;

/** Rooms other people join; the server is polled for where everyone is. */
export function OnlineRace(props: {
  modes: JSXElement;
  onComputer: () => void;
}): JSXElement {
  const [wordCount, setWordCount] = createSignal<RaceWordCount>(25);
  const [lobby, setLobby] = createSignal<RaceLobby>();
  const [room, setRoom] = createSignal<RaceRoom>();
  const [engine, setEngine] = createSignal<RaceEngine>();
  const [local, setLocal] = createSignal<Local>();
  const [code, setCode] = createSignal("");
  const [message, setMessage] = createSignal("");
  const [copied, setCopied] = createSignal(false);
  let pollTimer = 0;
  let frameTimer = 0;
  let raceId = 0;
  let failures = 0;
  // bumped on entering or leaving a room, so late answers are dropped
  let generation = 0;
  let disposed = false;

  const stopRace = (): void => {
    window.clearInterval(frameTimer);
    setFocusMode(false);
    setEngine(undefined);
    setLocal(undefined);
  };

  const publish = (): void => {
    const race = engine();
    if (race === undefined) return;
    const now = performance.now();
    race.tick(now);
    setLocal(race.snapshot(now));
  };

  const show = (next: RaceRoom): void => {
    setRoom(next);
    if (next.raceId !== raceId) {
      raceId = next.raceId;
      stopRace();
      const me = next.players.find((player) => player.isYou);
      if (
        me?.racing === true &&
        (next.phase === "countdown" || next.phase === "racing")
      ) {
        const race = new RaceEngine(next.words, null);
        race.start(performance.now(), next.startsInMs);
        setEngine(race);
        setFocusMode(true);
        publish();
        frameTimer = window.setInterval(publish, 50);
      }
    }
    if (next.phase === "finished") stopRace();
  };

  const leave = (): void => {
    generation++;
    raceId = 0;
    stopRace();
    setRoom(undefined);
    void raceRooms.leave();
    schedule(0);
  };

  const poll = async (): Promise<void> => {
    const started = generation;
    const current = room();
    if (current === undefined) {
      const next = await raceRooms.lobby();
      if (disposed || started !== generation) return;
      if (next === null) {
        setMessage("Could not reach the server, retrying");
      } else {
        setMessage((old) => (old.startsWith("Could not reach") ? "" : old));
        setLobby(next);
      }
    } else {
      const next = await raceRooms.poll(current.code, {
        progress: local()?.cars[0]?.progress ?? 0,
        acc: local()?.accuracy ?? 100,
      });
      if (disposed || started !== generation) return;
      if (next !== null) {
        failures = 0;
        show(next);
      } else if (++failures >= 5) {
        leave();
        setMessage("Lost the connection to your room");
        return;
      }
    }
    schedule(room() === undefined ? 2000 : 600);
  };

  const schedule = (ms: number): void => {
    window.clearTimeout(pollTimer);
    // a timer on purpose: poll reads the room afresh each time it runs
    // oxlint-disable-next-line solid/reactivity
    pollTimer = window.setTimeout(() => void poll(), ms);
  };

  const enter = async (
    request: Promise<RaceRoom | null>,
    refusal: string,
  ): Promise<void> => {
    const started = ++generation;
    window.clearTimeout(pollTimer);
    setMessage("");
    const next = await request;
    if (disposed) {
      void raceRooms.leave();
      return;
    }
    if (started !== generation) return;
    if (next === null) {
      setMessage(refusal);
    } else {
      failures = 0;
      // a race already over in this room is not ours to replay
      raceId = next.phase === "finished" ? next.raceId : 0;
      show(next);
    }
    schedule(next === null ? 0 : 600);
  };

  const create = (): void =>
    void enter(raceRooms.create(wordCount()), "Could not create a room");

  const join = (roomCode: string): void =>
    void enter(
      raceRooms.join(roomCode),
      "Could not join: no such room, or it is full or racing",
    );

  const start = async (): Promise<void> => {
    const current = room();
    if (current === undefined) return;
    const started = generation;
    const next = await raceRooms.start(
      current.code,
      await pickRaceWords(current.wordCount),
    );
    if (disposed || started !== generation) return;
    if (next === null) setMessage("Could not start the race");
    else show(next);
  };

  onMount(() => schedule(0));
  onCleanup(() => {
    disposed = true;
    window.clearTimeout(pollTimer);
    stopRace();
    if (room() !== undefined) void raceRooms.leave();
  });

  const me = () => room()?.players.find((player) => player.isYou);
  const racing = (): boolean =>
    room()?.phase === "countdown" || room()?.phase === "racing";
  const racers = () =>
    (room()?.players ?? []).map((player) => {
      // your own car follows your keys, not the last poll
      const progress = player.isYou
        ? (local()?.cars[0]?.progress ?? player.progress)
        : player.progress;
      return {
        id: player.id,
        name: player.isYou ? `${player.name} (you)` : player.name,
        progress,
        isYou: player.isYou,
        finished: progress === 1,
      };
    });
  const standings = () =>
    (room()?.players ?? [])
      .filter((player) => player.racing)
      .sort(
        (a, b) =>
          (a.finishMs ?? Infinity) - (b.finishMs ?? Infinity) ||
          b.progress - a.progress,
      );
  const countdown = (): number => local()?.countdown ?? 0;

  const panel = "grid gap-4 rounded-xl bg-sub-alt p-4";
  const panelButton = "justify-start bg-bg px-[0.75em]";
  const title = (): string => {
    switch (room()?.phase) {
      default:
        return "Race rooms";
      case "lobby":
        return "Waiting on the grid";
      case "countdown":
        return local() === undefined ? "Race starting" : `${countdown()}`;
      case "racing":
        return local() === undefined || local()?.completed === true
          ? "Race in progress"
          : `${local()?.index}/${engine()?.words.length}`;
      case "finished":
        return "Results";
    }
  };
  const subtitle = (): string => {
    const current = room();
    if (current !== undefined) {
      return current.players.length < 2
        ? `No one else is here yet. Send the code ${current.code} to a friend`
        : `${current.players.length} of 6 racers · ${current.wordCount} words`;
    }
    const online = lobby()?.online;
    if (online === undefined) return "Looking for racers…";
    if (online === 0) return "No one else is here right now";
    return `${online} ${online === 1 ? "student" : "students"} here`;
  };

  return (
    <div class="content-grid grid content-start gap-8">
      <ConfigBar game="race">{props.modes}</ConfigBar>

      <div class="flex flex-col gap-8 lg:flex-row">
        <aside class="flex w-full shrink-0 flex-col gap-4 lg:w-60">
          <Show
            when={room()}
            fallback={
              <>
                <div class={panel} role="group" aria-label="Words in your room">
                  <For each={[10, 25, 50] as const}>
                    {(count) => (
                      <Button
                        class={panelButton}
                        text={`${count} words`}
                        active={wordCount() === count}
                        onClick={() => setWordCount(count)}
                      />
                    )}
                  </For>
                </div>
                <div class={panel}>
                  <Button
                    class={panelButton}
                    text="create room"
                    fa={{ icon: "fa-plus", fixedWidth: true }}
                    onClick={create}
                  />
                </div>
                <form
                  class={panel}
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (code().trim() !== "") join(code().trim());
                  }}
                >
                  <input
                    class="min-w-0 rounded bg-bg px-3 py-2 text-center tracking-widest text-text outline-none placeholder:tracking-normal focus-visible:ring-2 focus-visible:ring-main"
                    aria-label="Room code"
                    placeholder="room code"
                    maxLength={5}
                    autocomplete="off"
                    value={code()}
                    onInput={(e) => setCode(e.currentTarget.value)}
                  />
                  <Button
                    type="submit"
                    class={panelButton}
                    text="join with code"
                    fa={{ icon: "fa-sign-in-alt", fixedWidth: true }}
                  />
                </form>
              </>
            }
          >
            {(current) => (
              <>
                <div class={cn(panel, "justify-items-center gap-2")}>
                  <span class="text-em-sm text-sub">room code</span>
                  <span class="text-4xl tracking-widest text-main">
                    {current().code}
                  </span>
                  <Button
                    variant="text"
                    text={copied() ? "copied" : "copy"}
                    fa={{ icon: "fa-copy", fixedWidth: true }}
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(current().code)
                        .then(() => setCopied(true))
                        .catch(() => setCopied(false));
                    }}
                  />
                </div>
                <ul class={cn(panel, "m-0 list-none gap-2")}>
                  <For each={current().players}>
                    {(player) => (
                      <li class="flex items-center gap-2">
                        <Fa
                          icon={player.isHost ? "fa-crown" : "fa-car-side"}
                          fixedWidth={true}
                          class="text-sub"
                        />
                        <span
                          class={cn("truncate", {
                            "text-main": player.isYou,
                          })}
                        >
                          {player.name}
                        </span>
                      </li>
                    )}
                  </For>
                </ul>
                <div class={panel}>
                  <Show when={me()?.isHost && !racing()}>
                    <Button
                      class={panelButton}
                      text={
                        current().phase === "finished"
                          ? "race again"
                          : "start race"
                      }
                      fa={{ icon: "fa-flag-checkered", fixedWidth: true }}
                      disabled={current().players.length < 2}
                      onClick={() => void start()}
                    />
                  </Show>
                  <Button
                    class={panelButton}
                    text="leave room"
                    fa={{ icon: "fa-sign-out-alt", fixedWidth: true }}
                    onClick={leave}
                  />
                </div>
              </>
            )}
          </Show>
        </aside>

        <div class="flex min-w-0 flex-1 flex-col gap-6">
          <header role="status">
            <h2 class="m-0 text-3xl text-text tabular-nums">{title()}</h2>
            <p class="m-0 text-sub">{subtitle()}</p>
          </header>

          <Show
            when={room()}
            fallback={
              <table class="w-full border-collapse text-left">
                <thead class="text-em-xs text-sub">
                  <tr>
                    <th class="p-3 font-normal">host</th>
                    <th class="p-3 font-normal">racers</th>
                    <th class="p-3 font-normal">words</th>
                    <th class="p-3 font-normal">
                      <span class="sr-only">join</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <For
                    each={lobby()?.rooms ?? []}
                    fallback={
                      <tr class="bg-sub-alt">
                        <td colSpan={4} class="rounded p-8 text-center">
                          <p class="m-0 text-text">No open rooms</p>
                          <p class="mt-1 mb-4 text-em-sm text-sub">
                            Create one and share its code, or race the computer
                            until someone shows up
                          </p>
                          <Button
                            variant="text"
                            text="race the computer"
                            fa={{ icon: "fa-robot", fixedWidth: true }}
                            onClick={() => props.onComputer()}
                          />
                        </td>
                      </tr>
                    }
                  >
                    {(open) => (
                      <tr class="odd:bg-sub-alt">
                        <td class="rounded-l p-3">{open.host}</td>
                        <td class="p-3 tabular-nums">{open.players}/6</td>
                        <td class="p-3 tabular-nums">{open.wordCount}</td>
                        <td class="rounded-r p-2 text-right">
                          <Button
                            class="px-4"
                            text={open.racing ? "racing" : "join"}
                            disabled={open.racing || open.players >= 6}
                            onClick={() => join(open.code)}
                          />
                        </td>
                      </tr>
                    )}
                  </For>
                </tbody>
              </table>
            }
          >
            {(current) => (
              <>
                <RaceTrack
                  racers={racers()}
                  racing={current().phase === "racing"}
                  chars={engine()?.words.join(" ").length ?? 0}
                  lights={
                    local()?.phase === "countdown"
                      ? Math.max(0, 4 - countdown())
                      : 0
                  }
                  go={local()?.phase === "racing"}
                />

                <Show when={engine()}>
                  {(race) => (
                    <TypingArea
                      words={race().words}
                      index={local()?.index ?? 0}
                      current={local()?.current ?? ""}
                      onKeyDown={() => undefined}
                      onInput={(value) => {
                        race().input(value, performance.now());
                        publish();
                        // report the finish at once: the server times it
                        if (local()?.completed === true) schedule(0);
                      }}
                    />
                  )}
                </Show>

                <Show when={current().phase === "finished"}>
                  <table class="w-full border-collapse text-left tabular-nums">
                    <thead class="text-em-xs text-sub">
                      <tr>
                        <th class="p-3 font-normal">#</th>
                        <th class="p-3 font-normal">name</th>
                        <th class="p-3 text-right font-normal">wpm</th>
                        <th class="p-3 text-right font-normal">time</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={standings()}>
                        {(player, place) => (
                          <tr
                            class={cn("odd:bg-sub-alt", {
                              "text-main": player.isYou,
                            })}
                          >
                            <td class="rounded-l p-3">{place() + 1}</td>
                            <td class="p-3">{player.name}</td>
                            <td class="p-3 text-right">{player.wpm}</td>
                            <td class="rounded-r p-3 text-right">
                              {player.finishMs === null
                                ? "dnf"
                                : `${(player.finishMs / 1000).toFixed(1)}s`}
                            </td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </Show>

                <Show when={!racing() && !me()?.isHost}>
                  <p class="text-center text-sub">
                    Waiting for the host to start
                  </p>
                </Show>
              </>
            )}
          </Show>

          <Show when={message()}>
            <p role="alert" class="m-0 text-center text-error">
              {message()}
            </p>
          </Show>
        </div>
      </div>
    </div>
  );
}
