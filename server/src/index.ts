import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { GameSettings, ServerNetworkInfo } from '@dixit-2027/shared';
import { DeckLibrary } from './deckLoader.js';
import { getLocalLanIp } from './network.js';
import { Room, RoomManager } from './roomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = path.resolve(__dirname, '../..');
const DECKS_DIR = path.join(ROOT_DIR, 'decks');
const CLIENT_DIST_DIR = path.join(ROOT_DIR, 'client', 'dist');

const PORT = Number(process.env.PORT || 3001);
const CLIENT_DEV_PORT = Number(process.env.CLIENT_PORT || 5173);
const IS_PROD = fs.existsSync(path.join(CLIENT_DIST_DIR, 'index.html'));

const app = express();
app.use(cors());
app.use(express.json());

const deckLibrary = new DeckLibrary(DECKS_DIR);
const roomManager = new RoomManager(deckLibrary);

// Serve card artwork with caching
app.use(
  '/decks',
  express.static(DECKS_DIR, {
    maxAge: '7d',
  })
);

app.get('/api/info', (req, res) => {
  deckLibrary.reload();
  const lanIp = getLocalLanIp();
  const activePort = IS_PROD ? PORT : CLIENT_DEV_PORT;
  const info: ServerNetworkInfo = {
    lanIp,
    port: activePort,
    joinBaseUrl: `http://${lanIp}:${activePort}`,
    decks: deckLibrary.listDecks(),
  };
  res.json(info);
});

// Serve player selfie avatars over HTTP (keeps Socket.IO game:state broadcasts tiny!)
app.get('/api/rooms/:code/avatar/:playerId', (req, res) => {
  const avatar = roomManager.getPlayerAvatar(req.params.code, req.params.playerId);
  if (!avatar) {
    res.status(404).end();
    return;
  }
  res.setHeader('Content-Type', avatar.mime);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(avatar.buffer);
});

if (IS_PROD) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile('index.html', { root: CLIENT_DIST_DIR });
  });
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

function broadcastRoom(room: Room) {
  const publicState = roomManager.getPublicState(room);
  io.to(`room:${room.code}`).emit('game:state', publicState);

  for (const [playerId, socketId] of room.playerSockets.entries()) {
    const privateState = roomManager.getPrivateState(room, playerId);
    io.to(socketId).emit('player:private', privateState);
  }
}

