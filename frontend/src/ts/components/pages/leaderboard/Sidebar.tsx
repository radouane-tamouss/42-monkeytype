import { AttackDifficulty } from "@monkeytype/schemas/attack";
import { ValidModeRule } from "@monkeytype/schemas/configuration";
import { Language } from "@monkeytype/schemas/languages";
import { defaultTimeModes, Mode } from "@monkeytype/schemas/shared";
import { Accessor, For, JSXElement, Show } from "solid-js";

import { isAuthenticated } from "../../../auth/state";
import { isTyping, Selection } from "../../../states/leaderboard-selection";
import { FaSolidIcon } from "../../../types/font-awesome";
import { Button } from "../../common/Button";

type GroupItem<T> = { id: T; text: string; icon: FaSolidIcon };

type LanguagesByModeByMode2 = Partial<Record<Mode, Record<string, Language[]>>>;

type ValidLeaderboards = {
  allTime: LanguagesByModeByMode2;
  weekly: LanguagesByModeByMode2;
  daily: LanguagesByModeByMode2;
};

type Players = "everyone" | "campus" | "promo" | "friends";

export type ModeSelect = Pick<
  Extract<Selection, { type: "daily" | "allTime" }>,
  "mode" | "mode2"
>;

export function Sidebar(props: {
  selection: Accessor<Selection>;
  onSelect: (selection: Selection) => void;
  validModeRules: ValidModeRule[];
  connectionsEnabled: boolean;
}): JSXElement {
  const updateSelection = (patch: Partial<Selection>) => {
    props.onSelect(
      normalizeSelection(
        { ...props.selection(), ...patch } as Selection,
        getValidLeaderboards(props.validModeRules),
      ),
    );
  };

  const selectType = (type: Selection["type"]) => {
    if (type === "nitro" || type === "spelling" || type === "sprint") {
      updateSelection({ type, level: props.selection().level ?? "normal" });
      return;
    }
    updateSelection({ type, level: undefined, scope: undefined });
  };

  const selectMode = (value: ModeSelect) => {
    updateSelection({ mode: value.mode, mode2: value.mode2 });
  };

  const selectLanguage = (language: Language) => {
    updateSelection({ language });
  };
  const selectDifficulty = (difficulty: AttackDifficulty) => {
    updateSelection({ difficulty });
  };
  const selectWords = (words: "10" | "25" | "50") => {
    updateSelection({ words });
  };
  const selectLevel = (level: "easy" | "normal" | "hard") => {
    updateSelection({ level });
  };
  const selectScope = (scope: "daily" | "alltime") => {
    updateSelection({ scope });
  };
  const hasOwnBoard = (): boolean => !isTyping(props.selection());
  const selectPlayers = (players: Players) => {
    updateSelection({
      friendsOnly: players === "friends",
      ftScope:
        players === "campus" || players === "promo" ? players : undefined,
    });
  };
  const players = (): Players =>
    props.selection().ftScope ??
    (props.selection().friendsOnly ? "friends" : "everyone");
  const playerItems = (): GroupItem<Players>[] => [
    { id: "everyone", text: "all 42", icon: "fa-users" },
    { id: "campus", text: "my campus", icon: "fa-building" },
    { id: "promo", text: "my promo", icon: "fa-graduation-cap" },
    ...(props.connectionsEnabled
      ? [
          {
            id: "friends" as const,
            text: "friends only",
            icon: "fa-user-friends" as const,
          },
        ]
      : []),
  ];

  return (
    <>
      <Group
        selected={props.selection().type}
        onSelect={selectType}
        items={[
          {
            id: "allTime",
            text: "all-time english",
            icon: "fa-globe-americas",
          },
          { id: "weekly", text: "weekly xp", icon: "fa-calendar-day" },
          { id: "daily", text: "daily", icon: "fa-sun" },
        ]}
      />
      <div class="-mb-2 text-center text-em-sm text-sub">games</div>
      <Group
        selected={props.selection().type}
        onSelect={selectType}
        items={[
          { id: "attack", text: "attack", icon: "fa-crosshairs" },
          { id: "race", text: "race", icon: "fa-flag-checkered" },
          { id: "nitro", text: "nitro", icon: "fa-bolt" },
          { id: "spelling", text: "spelling", icon: "fa-volume-up" },
          { id: "sprint", text: "c sprint", icon: "fa-code" },
        ]}
      />
      <Show when={isAuthenticated() && !hasOwnBoard()}>
        <Group
          selected={players()}
          onSelect={selectPlayers}
          items={playerItems()}
        />
      </Show>

      <Show when={props.selection().type !== "weekly" && !hasOwnBoard()}>
        <Group
          selected={{
            mode: props.selection().mode as Mode,
            mode2: props.selection().mode2 as string,
          }}
          onSelect={selectMode}
          items={getModeButtons(
            getValidLeaderboards(props.validModeRules)[
              props.selection().type as "allTime" | "daily"
            ],
            props.selection().language,
          )}
        />
      </Show>
      <Show when={props.selection().type === "daily"}>
        <Group
          selected={props.selection().language}
          onSelect={selectLanguage}
          items={getLanguageButtons(
            getValidLeaderboards(props.validModeRules).daily,
            props.selection().mode,
            props.selection().mode2,
          )}
        />
      </Show>
      <Show when={props.selection().type === "race"}>
        <Group
          selected={props.selection().words}
          onSelect={selectWords}
          items={[
            { id: "10", text: "10 words", icon: "fa-bolt" },
            { id: "25", text: "25 words", icon: "fa-car-side" },
            { id: "50", text: "50 words", icon: "fa-road" },
          ]}
        />
      </Show>
      <Show
        when={["nitro", "spelling", "sprint"].includes(props.selection().type)}
      >
        <Group
          selected={props.selection().scope}
          onSelect={selectScope}
          items={[
            { id: "daily", text: "today", icon: "fa-sun" },
            { id: "alltime", text: "all time", icon: "fa-globe-americas" },
          ]}
        />
        <Show when={props.selection().type !== "sprint"}>
          <Group
            selected={props.selection().level}
            onSelect={selectLevel}
            items={[
              { id: "easy", text: "easy", icon: "fa-feather" },
              { id: "normal", text: "normal", icon: "fa-car-side" },
              { id: "hard", text: "hard", icon: "fa-fire" },
            ]}
          />
        </Show>
      </Show>
      <Show when={props.selection().type === "attack"}>
        <Group
          selected={props.selection().difficulty}
          onSelect={selectDifficulty}
          items={[
            { id: "easy", text: "easy", icon: "fa-feather" },
            { id: "normal", text: "normal", icon: "fa-fighter-jet" },
            { id: "expert", text: "expert", icon: "fa-fire" },
          ]}
        />
      </Show>
    </>
  );
}

