/**
 * Multiplayer race rooms, held in this process: they are gone after a restart
 * and a second backend instance would not see them. Clients poll; whoever
 * stops polling drops out.
 */
import {
  RaceLobby,
  RacePhase,
  RaceProgress,
  RaceRoom,
  RaceWordCount,
} from "@monkeytype/schemas/race";

const MAX_PLAYERS = 6;
const MAX_ROOMS = 100;
const STALE_MS = 8_000;
const COUNTDOWN_MS = 5_000;
const LIMIT_MS = 180_000;
const MAX_WPM = 350;
// no 0/o or 1/i: codes get read out loud
const CODE_LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";

type Player = {
  uid: string;
  name: string;
  seenAt: number;
  racing: boolean;
  progress: number;
  wpm: number;
  finishMs: number | null;
};

type Room = {
  code: string;
  wordCount: RaceWordCount;
  words: string[];
  raceId: number;
  startsAt: number | null;
  /** In joining order; the first one hosts. */
  players: Player[];
};

const rooms = new Map<string, Room>();
/** Last time each person looked at the lobby. */
const visitors = new Map<string, number>();

export class RaceRoomError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function phaseOf(room: Room, now: number): RacePhase {
  if (room.startsAt === null) return "lobby";
  if (now < room.startsAt) return "countdown";
  const done = room.players
    .filter((player) => player.racing)
    .every((player) => player.finishMs !== null);
  return done || now >= room.startsAt + LIMIT_MS ? "finished" : "racing";
}

function prune(now: number): void {
  for (const [uid, seenAt] of visitors) {
    if (now - seenAt > STALE_MS) visitors.delete(uid);
  }
  for (const [code, room] of rooms) {
    room.players = room.players.filter((p) => now - p.seenAt <= STALE_MS);
    if (room.players.length === 0) rooms.delete(code);
  }
}

function view(room: Room, uid: string, now: number): RaceRoom {
  return {
    code: room.code,
    phase: phaseOf(room, now),
    wordCount: room.wordCount,
    words: room.words,
    raceId: room.raceId,
    startsInMs: room.startsAt === null ? 0 : room.startsAt - now,
    players: room.players.map((player, index) => ({
      id: player.uid,
      name: player.name,
      isYou: player.uid === uid,
      isHost: index === 0,
      racing: player.racing,
      progress: player.progress,
      wpm: player.wpm,
      finishMs: player.finishMs,
    })),
  };
}

function newPlayer(uid: string, name: string, now: number): Player {
  return {
    uid,
    name,
    seenAt: now,
    racing: false,
    progress: 0,
    wpm: 0,
    finishMs: null,
  };
}

function member(
  code: string,
  uid: string,
  now: number,
): { room: Room; player: Player } {
  prune(now);
  const room = rooms.get(code);
  const player = room?.players.find((p) => p.uid === uid);
  if (room === undefined || player === undefined) {
    throw new RaceRoomError(404, "You are no longer in this room");
  }
  player.seenAt = now;
  return { room, player };
}

export function leaveRooms(uid: string): void {
  for (const [code, room] of rooms) {
    room.players = room.players.filter((player) => player.uid !== uid);
    if (room.players.length === 0) rooms.delete(code);
  }
}

export function getLobby(uid: string, now = Date.now()): RaceLobby {
  visitors.set(uid, now);
  prune(now);

  const online = new Set(visitors.keys());
  for (const room of rooms.values()) {
    for (const player of room.players) online.add(player.uid);
  }
  online.delete(uid);

  return {
    online: online.size,
    rooms: [...rooms.values()].map((room) => ({
      code: room.code,
      host: room.players[0]?.name ?? "",
      players: room.players.length,
      wordCount: room.wordCount,
      racing: ["countdown", "racing"].includes(phaseOf(room, now)),
    })),
  };
}

export function createRoom(
  uid: string,
  name: string,
  wordCount: RaceWordCount,
  now = Date.now(),
): RaceRoom {
  leaveRooms(uid);
  prune(now);
  if (rooms.size >= MAX_ROOMS) {
    throw new RaceRoomError(503, "Too many rooms are open");
  }
  let code = "";
  while (code === "" || rooms.has(code)) {
    code = Array.from(
      { length: 5 },
      () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)],
    ).join("");
  }
  const room: Room = {
    code,
    wordCount,
    words: [],
    raceId: 0,
    startsAt: null,
    players: [newPlayer(uid, name, now)],
  };
  rooms.set(code, room);
  return view(room, uid, now);
}

export function joinRoom(
  code: string,
  uid: string,
  name: string,
  now = Date.now(),
): RaceRoom {
  prune(now);
  const room = rooms.get(code);
  if (room === undefined) throw new RaceRoomError(404, "No room has this code");
  if (!room.players.some((player) => player.uid === uid)) {
    if (["countdown", "racing"].includes(phaseOf(room, now))) {
      throw new RaceRoomError(409, "That room is racing, try again in a bit");
    }
    if (room.players.length >= MAX_PLAYERS) {
      throw new RaceRoomError(409, "That room is full");
    }
    leaveRooms(uid);
    room.players.push(newPlayer(uid, name, now));
  }
  return view(room, uid, now);
}

export function startRace(
  code: string,
  uid: string,
  words: string[],
  now = Date.now(),
): RaceRoom {
  const { room } = member(code, uid, now);
  if (room.players[0]?.uid !== uid) {
    throw new RaceRoomError(403, "Only the host starts the race");
  }
  if (room.players.length < 2) {
    throw new RaceRoomError(409, "Wait for someone to join");
  }
  if (["countdown", "racing"].includes(phaseOf(room, now))) {
    throw new RaceRoomError(409, "The race is already on");
  }
  if (words.length !== room.wordCount) {
    throw new RaceRoomError(400, "Wrong number of words");
  }
  room.words = words;
  room.raceId += 1;
  room.startsAt = now + COUNTDOWN_MS;
  for (const player of room.players) {
    Object.assign(player, {
      racing: true,
      progress: 0,
      wpm: 0,
      finishMs: null,
    });
  }
  return view(room, uid, now);
}

/**
 * Stores a member's progress. `finished` is set only on the update that takes
 * them over the line, with a speed measured by the server's clock.
 */
export function updateRoom(
  code: string,
  uid: string,
  update: RaceProgress,
  now = Date.now(),
): {
  room: RaceRoom;
  finished?: { words: RaceWordCount; wpm: number; acc: number };
} {
  const { room, player } = member(code, uid, now);
  let finished: { words: RaceWordCount; wpm: number; acc: number } | undefined;
  if (
    player.racing &&
    player.finishMs === null &&
    room.startsAt !== null &&
    phaseOf(room, now) === "racing"
  ) {
    const elapsed = Math.max(1, now - room.startsAt);
    const length = room.words.join(" ").length;
    const progress = Math.max(player.progress, update.progress);
    const wpm = Math.round((progress * length) / 5 / (elapsed / 60_000));
    // nobody types this fast: ignore the update
    if (wpm <= MAX_WPM) {
      player.progress = progress;
      player.wpm = wpm;
      if (progress === 1) {
        player.finishMs = elapsed;
        finished = { words: room.wordCount, wpm, acc: update.acc };
      }
    }
  }
  return { room: view(room, uid, now), finished };
}

export const __testing = {
  reset: (): void => {
    rooms.clear();
    visitors.clear();
  },
};
