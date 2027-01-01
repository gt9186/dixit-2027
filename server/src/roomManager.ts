import crypto from 'node:crypto';
import {
  InternalGameState,
  addPlayer,
  advanceToNextRound,
  autoActForStalledPlayer,
  createInitialGameState,
  getPlayerPrivateState,
  getPublicGameState,
  hasReachedWinningCondition,
  removePlayerMidGame,
  resetToLobby,
  startGame,
  submitDecoyCards,
  submitStorytellerClue,
  submitVote,
  updateSettings,
  GameSettings,
} from '@dixit-2027/shared';
import { DeckLibrary } from './deckLoader.js';

export interface StoredAvatar {
  buffer: Buffer;
  mime: string;
  version: number;
}

export interface Room {
  code: string;
  hostSocketId: string | null;
  playerSockets: Map<string, string>; // playerId -> socketId
  avatars: Map<string, StoredAvatar>; // playerId -> raw image bytes (served over HTTP, never in game:state!)
  state: InternalGameState;
  createdAt: number;
  lastActivityAt: number;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_TTL_MS = 6 * 60 * 60 * 1000; // Prune abandoned rooms after 6 hours idle
const MAX_AVATAR_BYTES = 200_000;

function generateRoomCode(existing: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function cryptoRng(): number {
  return crypto.randomInt(0, 1_000_000) / 1_000_000;
}

function parseDataUrl(dataUrl?: string): { buffer: Buffer; mime: string } | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) return null;
  return { buffer, mime };
}

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private deckLibrary: DeckLibrary;

  constructor(deckLibrary: DeckLibrary) {
    this.deckLibrary = deckLibrary;
    // Periodic sweep of abandoned rooms so long-running sessions never leak memory
    const sweep = setInterval(() => this.pruneIdleRooms(), 30 * 60 * 1000);
    sweep.unref();
  }

  private touch(room: Room): void {
    room.lastActivityAt = Date.now();
  }

  pruneIdleRooms(now: number = Date.now()): number {
    let pruned = 0;
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.lastActivityAt > ROOM_TTL_MS) {
        this.rooms.delete(code);
        pruned += 1;
      }
    }
    return pruned;
  }

  private saveAvatarForPlayer(room: Room, playerId: string, dataUrl?: string): string | undefined {
    const parsed = parseDataUrl(dataUrl);
    if (!parsed) return undefined;
    const prevVersion = room.avatars.get(playerId)?.version ?? 0;
    const version = prevVersion + 1;
    room.avatars.set(playerId, {
      buffer: parsed.buffer,
      mime: parsed.mime,
      version,
    });
    return `/api/rooms/${room.code}/avatar/${playerId}?v=${version}`;
  }

  getPlayerAvatar(code: string, playerId: string): StoredAvatar | undefined {
    const room = this.getRoom(code);
    return room?.avatars.get(playerId);
  }

  createRoom(hostSocketId: string): Room {
    const code = generateRoomCode(new Set(this.rooms.keys()));
    const state = createInitialGameState(code, this.deckLibrary.getDefaultDeckIds());
    const now = Date.now();
    const room: Room = {
      code,
      hostSocketId,
      playerSockets: new Map(),
      avatars: new Map(),
      state,
      createdAt: now,
      lastActivityAt: now,
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  attachHost(code: string, hostSocketId: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    room.hostSocketId = hostSocketId;
    this.touch(room);
    return room;
  }

  joinPlayer(
    code: string,
    socketId: string,
    name: string,
    avatarId?: string,
    existingPlayerId?: string,
    avatarDataUrl?: string
  ): { room: Room; playerId: string; reconnected: boolean } {
    const room = this.getRoom(code);
    if (!room) {
      throw new Error('Room not found. Check the 4-letter code on the TV.');
    }
    this.touch(room);

    // 1. Reconnect by saved playerId
    if (existingPlayerId) {
      const existing = room.state.players.find((p) => p.id === existingPlayerId);
      if (existing) {
        existing.connected = true;
        const avatarUrl = this.saveAvatarForPlayer(room, existing.id, avatarDataUrl);
        if (avatarUrl) existing.avatarImage = avatarUrl;
        room.playerSockets.set(existing.id, socketId);
        return { room, playerId: existing.id, reconnected: true };
      }
    }

    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Please enter a player name.');
    }

    // 2. Check for name collision: allow reconnecting if disconnected, reject if actively connected!
    const nameMatch = room.state.players.find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (nameMatch) {
      if (!nameMatch.connected) {
        nameMatch.connected = true;
        const avatarUrl = this.saveAvatarForPlayer(room, nameMatch.id, avatarDataUrl);
        if (avatarUrl) nameMatch.avatarImage = avatarUrl;
        room.playerSockets.set(nameMatch.id, socketId);
        return { room, playerId: nameMatch.id, reconnected: true };
      }
      throw new Error('That name is already taken—try adding an initial!');
    }

    // 3. Brand-new player
    const playerId = crypto.randomUUID();
    const avatarUrl = this.saveAvatarForPlayer(room, playerId, avatarDataUrl);
    addPlayer(room.state, playerId, trimmed, avatarId, avatarUrl);
    room.playerSockets.set(playerId, socketId);
    return { room, playerId, reconnected: false };
  }

  handleDisconnect(socketId: string): { room: Room; playerId?: string } | null {
    for (const room of this.rooms.values()) {
      if (room.hostSocketId === socketId) {
        room.hostSocketId = null;
        return { room };
      }
      for (const [playerId, sId] of room.playerSockets.entries()) {
        if (sId === socketId) {
          room.playerSockets.delete(playerId);
          const player = room.state.players.find((p) => p.id === playerId);
          if (player) {
            player.connected = false;
          }
          return { room, playerId };
        }
      }
    }
    return null;
  }

  updatePlayerAvatar(code: string, playerId: string, avatarDataUrl: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    const player = room.state.players.find((p) => p.id === playerId);
    if (!player) throw new Error('Player not found.');
    const avatarUrl = this.saveAvatarForPlayer(room, playerId, avatarDataUrl);
    if (avatarUrl) {
      player.avatarImage = avatarUrl;
    }
    this.touch(room);
    return room;
  }

  kickPlayer(code: string, playerId: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    removePlayerMidGame(room.state, playerId, cryptoRng);
    room.playerSockets.delete(playerId);
    room.avatars.delete(playerId);
    this.touch(room);
    return room;
  }

  autoPlayPlayer(code: string, playerId: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    autoActForStalledPlayer(room.state, playerId, cryptoRng);
    this.touch(room);
    return room;
  }

  updateRoomSettings(code: string, patch: Partial<GameSettings>): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    updateSettings(room.state, patch);
    this.touch(room);
    return room;
  }

  startRoomGame(code: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    this.deckLibrary.reload();
    const allDeckIds = this.deckLibrary.getDefaultDeckIds();
    // Use selected decks if still valid, otherwise default to all loaded decks
    const validSelected = room.state.settings.selectedDeckIds.filter((id) =>
      allDeckIds.includes(id)
    );
    const activeDeckIds = validSelected.length > 0 ? validSelected : allDeckIds;
    room.state.settings.selectedDeckIds = activeDeckIds;
    const cards = this.deckLibrary.getCardsForDecks(activeDeckIds);
    startGame(room.state, cards, cryptoRng);
    this.touch(room);
    return room;
  }

  submitClue(
    code: string,
    playerId: string,
    cardId: string,
    clue: string = '',
    spokenAloud: boolean = true
  ): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    submitStorytellerClue(room.state, playerId, cardId, clue, spokenAloud, cryptoRng);
    this.touch(room);
    return room;
  }

  submitDecoy(code: string, playerId: string, cardIds: string[]): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    submitDecoyCards(room.state, playerId, cardIds, cryptoRng);
    this.touch(room);
    return room;
  }

  submitPlayerVote(
    code: string,
    playerId: string,
    slotIndices: number[]
  ): { room: Room; shouldAutoEndGame: boolean } {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    const roundCompleted = submitVote(room.state, playerId, slotIndices, cryptoRng);
    const shouldAutoEndGame = roundCompleted && hasReachedWinningCondition(room.state);
    this.touch(room);
    return { room, shouldAutoEndGame };
  }

  nextRound(code: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    advanceToNextRound(room.state, cryptoRng);
    this.touch(room);
    return room;
  }

  returnToLobby(code: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    resetToLobby(room.state);
    this.touch(room);
    return room;
  }

  getPublicState(room: Room) {
    return getPublicGameState(room.state);
  }

  getPrivateState(room: Room, playerId: string) {
    return getPlayerPrivateState(room.state, playerId);
  }
}