function Group<T>(props: {
  items: GroupItem<T>[];
  selected: T | undefined;
  onSelect: (selected: T) => void;
}): JSXElement {
  const isEqual = (a: unknown, b: unknown): boolean =>
    typeof a === "object" ? JSON.stringify(a) === JSON.stringify(b) : a === b;

  return (
    <div class="mb-4 grid gap-4 rounded-xl bg-sub-alt p-4">
      <For each={props.items}>
        {(item) => (
          <Button
            onClick={() => props.onSelect(item.id)}
            fa={{ icon: item.icon }}
            text={item.text}
            class="justify-start px-[0.75em]"
            active={isEqual(item.id, props.selected)}
          />
        )}
      </For>
    </div>
  );
}

function normalizeSelection(
  draft: Selection,
  valid: ValidLeaderboards,
): Selection {
  if (draft.type === "weekly") {
    return {
      type: "weekly",
      friendsOnly: draft.friendsOnly,
      ftScope: draft.ftScope,
      previous: false,
    };
  }

  if (draft.type === "attack") {
    return {
      type: "attack",
      friendsOnly: false,
      previous: false,
      difficulty: draft.difficulty ?? "normal",
    };
  }

  if (draft.type === "race") {
    return {
      type: "race",
      friendsOnly: false,
      previous: false,
      words: draft.words ?? "25",
    };
  }

  // only the games with their own boards carry a level
  if (draft.level !== undefined) {
    return {
      type: draft.type,
      friendsOnly: false,
      previous: false,
      level: draft.type === "sprint" ? "normal" : draft.level,
      scope: draft.scope ?? "daily",
    };
  }

  let { mode, mode2, language } = draft;
  const validModes = valid[draft.type];

  if (validModes === undefined) throw new Error("no valid leaderboards");

  if (mode === null || validModes[mode] === undefined) {
    const firstMode = Object.keys(validModes).sort()[0] as Mode | undefined;
    if (!firstMode) {
      throw new Error(`No valid mode for type ${draft.type}`);
    }
    mode = firstMode;
  }

  const validMode2 = validModes[mode] as Record<string, Language[]>;

  if (mode2 === null || validMode2[mode2] === undefined) {
    const firstMode2 = Object.keys(validMode2).sort(
      (a, b) => parseInt(a) - parseInt(b),
    )[0];
    if (firstMode2 === undefined) {
      throw new Error(`No valid mode2 for ${draft.type}:${mode}`);
    }
    mode2 = firstMode2;
  }

  const supportedLanguages = validMode2[mode2];
  if (!supportedLanguages || supportedLanguages.length === 0) {
    throw new Error(`Invalid leaderboard config for ${mode}:${mode2}`);
  }

  if (!language || !supportedLanguages.includes(language)) {
    language = supportedLanguages.sort()[0] as Language;
  }

  return {
    type: draft.type,
    friendsOnly: draft.friendsOnly,
    ftScope: draft.ftScope,
    previous: draft.previous,
    mode,
    mode2,
    language,
  };
}