io.on('connection', (socket) => {
  socket.on('host:createRoom', (callback?: (res: { ok: boolean; roomCode?: string; error?: string }) => void) => {
    try {
      const room = roomManager.createRoom(socket.id);
      socket.join(`room:${room.code}`);
      broadcastRoom(room);
      callback?.({ ok: true, roomCode: room.code });
    } catch (err) {
      callback?.({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('host:reattach', (roomCode: string, callback?: (res: { ok: boolean; error?: string }) => void) => {
    try {
      const room = roomManager.attachHost(roomCode, socket.id);
      socket.join(`room:${room.code}`);
      broadcastRoom(room);
      callback?.({ ok: true });
    } catch (err) {
      callback?.({ ok: false, error: (err as Error).message });
    }
  });

  socket.on(
    'host:updateSettings',
    (
      payload: { roomCode: string; settings: Partial<GameSettings> },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const room = roomManager.updateRoomSettings(payload.roomCode, payload.settings);
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'host:kickPlayer',
    (
      payload: { roomCode: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const room = roomManager.kickPlayer(payload.roomCode, payload.playerId);
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'host:autoPlayPlayer',
    (
      payload: { roomCode: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const room = roomManager.autoPlayPlayer(payload.roomCode, payload.playerId);
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on('host:startGame', (roomCode: string, callback?: (res: { ok: boolean; error?: string }) => void) => {
    try {
      const room = roomManager.startRoomGame(roomCode);
      broadcastRoom(room);
      callback?.({ ok: true });
    } catch (err) {
      callback?.({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('host:nextRound', (roomCode: string, callback?: (res: { ok: boolean; error?: string }) => void) => {
    try {
      const room = roomManager.nextRound(roomCode);
      broadcastRoom(room);
      callback?.({ ok: true });
    } catch (err) {
      callback?.({ ok: false, error: (err as Error).message });
    }
  });

  socket.on('host:returnToLobby', (roomCode: string, callback?: (res: { ok: boolean; error?: string }) => void) => {
    try {
      const room = roomManager.returnToLobby(roomCode);
      broadcastRoom(room);
      callback?.({ ok: true });
    } catch (err) {
      callback?.({ ok: false, error: (err as Error).message });
    }
  });

  socket.on(
    'player:join',
    (
      payload: {
        roomCode: string;
        name: string;
        avatarId?: string;
        avatarImage?: string;
        playerId?: string;
      },
      callback?: (res: {
        ok: boolean;
        playerId?: string;
        reconnected?: boolean;
        publicState?: ReturnType<RoomManager['getPublicState']>;
        privateState?: ReturnType<RoomManager['getPrivateState']>;
        error?: string;
      }) => void
    ) => {
      try {
        const { room, playerId, reconnected } = roomManager.joinPlayer(
          payload.roomCode,
          socket.id,
          payload.name,
          payload.avatarId,
          payload.playerId,
          payload.avatarImage
        );
        socket.join(`room:${room.code}`);
        const publicState = roomManager.getPublicState(room);
        const privateState = roomManager.getPrivateState(room, playerId);
        broadcastRoom(room);
        callback?.({ ok: true, playerId, reconnected, publicState, privateState });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'player:sync',
    (
      payload: { roomCode: string; playerId: string },
      callback?: (res: {
        ok: boolean;
        publicState?: ReturnType<RoomManager['getPublicState']>;
        privateState?: ReturnType<RoomManager['getPrivateState']>;
        error?: string;
      }) => void
    ) => {
      try {
        const room = roomManager.getRoom(payload.roomCode);
        if (!room) {
          callback?.({ ok: false, error: 'Room not found.' });
          return;
        }
        const player = room.state.players.find((p) => p.id === payload.playerId);
        if (!player) {
          callback?.({ ok: false, error: 'Player not found in room.' });
          return;
        }
        player.connected = true;
        room.playerSockets.set(player.id, socket.id);
        socket.join(`room:${room.code}`);
        const publicState = roomManager.getPublicState(room);
        const privateState = roomManager.getPrivateState(room, player.id);
        socket.emit('game:state', publicState);
        socket.emit('player:private', privateState);
        callback?.({ ok: true, publicState, privateState });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'player:updateAvatar',
    (
      payload: { roomCode: string; playerId: string; avatarImage: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const room = roomManager.updatePlayerAvatar(
          payload.roomCode,
          payload.playerId,
          payload.avatarImage
        );
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'player:submitClue',
    (
      payload: { roomCode: string; playerId: string; cardId: string; clue?: string; spokenAloud?: boolean },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const room = roomManager.submitClue(
          payload.roomCode,
          payload.playerId,
          payload.cardId,
          payload.clue ?? '',
          payload.spokenAloud ?? true
        );
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'player:submitDecoy',
    (
      payload: { roomCode: string; playerId: string; cardId?: string; cardIds?: string[] },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const ids = payload.cardIds ?? (payload.cardId ? [payload.cardId] : []);
        const room = roomManager.submitDecoy(payload.roomCode, payload.playerId, ids);
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on(
    'player:submitVote',
    (
      payload: { roomCode: string; playerId: string; slotIndices: number[] },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      try {
        const { room } = roomManager.submitPlayerVote(
          payload.roomCode,
          payload.playerId,
          payload.slotIndices
        );
        broadcastRoom(room);
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: (err as Error).message });
      }
    }
  );

  socket.on('disconnect', () => {
    const result = roomManager.handleDisconnect(socket.id);
    if (result) {
      broadcastRoom(result.room);
    }
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLocalLanIp();
  const activePort = IS_PROD ? PORT : CLIENT_DEV_PORT;
  console.log(`\n✨ Dixit 2027 Server running!`);
  console.log(`   TV Host Screen:  http://localhost:${activePort}/host`);
  console.log(`   Home Wi-Fi URL:  http://${lanIp}:${activePort}`);
  console.log(`   Decks Loaded:    ${deckLibrary.listDecks().map((d) => `${d.name} (${d.cardCount})`).join(', ') || 'None'}\n`);
});
