import crypto from 'node:crypto';
import {
  InternalGameState,
  addPlayer,
  advanceToNextRound,
  createInitialGameState,
  getPlayerPrivateState,
  getPublicGameState,
  hasReachedWinningCondition,
  removePlayer,
  resetToLobby,
  startGame,
  submitDecoyCards,
  submitStorytellerClue,
  submitVote,
  updateSettings,
  GameSettings,
} from '@dixit-2027/shared';
import { DeckLibrary } from './deckLoader.js';

export interface Room {
  code: string;
  hostSocketId: string | null;
  playerSockets: Map<string, string>; // playerId -> socketId
  state: InternalGameState;
  createdAt: number;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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

export class RoomManager {
  private rooms: Map<string, Room> = new Map();
  private deckLibrary: DeckLibrary;

  constructor(deckLibrary: DeckLibrary) {
    this.deckLibrary = deckLibrary;
  }

  createRoom(hostSocketId: string): Room {
    const code = generateRoomCode(new Set(this.rooms.keys()));
    const state = createInitialGameState(code, this.deckLibrary.getDefaultDeckIds());
    const room: Room = {
      code,
      hostSocketId,
      playerSockets: new Map(),
      state,
      createdAt: Date.now(),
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
    return room;
  }

  joinPlayer(
    code: string,
    socketId: string,
    name: string,
    avatarId?: string,
    existingPlayerId?: string,
    avatarImage?: string
  ): { room: Room; playerId: string; reconnected: boolean } {
    const room = this.getRoom(code);
    if (!room) {
      throw new Error('Room not found. Check the 4-letter code on the TV.');
    }

    // Check for reconnect
    if (existingPlayerId) {
      const existing = room.state.players.find((p) => p.id === existingPlayerId);
      if (existing) {
        existing.connected = true;
        if (avatarImage && avatarImage.startsWith('data:image/') && avatarImage.length < 180_000) {
          existing.avatarImage = avatarImage;
        }
        room.playerSockets.set(existing.id, socketId);
        return { room, playerId: existing.id, reconnected: true };
      }
    }

    // Also allow reconnecting by exact same name if that player is disconnected
    const trimmed = name.trim();
    const disconnectedMatch = room.state.players.find(
      (p) => !p.connected && p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (disconnectedMatch) {
      disconnectedMatch.connected = true;
      if (avatarImage && avatarImage.startsWith('data:image/') && avatarImage.length < 180_000) {
        disconnectedMatch.avatarImage = avatarImage;
      }
      room.playerSockets.set(disconnectedMatch.id, socketId);
      return { room, playerId: disconnectedMatch.id, reconnected: true };
    }

    const playerId = crypto.randomUUID();
    addPlayer(room.state, playerId, name, avatarId, avatarImage);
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

  updatePlayerAvatar(code: string, playerId: string, avatarImage: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    const player = room.state.players.find((p) => p.id === playerId);
    if (!player) throw new Error('Player not found.');
    if (avatarImage && avatarImage.startsWith('data:image/') && avatarImage.length < 250_000) {
      player.avatarImage = avatarImage;
    }
    return room;
  }

  kickPlayer(code: string, playerId: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    if (room.state.phase !== 'LOBBY') {
      throw new Error('Players can only be removed in the lobby.');
    }
    removePlayer(room.state, playerId);
    room.playerSockets.delete(playerId);
    return room;
  }

  updateRoomSettings(code: string, patch: Partial<GameSettings>): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    updateSettings(room.state, patch);
    return room;
  }

  startRoomGame(code: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    this.deckLibrary.reload();
    const allDeckIds = this.deckLibrary.getDefaultDeckIds();
    room.state.settings.selectedDeckIds = allDeckIds;
    room.state.settings.targetScore = 30;
    const cards = this.deckLibrary.getCardsForDecks(allDeckIds);
    startGame(room.state, cards);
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
    return room;
  }

  submitDecoy(code: string, playerId: string, cardIds: string[]): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    submitDecoyCards(room.state, playerId, cardIds, cryptoRng);
    return room;
  }

  submitPlayerVote(
    code: string,
    playerId: string,
    slotIndices: number[]
  ): { room: Room; shouldAutoEndGame: boolean } {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    const roundCompleted = submitVote(room.state, playerId, slotIndices);
    const shouldAutoEndGame = roundCompleted && hasReachedWinningCondition(room.state);
    return { room, shouldAutoEndGame };
  }

  nextRound(code: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    advanceToNextRound(room.state);
    return room;
  }

  returnToLobby(code: string): Room {
    const room = this.getRoom(code);
    if (!room) throw new Error('Room not found.');
    resetToLobby(room.state);
    return room;
  }

  getPublicState(room: Room) {
    return getPublicGameState(room.state);
  }

  getPrivateState(room: Room, playerId: string) {
    return getPlayerPrivateState(room.state, playerId);
  }
}