function getModeButtons(
  valid: LanguagesByModeByMode2,
  language?: Language,
): GroupItem<ModeSelect>[] {
  const modes = Object.entries(valid).flatMap(([mode, mode2List]) =>
    Object.entries(mode2List)
      .filter(
        ([_, languages]) =>
          language === undefined || languages.includes(language),
      )
      .flatMap(([mode2]) => ({
        id: { mode, mode2 },
        text: `${mode} ${mode2}`,
        icon: mode === "time" ? "fa-clock" : "fa-align-left",
      })),
  );

  return modes as GroupItem<ModeSelect>[];
}

function getLanguageButtons(
  valid: LanguagesByModeByMode2,
  mode: Mode | undefined,
  mode2: string | undefined,
): GroupItem<Language>[] {
  if (mode === undefined || mode2 === undefined) return [];

  return (valid[mode]?.[mode2] ?? []).map((language) => ({
    id: language,
    text: language,
    icon: "fa-globe",
  }));
}
function getValidLeaderboards(
  validModeRules: ValidModeRule[],
): ValidLeaderboards {
  //a rule can contain multiple values. create a flat list out of them
  const dailyRules = validModeRules.flatMap((rule) => {
    const languages = convertRuleOption(rule.language) as Language[];
    const mode2List = convertRuleOption(rule.mode2);

    return mode2List.map((mode2) => ({
      mode: rule.mode as Mode,
      mode2,
      languages,
    }));
  });

  return {
    allTime: {
      time: Object.fromEntries(
        defaultTimeModes.map((duration) => [duration, ["english"]]),
      ),
    },
    weekly: {},
    daily: dailyRules.reduce<
      Partial<Record<Mode, Record<string /*mode2*/, Language[]>>>
    >((acc, { mode, mode2, languages }) => {
      let modes = acc[mode];
      if (modes === undefined) {
        modes = {};
        acc[mode] = modes;
      }

      let modes2 = modes[mode2];
      if (modes2 === undefined) {
        modes2 = [];
        modes[mode2] = modes2;
      }

      modes2.push(...languages);
      return acc;
    }, {}),
  };
}

function convertRuleOption(rule: string): string[] {
  return rule.startsWith("(") ? rule.slice(1, -1).split("|") : [rule];
}
