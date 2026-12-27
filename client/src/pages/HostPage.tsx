import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import {
  AVATARS,
  PublicGameState,
  ServerNetworkInfo,
} from '@dixit-2027/shared';
import {
  Check,
  Crown,
  Layers,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { getSocket } from '../lib/socket';
import { sound } from '../lib/sound';
import { SparkleBackdrop } from '../components/SparkleBackdrop';
import { CardBack } from '../components/CardBack';
import { ScoreTrack } from '../components/ScoreTrack';

const HOST_ROOM_KEY = 'dixit2027_host_room';

export const HostPage: React.FC = () => {
  const [game, setGame] = useState<PublicGameState | null>(null);
  const [netInfo, setNetInfo] = useState<ServerNetworkInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const prevPlayerCount = useRef(0);
  const prevPhase = useRef<string | null>(null);

  useEffect(() => {
    fetch('/api/info')
      .then((r) => r.json())
      .then((data: ServerNetworkInfo) => setNetInfo(data))
      .catch(() => {});

    const socket = getSocket();

    const initRoom = () => {
      const savedRoom = sessionStorage.getItem(HOST_ROOM_KEY);
      if (savedRoom) {
        socket.emit('host:reattach', savedRoom, (res: { ok: boolean }) => {
          if (!res?.ok) {
            socket.emit('host:createRoom', (createRes: { ok: boolean; roomCode?: string }) => {
              if (createRes?.ok && createRes.roomCode) {
                sessionStorage.setItem(HOST_ROOM_KEY, createRes.roomCode);
              }
            });
          }
        });
      } else {
        socket.emit('host:createRoom', (createRes: { ok: boolean; roomCode?: string }) => {
          if (createRes?.ok && createRes.roomCode) {
            sessionStorage.setItem(HOST_ROOM_KEY, createRes.roomCode);
          }
        });
      }
    };

    const handleState = (state: PublicGameState) => {
      setGame(state);
    };

    socket.on('game:state', handleState);
    if (socket.connected) {
      initRoom();
    } else {
      socket.once('connect', initRoom);
    }

    return () => {
      socket.off('game:state', handleState);
    };
  }, []);

  // Celebrative sound cues & confetti on phase transitions
  useEffect(() => {
    if (!game) return;
    if (game.players.length > prevPlayerCount.current) {
      sound.playJoin();
    }
    prevPlayerCount.current = game.players.length;

    if (prevPhase.current && prevPhase.current !== game.phase) {
      if (game.phase === 'VOTING') {
        sound.playReveal();
      } else if (game.phase === 'REVEAL_SCORING') {
        sound.playScore();
      } else if (game.phase === 'GAME_OVER') {
        sound.playVictory();
        const fire = () =>
          confetti({
            particleCount: 90,
            spread: 85,
            origin: { y: 0.62 },
            colors: ['#F5C451', '#FF5D9E', '#3CE6C8', '#FFE49B', '#C084FC'],
          });
        fire();
        setTimeout(fire, 550);
        setTimeout(fire, 1100);
      }
    }
    prevPhase.current = game.phase;
  }, [game]);

  const joinUrl = useMemo(() => {
    if (!game) return '';
    const base = netInfo?.joinBaseUrl || window.location.origin;
    return `${base}/play/${game.roomCode}`;
  }, [game, netInfo]);

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  const handleToggleDeck = (deckId: string) => {
    if (!game) return;
    const current = game.settings.selectedDeckIds;
    const next = current.includes(deckId)
      ? current.length > 1
        ? current.filter((id) => id !== deckId)
        : current
      : [...current, deckId];
    getSocket().emit('host:updateSettings', {
      roomCode: game.roomCode,
      settings: { selectedDeckIds: next },
    });
  };

  const handleTargetScore = (score: number) => {
    if (!game) return;
    getSocket().emit('host:updateSettings', {
      roomCode: game.roomCode,
      settings: { targetScore: score },
    });
  };

  const handleKick = (playerId: string) => {
    if (!game) return;
    getSocket().emit('host:kickPlayer', { roomCode: game.roomCode, playerId });
  };

  const handleStartGame = () => {
    if (!game) return;
    setError(null);
    getSocket().emit('host:startGame', game.roomCode, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  };

  const handleNextRound = () => {
    if (!game) return;
    getSocket().emit('host:nextRound', game.roomCode);
  };

  const handleReturnToLobby = () => {
    if (!game) return;
    getSocket().emit('host:returnToLobby', game.roomCode);
  };

  if (!game) {
    return (
      <div className="min-h-screen festive-bg flex flex-col items-center justify-center text-[#FFE49B] gap-4">
        <Sparkles className="w-10 h-10 animate-spin" />
        <p className="font-[family-name:var(--font-display)] text-xl tracking-widest">
          PREPARING TABLE...
        </p>
      </div>
    );
  }

  const storyteller = game.players.find((p) => p.id === game.storytellerId) ?? null;
  const storytellerAvatar = storyteller
    ? AVATARS.find((a) => a.id === storyteller.avatarId) ?? AVATARS[0]
    : null;

  const getAvatar = (avatarId: string) => AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];

  const cardGridCols =
    game.tableCards.length <= 4
      ? 'grid-cols-2 md:grid-cols-4'
      : game.tableCards.length <= 6
      ? 'grid-cols-3 md:grid-cols-6'
      : 'grid-cols-3 md:grid-cols-4 lg:grid-cols-6';

  return (
    <div className="min-h-screen festive-bg relative flex flex-col overflow-x-hidden">
      <SparkleBackdrop />

      {/* Top TV Header Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 lg:px-10 py-4 border-b border-[#F5C451]/15 bg-[#0B0D1D]/45 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-[#F5C451]" />
            <span className="font-[family-name:var(--font-display)] text-2xl font-extrabold tracking-widest gold-text">
              DIXIT 2027
            </span>
          </div>
          {game.phase !== 'LOBBY' && (
            <span className="px-3 py-1 rounded-full bg-[#F5C451]/15 border border-[#F5C451]/35 text-xs font-bold uppercase tracking-widest text-[#FFE49B]">
              Round {game.roundNumber}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/6 border border-white/10 text-xs font-semibold text-[#FFF7E8]/80">
            <Wifi className="w-3.5 h-3.5 text-[#3CE6C8]" />
            <span>Room</span>
            <strong className="font-[family-name:var(--font-display)] text-sm tracking-[0.2em] text-[#FFE49B]">
              {game.roomCode}
            </strong>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FFF7E8]/70">
            <Layers className="w-4 h-4 text-[#F5C451]" />
            <span>{game.drawPileCount > 0 ? `${game.drawPileCount} left` : `${netInfo?.decks.reduce((s, d) => s + d.cardCount, 0) ?? 0} cards`}</span>
          </div>
          <button
            onClick={toggleMute}
            className="w-9 h-9 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-white/60" /> : <Volume2 className="w-4 h-4 text-[#FFE49B]" />}
          </button>
        </div>
      </header>

      {/* MAIN CONTENT STAGE */}
      <main className="relative z-10 flex-1 flex flex-col justify-center px-6 lg:px-10 py-6 max-w-[1600px] w-full mx-auto">
        <AnimatePresence mode="wait">
          {/* ===================== LOBBY ===================== */}
          {game.phase === 'LOBBY' && (
            <motion.div
              key="lobby"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              {/* Left: QR Join Plaque */}
              <div className="lg:col-span-5 glass-panel rounded-3xl p-7 flex flex-col items-center text-center">
                <span className="text-xs font-bold uppercase tracking-[0.24em] text-[#FFE49B]/80">
                  Scan with Phone Camera to Join
                </span>

                <div className="mt-5 p-4 rounded-3xl bg-[#FFFDF7] shadow-[0_0_45px_rgba(245,196,81,0.28)] border-4 border-[#F5C451]">
                  <QRCodeSVG
                    value={joinUrl || 'http://localhost:5173'}
                    size={228}
                    level="M"
                    bgColor="#FFFDF7"
                    fgColor="#120F28"
                  />
                </div>

                <div className="mt-5 flex flex-col items-center">
                  <span className="text-xs uppercase tracking-[0.2em] text-white/55">
                    Room Code
                  </span>
                  <div className="mt-1 font-[family-name:var(--font-display)] text-5xl font-extrabold tracking-[0.28em] gold-text">
                    {game.roomCode}
                  </div>
                </div>

                <div className="mt-4 px-4 py-2 rounded-xl bg-white/6 border border-white/10 text-xs text-[#3CE6C8] font-mono break-all">
                  {joinUrl}
                </div>
                <p className="mt-2.5 text-xs text-white/50">
                  Make sure phones are connected to the same home Wi-Fi
                </p>
              </div>

              {/* Right: Players + Deck & Game Settings */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                {/* Connected Players */}
                <div className="glass-panel rounded-3xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <Users className="w-5 h-5 text-[#F5C451]" />
                      <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#FFF7E8]">
                        Party Guests ({game.players.length}/12)
                      </h2>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white/8 text-white/70">
                      {game.players.length < 3
                        ? `Need ${3 - game.players.length} more to start`
                        : game.players.length === 3
                        ? '3-Player Mode (2 decoys each)'
                        : game.players.length >= 7
                        ? 'Odyssey Party Mode (2 votes)'
                        : 'Classic Mode Ready!'}
                    </span>
                  </div>

                  {game.players.length === 0 ? (
                    <div className="py-10 text-center border border-dashed border-white/15 rounded-2xl">
                      <p className="text-base text-white/65">
                        Waiting for friends to scan the QR code...
                      </p>
                      <p className="text-xs text-white/40 mt-1">
                        3 to 12 players can join from their own phones
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <AnimatePresence>
                        {game.players.map((p) => {
                          const av = getAvatar(p.avatarId);
                          return (
                            <motion.div
                              key={p.id}
                              initial={{ scale: 0.7, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.7, opacity: 0 }}
                              className="group relative flex items-center gap-3 p-3 rounded-2xl bg-white/7 border border-white/12"
                            >
                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0 border"
                                style={{
                                  backgroundColor: `${p.color}22`,
                                  borderColor: `${p.color}99`,
                                }}
                              >
                                {av.emoji}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-sm truncate text-[#FFF7E8]">
                                  {p.name}
                                </div>
                                <div className="text-[11px] text-emerald-300/80 font-medium">
                                  {p.connected ? 'Ready' : 'Reconnecting...'}
                                </div>
                              </div>
                              <button
                                onClick={() => handleKick(p.id)}
                                className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-full bg-white/10 hover:bg-rose-500/80 flex items-center justify-center transition-all cursor-pointer"
                                title="Remove player"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {/* Deck Selection & Target Score */}
                <div className="glass-panel rounded-3xl p-6 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  <div className="sm:col-span-7">
                    <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#FFE49B]/80 mb-3">
                      Active Card Decks
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {(netInfo?.decks ?? []).map((deck) => {
                        const selected = game.settings.selectedDeckIds.includes(deck.id);
                        return (
                          <button
                            key={deck.id}
                            onClick={() => handleToggleDeck(deck.id)}
                            className={`flex items-center gap-3 p-2.5 pr-4 rounded-2xl border transition-all cursor-pointer text-left ${
                              selected
                                ? 'bg-[#F5C451]/15 border-[#F5C451] shadow-[0_0_20px_rgba(245,196,81,0.2)]'
                                : 'bg-white/5 border-white/12 opacity-60 hover:opacity-90'
                            }`}
                          >
                            {deck.coverUrl && (
                              <img
                                src={deck.coverUrl}
                                alt={deck.name}
                                className="w-10 h-14 object-cover rounded-lg border border-white/20"
                              />
                            )}
                            <div>
                              <div className="text-sm font-bold text-[#FFF7E8]">{deck.name}</div>
                              <div className="text-xs text-[#FFE49B]/80">
                                {deck.cardCount} illustrated cards
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="sm:col-span-5">
                    <div className="text-xs font-bold uppercase tracking-[0.18em] text-[#FFE49B]/80 mb-3">
                      Winning Score
                    </div>
                    <div className="flex gap-2">
                      {[15, 20, 30].map((pts) => (
                        <button
                          key={pts}
                          onClick={() => handleTargetScore(pts)}
                          className={`flex-1 py-2.5 rounded-xl font-bold text-sm border cursor-pointer transition-all ${
                            game.settings.targetScore === pts
                              ? 'bg-[#F5C451] text-[#141026] border-[#FFE49B]'
                              : 'bg-white/6 text-white/75 border-white/12 hover:bg-white/12'
                          }`}
                        >
                          {pts} pts
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {error && (
                  <div className="px-4 py-3 rounded-2xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm font-medium">
                    {error}
                  </div>
                )}

                <button
                  onClick={handleStartGame}
                  disabled={game.players.length < 3}
                  className="w-full py-4.5 px-8 rounded-2xl font-[family-name:var(--font-display)] text-xl font-extrabold tracking-wider gold-button disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-3 cursor-pointer transition-transform active:scale-[0.99]"
                >
                  <Play className="w-5 h-5 fill-current" />
                  START CELEBRATION
                </button>
              </div>
            </motion.div>
          )}

          {/* ===================== STORYTELLER CLUE ===================== */}
          {game.phase === 'STORYTELLER_CLUE' && storyteller && storytellerAvatar && (
            <motion.div
              key="storyteller"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="flex flex-col items-center text-center gap-7"
            >
              <div className="flex items-center gap-3 px-5 py-2 rounded-full bg-[#F5C451]/15 border border-[#F5C451]/40 text-[#FFE49B] text-sm font-bold uppercase tracking-[0.2em]">
                <Crown className="w-4 h-4" />
                Round {game.roundNumber} Storyteller
              </div>

              <div className="flex flex-col items-center gap-3">
                <motion.div
                  animate={{ y: [0, -6, 0] }}
                  transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                  className="w-24 h-24 rounded-full flex items-center justify-center text-5xl border-2 shadow-[0_0_45px_rgba(245,196,81,0.35)]"
                  style={{
                    backgroundColor: `${storyteller.color}25`,
                    borderColor: storyteller.color,
                  }}
                >
                  {storytellerAvatar.emoji}
                </motion.div>
                <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-5xl font-extrabold gold-text">
                  {storyteller.name}&apos;s Turn
                </h1>
                <p className="text-lg text-[#FFF7E8]/75 max-w-xl">
                  <strong>{storyteller.name}</strong> is picking a secret card and crafting a clue
                  on their phone...
                </p>
              </div>

              <motion.div
                animate={{ rotate: [-2, 2, -2] }}
                transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
                className="w-44"
              >
                <CardBack label="Choosing Clue..." />
              </motion.div>

              <div className="w-full max-w-3xl mt-2">
                <ScoreTrack
                  players={game.players}
                  targetScore={game.settings.targetScore}
                  storytellerId={game.storytellerId}
                />
              </div>
            </motion.div>
          )}

          {/* ===================== DECOY SUBMISSION ===================== */}
          {game.phase === 'DECOY_SUBMISSION' && storyteller && (
            <motion.div
              key="decoy"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="flex flex-col items-center text-center gap-8"
            >
              {/* Prominent Clue Banner */}
              <div className="glass-panel rounded-3xl px-8 sm:px-14 py-7 max-w-4xl w-full border-[#F5C451]/45 shadow-[0_0_50px_rgba(245,196,81,0.16)]">
                <div className="text-xs font-bold uppercase tracking-[0.24em] text-[#FFE49B]/75 mb-2">
                  {storyteller.name}&apos;s Clue
                </div>
                <div className="font-[family-name:var(--font-serif)] italic text-3xl sm:text-5xl font-bold text-[#FFF7E8] flex items-center justify-center gap-3">
                  {game.spokenAloud && <Mic className="w-8 h-8 text-[#FF5D9E] shrink-0" />}
                  <span>
                    {game.spokenAloud ? 'Listen to the Storyteller!' : `“${game.clue}”`}
                  </span>
                </div>
              </div>

              <p className="text-lg text-[#FFF7E8]/80">
                Everyone else: choose{' '}
                <strong className="text-[#FFE49B]">
                  {game.decoysRequiredPerPlayer}{' '}
                  {game.decoysRequiredPerPlayer === 1 ? 'card' : 'cards'}
                </strong>{' '}
                from your phone that best matches the clue!
              </p>

              {/* Player submission cards / checkmarks */}
              <div className="flex flex-wrap items-center justify-center gap-5 max-w-5xl">
                {game.players.map((p) => {
                  const isST = p.id === game.storytellerId;
                  const isReady = isST || game.readyPlayerIds.includes(p.id);
                  const av = getAvatar(p.avatarId);
                  return (
                    <motion.div
                      key={p.id}
                      animate={{ scale: isReady ? 1 : 0.95, opacity: isReady ? 1 : 0.6 }}
                      className={`flex flex-col items-center gap-2.5 p-4 rounded-2xl border w-36 ${
                        isReady
                          ? 'bg-[#F5C451]/15 border-[#F5C451]/60'
                          : 'bg-white/5 border-white/12'
                      }`}
                    >
                      <div className="relative">
                        <div
                          className="w-12 h-12 rounded-full flex items-center justify-center text-2xl border"
                          style={{
                            backgroundColor: `${p.color}22`,
                            borderColor: p.color,
                          }}
                        >
                          {av.emoji}
                        </div>
                        {isReady && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-400 text-[#0B0D1D] flex items-center justify-center shadow"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </motion.div>
                        )}
                      </div>
                      <span className="text-sm font-bold truncate w-full">{p.name}</span>
                      <span className="text-[11px] font-semibold text-[#FFE49B]/80">
                        {isST ? 'Storyteller' : isReady ? 'Card Locked!' : 'Picking...'}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* ===================== VOTING & REVEAL SCORING ===================== */}
          {(game.phase === 'VOTING' || game.phase === 'REVEAL_SCORING') && (
            <motion.div
              key="table-cards"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-5"
            >
              {/* Clue & Outcome Header */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 glass-panel rounded-2xl px-6 py-4">
                <div className="text-center md:text-left">
                  <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#FFE49B]/75">
                    {storyteller?.name}&apos;s Clue
                  </div>
                  <div className="font-[family-name:var(--font-serif)] italic text-2xl sm:text-3xl font-bold text-[#FFF7E8]">
                    {game.spokenAloud ? 'Spoken Aloud Clue' : `“${game.clue}”`}
                  </div>
                </div>

                {game.phase === 'VOTING' ? (
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-[#FFF7E8]/80">
                      Votes Cast:{' '}
                      <strong className="text-[#FFE49B]">
                        {game.readyPlayerIds.length} / {game.players.length - 1}
                      </strong>
                    </span>
                    <div className="flex -space-x-2">
                      {game.players
                        .filter((p) => p.id !== game.storytellerId)
                        .map((p) => {
                          const voted = game.readyPlayerIds.includes(p.id);
                          const av = getAvatar(p.avatarId);
                          return (
                            <div
                              key={p.id}
                              title={`${p.name}${voted ? ' (Voted)' : ' (Thinking)'}`}
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-base border-2 transition-all ${
                                voted
                                  ? 'scale-105 opacity-100 ring-2 ring-emerald-400'
                                  : 'opacity-35 grayscale'
                              }`}
                              style={{
                                backgroundColor: '#151432',
                                borderColor: p.color,
                              }}
                            >
                              {av.emoji}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-xs font-bold uppercase tracking-widest text-[#3CE6C8]">
                        {game.lastRoundSummary?.outcome === 'SOME_GUESSED' &&
                          '✨ Perfect Balance!'}
                        {game.lastRoundSummary?.outcome === 'ALL_GUESSED' &&
                          '😅 Too Obvious — Everyone Guessed!'}
                        {game.lastRoundSummary?.outcome === 'NONE_GUESSED' &&
                          '🌫️ Too Mysterious — Nobody Guessed!'}
                      </div>
                      <div className="text-xs text-white/65">
                        {game.lastRoundSummary?.outcome === 'SOME_GUESSED'
                          ? 'Storyteller & correct guessers earn +3 pts'
                          : 'Storyteller gets 0 · Everyone else gets +2 pts'}
                      </div>
                    </div>
                    <button
                      onClick={handleNextRound}
                      className="px-6 py-3 rounded-xl font-bold text-sm gold-button cursor-pointer whitespace-nowrap"
                    >
                      Next Round →
                    </button>
                  </div>
                )}
              </div>

              {/* Card Gallery Grid */}
              <div className={`grid ${cardGridCols} gap-4 lg:gap-5 items-start`}>
                {game.tableCards.map((tc, i) => {
                  const isReveal = game.phase === 'REVEAL_SCORING';
                  const owner = isReveal
                    ? game.players.find((p) => p.id === tc.ownerId)
                    : null;
                  const ownerAv = owner ? getAvatar(owner.avatarId) : null;
                  const voters = isReveal
                    ? (tc.voterIds ?? [])
                        .map((vid) => game.players.find((p) => p.id === vid))
                        .filter(Boolean)
                    : [];

                  return (
                    <motion.div
                      key={tc.card.id}
                      initial={{ rotateY: 90, opacity: 0, y: 18 }}
                      animate={{ rotateY: 0, opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, delay: i * 0.1 }}
                      className="flex flex-col items-center gap-2.5"
                    >
                      <div
                        className={`relative w-full aspect-[2/3] rounded-2xl overflow-hidden transition-all duration-500 ${
                          isReveal && tc.isStorytellerCard
                            ? 'card-frame-storyteller scale-[1.03]'
                            : 'card-frame'
                        }`}
                      >
                        <img
                          src={tc.card.imageUrl}
                          alt={`Card ${tc.slotIndex + 1}`}
                          className="w-full h-full object-cover"
                        />

                        {/* Numbered Gold Medallion */}
                        <div className="absolute top-2.5 left-2.5 w-9 h-9 rounded-full bg-[#0B0D1D]/85 border-2 border-[#F5C451] flex items-center justify-center font-[family-name:var(--font-display)] text-lg font-extrabold text-[#FFE49B] shadow-lg">
                          {tc.slotIndex + 1}
                        </div>

                        {/* Storyteller Ribbon on Reveal */}
                        {isReveal && tc.isStorytellerCard && (
                          <motion.div
                            initial={{ y: -20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-[#F5C451] text-[#141026] text-[11px] font-extrabold uppercase tracking-wider flex items-center gap-1 shadow-lg"
                          >
                            <Crown className="w-3.5 h-3.5" />
                            True Card
                          </motion.div>
                        )}

                        {/* Vote Tokens Overlay on Reveal */}
                        {isReveal && voters.length > 0 && (
                          <div className="absolute bottom-2.5 inset-x-2.5 flex flex-wrap justify-center gap-1.5">
                            {voters.map((voter) => {
                              if (!voter) return null;
                              const vAv = getAvatar(voter.avatarId);
                              return (
                                <motion.div
                                  key={voter.id}
                                  initial={{ scale: 0, y: 16 }}
                                  animate={{ scale: 1, y: 0 }}
                                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                                  className="px-2 py-1 rounded-full bg-[#0B0D1D]/90 border text-xs font-bold flex items-center gap-1 shadow-lg"
                                  style={{ borderColor: voter.color }}
                                >
                                  <span>{vAv.emoji}</span>
                                  <span className="max-w-[72px] truncate">{voter.name}</span>
                                </motion.div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Owner Label on Reveal */}
                      {isReveal && owner && ownerAv && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-white/8 border border-white/12"
                        >
                          <span>{ownerAv.emoji}</span>
                          <span className="truncate max-w-[120px]">{owner.name}</span>
                          {!tc.isStorytellerCard && voters.length > 0 && (
                            <span className="text-emerald-300 font-extrabold">
                              +{Math.min(3, voters.length)}
                            </span>
                          )}
                        </motion.div>
                      )}
                    </motion.div>
                  );
                })}
              </div>

              {/* Animated Score Track on Reveal */}
              {game.phase === 'REVEAL_SCORING' && (
                <ScoreTrack
                  players={game.players}
                  targetScore={game.settings.targetScore}
                  deltas={game.lastRoundSummary?.deltas}
                  storytellerId={game.storytellerId}
                />
              )}
            </motion.div>
          )}

          {/* ===================== GAME OVER PODIUM ===================== */}
          {game.phase === 'GAME_OVER' && (
            <motion.div
              key="gameover"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center gap-7 max-w-3xl mx-auto w-full"
            >
              <div className="w-20 h-20 rounded-full bg-[#F5C451]/20 border-2 border-[#F5C451] flex items-center justify-center shadow-[0_0_50px_rgba(245,196,81,0.5)]">
                <Trophy className="w-10 h-10 text-[#FFE49B]" />
              </div>

              <div>
                <div className="text-xs font-bold uppercase tracking-[0.28em] text-[#FFE49B]/80">
                  Dixit 2027 Champion
                </div>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-5xl sm:text-6xl font-extrabold gold-text">
                  {game.players
                    .filter((p) => game.winnerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' & ')}
                </h1>
              </div>

              <ScoreTrack
                players={game.players}
                targetScore={game.settings.targetScore}
              />

              <div className="flex flex-wrap items-center justify-center gap-4 mt-2">
                <button
                  onClick={handleStartGame}
                  className="px-8 py-4 rounded-2xl font-bold text-base gold-button flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  Play Again
                </button>
                <button
                  onClick={handleReturnToLobby}
                  className="px-7 py-4 rounded-2xl font-bold text-base bg-white/10 hover:bg-white/16 border border-white/15 flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Back to Lobby
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};
