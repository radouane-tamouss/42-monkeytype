import type { GameBoardEntry } from "@monkeytype/schemas/games";
import type { NitroBoardEntry } from "@monkeytype/schemas/nitro";

import {
  LeaderboardEntry,
  XpLeaderboardEntry,
} from "@monkeytype/schemas/leaderboards";
import { createColumnHelper, type RowData } from "@tanstack/solid-table";
import { parseISO } from "date-fns";
import { format as dateFormat } from "date-fns/format";
import { formatDistanceToNow } from "date-fns/formatDistanceToNow";
import {
  Accessor,
  createMemo,
  JSXElement,
  Match,
  Show,
  Switch,
} from "solid-js";

import type { AttackBoardEntry } from "../../../ape/attack";
import type { RaceBoardEntry } from "../../../ape/race";

import { getUserId } from "../../../auth/state";
import { hasConnection } from "../../../collections/connections";
import { getConfig } from "../../../config/store";
import { bp, BreakpointKey } from "../../../states/breakpoints";
import { cn } from "../../../utils/cn";
import { secondsToString } from "../../../utils/date-and-time";
import { formatPercentage, formatTypingSpeed } from "../../../utils/format";
import { abbreviateNumber } from "../../../utils/numbers";
import { Fa } from "../../common/Fa";
import {
  DataTable,
  DataTableColumnDef,
  DataTableFeatures,
} from "../../common/table/DataTable";
import { User } from "../../common/User";

type SpeedEntry = LeaderboardEntry;
type XpEntry = XpLeaderboardEntry;
type AttackEntry = AttackBoardEntry;
export type TableEntry =
  | SpeedEntry
  | XpEntry
  | AttackEntry
  | RaceBoardEntry
  | NitroBoardEntry
  | GameBoardEntry;

export function Table(
  props: {
    type:
      | "speed"
      | "xp"
      | "attack"
      | "race"
      | "nitro"
      | "spelling"
      | "sprint"
      /** a browser game: a score and nothing else */
      | "score";
    entries: TableEntry[];
    filtered: boolean;
    hideHeader?: true;
  } & (
    | {
        scrollToUser: Accessor<boolean>;
        userOverride?: never;
      }
    | {
        scrollToUser?: never;
        userOverride: Accessor<JSXElement>;
      }
  ),
): JSXElement {
  const commonProps = createMemo(() => ({
    id:
      props.userOverride !== undefined
        ? "leaderboardTableUser"
        : "leaderboardTable",
    hideHeader: props.hideHeader,
    class: cn(
      "table-auto [&>tbody>tr>td]:py-3 [&>tbody>tr>td]:whitespace-nowrap [&>thead>tr>th]:align-middle",
      "[&>tbody>tr>td]:px-2 [&>tbody>tr>td]:text-[0.75em] [&>thead>tr>th]:px-2 [&>thead>tr>th]:text-[0.75em]",
      "xs:[&>tbody>tr>td]:px-2 xs:[&>tbody>tr>td]:text-[0.8em] xs:[&>thead>tr>th]:px-2 xs:[&>thead>tr>th]:text-[0.8em]",
      "sm:[&>tbody>tr>td]:px-4 sm:[&>tbody>tr>td]:text-[1em] sm:[&>thead>tr>th]:px-4 sm:[&>thead>tr>th]:text-[1em]",
      "xl:[&>tbody>tr>td]:px-6 xl:[&>thead>tr>th]:px-6",
    ),
    rowSelection:
      props.userOverride !== undefined
        ? undefined
        : {
            getRowId: (row: { uid: string }) => row.uid,
            activeRow: getUserId,
            class: cn(
              "text-main [&>td>div]:text-main [&>td>div>a]:text-main",
              "[&_[data-ui-element=button]]:[--themable-button-text:var(--text-main)]",
            ),
          },
    scrollToSelectedRow: props.scrollToUser,
  }));

  const speedColumns = createMemo(() => {
    return getSpeedColumns({
      filtered: props.filtered,
      userOverride: props.userOverride,
      addHeader: props.userOverride !== undefined && bp().xl,
    });
  });
  const xpColumns = createMemo(() =>
    getXpColumns({
      filtered: props.filtered,
      userOverride: props.userOverride,
      addHeader: props.userOverride !== undefined && bp().xl,
    }),
  );
  const attackColumns = createMemo(() =>
    getAttackColumns({
      userOverride: props.userOverride,
      addHeader: props.userOverride !== undefined && bp().xl,
    }),
  );

  const raceColumns = createMemo(() =>
    getRaceColumns({
      userOverride: props.userOverride,
      addHeader: props.userOverride !== undefined && bp().xl,
    }),
  );

  const nitroColumns = createMemo(() =>
    getNitroColumns({
      userOverride: props.userOverride,
      addHeader: props.userOverride !== undefined && bp().xl,
    }),
  );

  const gameColumns = createMemo(() =>
    getGameColumns({
      scoreHeader:
        props.type === "sprint"
          ? "wpm"
          : props.type === "score"
            ? "score"
            : "words",
      accuracy: props.type !== "score",
      userOverride: props.userOverride,
      addHeader: props.userOverride !== undefined && bp().xl,
    }),
  );

  return (
    <Switch>
      <Match
        when={
          props.type === "spelling" ||
          props.type === "sprint" ||
          props.type === "score"
        }
      >
        <DataTable
          {...commonProps()}
          columns={gameColumns()}
          data={props.entries as GameBoardEntry[]}
          noDataRow={{
            content: <NoEntriesFound />,
          }}
        />
      </Match>
      <Match when={props.type === "nitro"}>
        <DataTable
          {...commonProps()}
          columns={nitroColumns()}
          data={props.entries as NitroBoardEntry[]}
          noDataRow={{
            content: <NoEntriesFound />,
          }}
        />
      </Match>
      <Match when={props.type === "race"}>
        <DataTable
          {...commonProps()}
          columns={raceColumns()}
          data={props.entries as RaceBoardEntry[]}
          noDataRow={{
            content: <NoEntriesFound />,
          }}
        />
      </Match>
      <Match when={props.type === "speed"}>
        <DataTable
          {...commonProps()}
          columns={speedColumns()}
          data={props.entries as LeaderboardEntry[]}
          noDataRow={{
            content: <NoEntriesFound />,
          }}
        />
      </Match>
      <Match when={props.type === "xp"}>
        <DataTable
          {...commonProps()}
          columns={xpColumns()}
          data={props.entries as XpLeaderboardEntry[]}
          noDataRow={{
            content: <NoEntriesFound />,
          }}
        />
      </Match>
      <Match when={props.type === "attack"}>
        <DataTable
          {...commonProps()}
          columns={attackColumns()}
          data={props.entries as AttackBoardEntry[]}
          noDataRow={{
            content: <NoEntriesFound />,
          }}
        />
      </Match>
    </Switch>
  );
}

function NoEntriesFound(): JSXElement {
  return (
    <div class="flex flex-row items-center justify-center rounded bg-sub-alt p-4 text-text">
      <div>No entries found ¯\_(ツ)_/¯</div>
    </div>
  );
}

const friendsRankColumn = () =>
  createColumnHelper<DataTableFeatures, SpeedEntry | XpEntry>().accessor(
    "friendsRank",
    {
      header: () => <Fa icon="fa-user-friends" />,
      cell: (info) =>
        info.getValue() === 1 ? <Fa icon="fa-crown" /> : info.getValue(),
      meta: {
        align: "center",
        headerMeta: {
          "aria-label": "Rank among these players",
          "data-balloon-pos": "down",
        },
      },
    },
  );

const rankColumn = (filtered: boolean) =>
  createColumnHelper<DataTableFeatures, SpeedEntry | XpEntry>().accessor(
    "rank",
    {
      header: () => <Fa icon={filtered ? "fa-users" : "fa-hashtag"} />,
      cell: (info) =>
        info.getValue() === 1 ? <Fa icon="fa-crown" /> : info.getValue(),
      meta: {
        align: "center",
        headerMeta: {
          "aria-label": "Global rank",
          "data-balloon-pos": "down",
        },
      },
    },
  );

const userColumn = ({
  userOverride,
}: {
  userOverride?: Accessor<JSXElement>;
}) =>
  createColumnHelper<DataTableFeatures, SpeedEntry | XpEntry>().accessor(
    "uid",
    {
      header: "name",
      cell: (info) =>
        userOverride?.() ?? (
          <>
            <User
              avatarFallback="user-circle"
              avatarColor="sub"
              flagsColor="sub"
              user={info.row.original}
              isFriend={hasConnection(info.row.original.uid, "accepted")}
              class="w-min text-[1em] [&_[data-ui-element=button]]:[--themable-button-text:var(--text-color)]"
              linkToProfile={true}
            />
            <Show when={info.row.original.ftCampus}>
              <div class="text-em-xs text-sub">
                {[info.row.original.ftCampus, info.row.original.ftPromo]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </Show>
          </>
        ),
      meta: {
        cellMeta: () => ({ class: "w-full" }),
      },
    },
  );

function defineResponsivePair<T extends RowData>() {
  return <KA extends string & keyof T, KB extends string & keyof T>({
    columns,
    switchBreakpoint: breakpoint,
    addHeader,
    mergedMeta,
    subtitleClass = "text-em-xs opacity-50 sm:text-em-base",
  }: {
    columns: [
      { path: KA; header: string; format: (value: T[KA]) => string },
      { path: KB; header: string; format: (value: T[KB]) => string },
    ];
    switchBreakpoint: BreakpointKey;
    addHeader?: boolean;
    mergedMeta?: { breakpoint?: BreakpointKey };
    subtitleClass?: string;
  }): DataTableColumnDef<T>[] => {
    const [a, b] = columns;

    return [
      {
        id: a.path,
        accessorFn: (row: T) => row[a.path],
        header: a.header,
        cell: (info: { getValue: () => T[KA] }) =>
          wrapWithHeader({
            value: a.format(info.getValue()),
            header: a.header,
            enabled: addHeader,
          }),
        meta: { align: "right" as const, breakpoint },
      },
      {
        id: b.path,
        accessorFn: (row: T) => row[b.path],
        header: b.header,
        cell: (info: { getValue: () => T[KB] }) =>
          wrapWithHeader({
            value: b.format(info.getValue()),
            header: b.header,
            enabled: addHeader,
          }),
        meta: { align: "right" as const, breakpoint },
      },
      {
        id: a.path + b.path.charAt(0).toUpperCase() + b.path.slice(1),
        accessorFn: (row: T) => row[a.path],
        header: () => (
          <>
            <div>{a.header}</div>
            <div class={subtitleClass}>{b.header}</div>
          </>
        ),
        cell: (info: { getValue: () => T[KA]; row: { original: T } }) => (
          <>
            <div>{a.format(info.getValue())}</div>
            <div class="text-sub">{b.format(info.row.original[b.path])}</div>
          </>
        ),
        meta: {
          align: "right" as const,
          maxBreakpoint: breakpoint,
          ...mergedMeta,
        },
      },
    ];
  };
}

function getSpeedColumns({
  filtered,
  userOverride,
  addHeader,
}: {
  filtered: boolean;
  userOverride?: Accessor<JSXElement>;
  addHeader?: boolean;
}): DataTableColumnDef<SpeedEntry>[] {
  const defineColumn = createColumnHelper<DataTableFeatures, SpeedEntry>()
    .accessor;
  const columns = [
    friendsRankColumn() as DataTableColumnDef<SpeedEntry>,
    rankColumn(filtered) as DataTableColumnDef<SpeedEntry>,
    userColumn({ userOverride }) as DataTableColumnDef<SpeedEntry>,
    ...defineResponsivePair<SpeedEntry>()({
      columns: [
        {
          path: "wpm",
          header: getConfig.typingSpeedUnit,
          format: (v) => formatTypingSpeed(v, { showDecimalPlaces: true }),
        },
        {
          path: "acc",
          header: "accuracy",
          format: (v) => formatPercentage(v, { showDecimalPlaces: true }),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
    }),
    ...defineResponsivePair<SpeedEntry>()({
      columns: [
        {
          path: "raw",
          header: "raw",
          format: (v) => formatTypingSpeed(v, { showDecimalPlaces: true }),
        },
        {
          path: "consistency",
          header: "consistency",
          format: (v) => formatPercentage(v, { showDecimalPlaces: true }),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
      mergedMeta: { breakpoint: "xs" },
    }),
    defineColumn("timestamp", {
      header: "date",
      cell: (info) =>
        info.getValue() !== undefined ? (
          addHeader ? (
            wrapWithHeader({
              value: dateFormat(info.getValue(), "dd MMM yyyy HH:mm"),
              header: "date",
              enabled: true,
            })
          ) : (
            <div class="text-em-sm">
              <div>{dateFormat(info.getValue(), "dd MMM yyyy")}</div>
              <div class="text-sub">{dateFormat(info.getValue(), "HH:mm")}</div>
            </div>
          )
        ) : (
          ""
        ),
      meta: {
        align: "right",
      },
    }),
  ];

  //remove first column if not filtered
  if (!filtered) {
    columns.shift();
  }

  //mark each column non sortable
  return columns.map((it) => ({ ...it, enableSorting: false }));
}

function getAttackColumns({
  userOverride,
  addHeader,
}: {
  userOverride?: Accessor<JSXElement>;
  addHeader?: boolean;
}): DataTableColumnDef<AttackEntry>[] {
  const defineColumn = createColumnHelper<DataTableFeatures, AttackEntry>()
    .accessor;
  const columns = [
    rankColumn(false) as DataTableColumnDef<AttackEntry>,
    userColumn({ userOverride }) as DataTableColumnDef<AttackEntry>,
    ...defineResponsivePair<AttackEntry>()({
      columns: [
        {
          path: "score",
          header: "score",
          format: (v) => (v < 1000 ? String(v) : abbreviateNumber(v)),
        },
        {
          path: "wave",
          header: "wave",
          format: (v) => String(v),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
    }),
    ...defineResponsivePair<AttackEntry>()({
      columns: [
        {
          path: "wpm",
          header: getConfig.typingSpeedUnit,
          format: (v) => formatTypingSpeed(v, { showDecimalPlaces: true }),
        },
        {
          path: "acc",
          header: "accuracy",
          format: (v) => formatPercentage(v, { showDecimalPlaces: true }),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
      mergedMeta: { breakpoint: "xs" },
    }),
    defineColumn("timestamp", {
      header: "date",
      cell: (info) =>
        info.getValue() !== undefined ? (
          addHeader ? (
            wrapWithHeader({
              value: dateFormat(info.getValue(), "dd MMM yyyy HH:mm"),
              header: "date",
              enabled: true,
            })
          ) : (
            <div class="text-em-sm">
              <div>{dateFormat(info.getValue(), "dd MMM yyyy")}</div>
              <div class="text-sub">{dateFormat(info.getValue(), "HH:mm")}</div>
            </div>
          )
        ) : (
          ""
        ),
      meta: {
        align: "right",
      },
    }),
  ];

  return columns.map((it) => ({ ...it, enableSorting: false }));
}

function getRaceColumns({
  userOverride,
  addHeader,
}: {
  userOverride?: Accessor<JSXElement>;
  addHeader?: boolean;
}): DataTableColumnDef<RaceBoardEntry>[] {
  const defineColumn = createColumnHelper<DataTableFeatures, RaceBoardEntry>()
    .accessor;
  const columns = [
    rankColumn(false) as DataTableColumnDef<RaceBoardEntry>,
    userColumn({ userOverride }) as DataTableColumnDef<RaceBoardEntry>,
    ...defineResponsivePair<RaceBoardEntry>()({
      columns: [
        {
          path: "wpm",
          header: getConfig.typingSpeedUnit,
          format: (v) => formatTypingSpeed(v, { showDecimalPlaces: false }),
        },
        {
          path: "acc",
          header: "accuracy",
          format: (v) => formatPercentage(v, { showDecimalPlaces: false }),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
    }),
    defineColumn("timestamp", {
      header: "date",
      cell: (info) => {
        const value = dateFormat(info.getValue(), "dd MMM yyyy");
        return addHeader
          ? wrapWithHeader({ value, header: "date", enabled: true })
          : value;
      },
      meta: {
        align: "right",
      },
    }),
  ];

  return columns.map((it) => ({ ...it, enableSorting: false }));
}

function getNitroColumns({
  userOverride,
  addHeader,
}: {
  userOverride?: Accessor<JSXElement>;
  addHeader?: boolean;
}): DataTableColumnDef<NitroBoardEntry>[] {
  const defineColumn = createColumnHelper<DataTableFeatures, NitroBoardEntry>()
    .accessor;
  const columns = [
    rankColumn(false) as DataTableColumnDef<NitroBoardEntry>,
    userColumn({ userOverride }) as DataTableColumnDef<NitroBoardEntry>,
    ...defineResponsivePair<NitroBoardEntry>()({
      columns: [
        {
          path: "distanceM",
          header: "distance",
          format: (v) => `${v} m`,
        },
        {
          path: "wordsDone",
          header: "words",
          format: (v) => v.toFixed(0),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
    }),
    defineColumn("day", {
      header: "date",
      cell: (info) => {
        const value = dateFormat(parseISO(info.getValue()), "dd MMM yyyy");
        return addHeader
          ? wrapWithHeader({ value, header: "date", enabled: true })
          : value;
      },
      meta: {
        align: "right",
      },
    }),
  ];

  return columns.map((it) => ({ ...it, enableSorting: false }));
}

function getGameColumns({
  scoreHeader,
  accuracy,
  userOverride,
  addHeader,
}: {
  scoreHeader: string;
  accuracy: boolean;
  userOverride?: Accessor<JSXElement>;
  addHeader?: boolean;
}): DataTableColumnDef<GameBoardEntry>[] {
  const defineColumn = createColumnHelper<DataTableFeatures, GameBoardEntry>()
    .accessor;
  const columns = [
    rankColumn(false) as DataTableColumnDef<GameBoardEntry>,
    userColumn({ userOverride }) as DataTableColumnDef<GameBoardEntry>,
    ...defineResponsivePair<GameBoardEntry>()({
      columns: [
        {
          path: "score",
          header: scoreHeader,
          format: (v) => v.toFixed(0),
        },
        {
          path: "accuracy",
          header: "accuracy",
          format: (v) => formatPercentage(v, { showDecimalPlaces: false }),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
    }),
    defineColumn("day", {
      header: "date",
      cell: (info) => {
        const value = dateFormat(parseISO(info.getValue()), "dd MMM yyyy");
        return addHeader
          ? wrapWithHeader({ value, header: "date", enabled: true })
          : value;
      },
      meta: {
        align: "right",
      },
    }),
  ];

  return columns
    .filter(
      (it) =>
        accuracy || !("accessorKey" in it && it.accessorKey === "accuracy"),
    )
    .map((it) => ({ ...it, enableSorting: false }));
}

function getXpColumns({
  filtered,
  userOverride,
  addHeader,
}: {
  filtered: boolean;
  userOverride?: Accessor<JSXElement>;
  addHeader?: boolean;
}): DataTableColumnDef<XpEntry>[] {
  const defineColumn = createColumnHelper<DataTableFeatures, XpEntry>()
    .accessor;
  const columns = [
    friendsRankColumn() as DataTableColumnDef<XpEntry>,
    rankColumn(filtered) as DataTableColumnDef<XpEntry>,
    userColumn({ userOverride }) as DataTableColumnDef<XpEntry>,
    ...defineResponsivePair<XpEntry>()({
      columns: [
        {
          path: "totalXp",
          header: "xp gained",
          format: (v) => (v < 1000 ? v.toFixed(0) : abbreviateNumber(v)),
        },
        {
          path: "timeTypedSeconds",
          header: "time typed",
          format: (v) => secondsToString(Math.round(v), true, true, ":"),
        },
      ],
      switchBreakpoint: "xl",
      addHeader,
      subtitleClass: "whitespace-nowrap opacity-50",
    }),

    defineColumn("lastActivityTimestamp", {
      header: "date",
      cell: (info) =>
        info.getValue() !== undefined ? (
          addHeader ? (
            wrapWithHeader({
              value: dateFormat(info.getValue(), "dd MMM yyyy HH:mm"),
              header: "last activity",
              enabled: true,
            })
          ) : (
            <>
              <div>{dateFormat(info.getValue(), "dd MMM yyyy")}</div>
              <div class="text-sub">{dateFormat(info.getValue(), "HH:mm")}</div>
            </>
          )
        ) : (
          ""
        ),
      meta: {
        align: "right",
        cellMeta: (info) =>
          info.value !== undefined
            ? {
                "aria-label": formatDistanceToNow(info.value, {
                  addSuffix: true,
                }),
                "data-balloon-pos": "left",
              }
            : {},
      },
    }),
  ];

  //remove first column if not filtered
  if (!filtered) {
    columns.shift();
  }

  //mark each column as non sortable
  return columns.map((it) => ({
    ...it,
    enableSorting: false,
  }));
}

function wrapWithHeader(options: {
  value: string;
  header: string;
  enabled?: boolean;
}): string | JSXElement {
  return options.enabled ? (
    <>
      <div class="text-xs text-sub">{options.header}</div>
      <div>{options.value}</div>
    </>
  ) : (
    options.value
  );
}
