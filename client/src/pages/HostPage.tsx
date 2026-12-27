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
    socket.on('connect', initRoom);
    if (socket.connected) {
      initRoom();
    }

    return () => {
      socket.off('game:state', handleState);
      socket.off('connect', initRoom);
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
            particleCount: 110,
            spread: 95,
            origin: { y: 0.6 },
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

  const totalCards = useMemo(
    () => netInfo?.decks.reduce((s, d) => s + d.cardCount, 0) ?? 0,
    [netInfo]
  );

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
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
      <div className="min-h-screen festive-bg flex flex-col items-center justify-center text-[#FFE49B] gap-5">
        <Sparkles className="w-14 h-14 animate-spin" />
        <p className="font-[family-name:var(--font-display)] text-3xl tracking-widest">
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
      <header className="relative z-10 flex items-center justify-between px-8 lg:px-12 py-5 border-b border-[#F5C451]/20 bg-[#0B0D1D]/55 backdrop-blur-md">
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-[#F5C451]" />
            <span className="font-[family-name:var(--font-display)] text-3xl lg:text-4xl font-extrabold tracking-widest gold-text">
              DIXIT 2027
            </span>
          </div>
          {game.phase !== 'LOBBY' && (
            <span className="px-4 py-1.5 rounded-full bg-[#F5C451]/18 border border-[#F5C451]/45 text-base font-bold uppercase tracking-widest text-[#FFE49B]">
              Round {game.roundNumber}
            </span>
          )}
        </div>

        <div className="flex items-center gap-5">
          <div className="hidden sm:flex items-center gap-2.5 px-5 py-2 rounded-full bg-white/8 border border-white/15 text-base font-semibold text-[#FFF7E8]/85">
            <Wifi className="w-5 h-5 text-[#3CE6C8]" />
            <span>Room</span>
            <strong className="font-[family-name:var(--font-display)] text-xl tracking-[0.22em] text-[#FFE49B]">
              {game.roomCode}
            </strong>
          </div>
          <div className="flex items-center gap-2 text-base font-semibold text-[#FFF7E8]/75">
            <Layers className="w-5 h-5 text-[#F5C451]" />
            <span>
              {game.drawPileCount > 0 ? `${game.drawPileCount} cards left` : `${totalCards} cards`}
            </span>
          </div>
          <button
            onClick={toggleMute}
            className="w-12 h-12 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 flex items-center justify-center cursor-pointer transition-colors"
            title={muted ? 'Unmute sounds' : 'Mute sounds'}
          >
            {muted ? (
              <VolumeX className="w-6 h-6 text-white/60" />
            ) : (
              <Volume2 className="w-6 h-6 text-[#FFE49B]" />
            )}
          </button>
        </div>
      </header>

      {/* MAIN CONTENT STAGE */}
      <main className="relative z-10 flex-1 flex flex-col justify-center px-8 lg:px-12 py-6 max-w-[1720px] w-full mx-auto">
        <AnimatePresence mode="wait">
          {/* ===================== LOBBY (LIVING ROOM TV OPTIMIZED) ===================== */}
          {game.phase === 'LOBBY' && (
            <motion.div
              key="lobby"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch"
            >
              {/* Left: HUGE Scannable QR Join Plaque */}
              <div className="lg:col-span-5 glass-panel rounded-3xl p-8 lg:p-10 flex flex-col items-center justify-center text-center">
                <span className="text-lg lg:text-xl font-extrabold uppercase tracking-[0.22em] text-[#FFE49B]">
                  Scan to Join Party
                </span>

                <div className="mt-6 p-5 rounded-3xl bg-[#FFFDF7] shadow-[0_0_60px_rgba(245,196,81,0.34)] border-4 border-[#F5C451]">
                  <QRCodeSVG
                    value={joinUrl || 'http://localhost:3001'}
                    size={360}
                    level="M"
                    bgColor="#FFFDF7"
                    fgColor="#120F28"
                    className="w-[280px] h-[280px] sm:w-[340px] sm:h-[340px] xl:w-[380px] xl:h-[380px]"
                  />
                </div>

                <div className="mt-6 flex flex-col items-center">
                  <span className="text-base uppercase tracking-[0.22em] text-white/65 font-semibold">
                    Room Code
                  </span>
                  <div className="mt-1 font-[family-name:var(--font-display)] text-7xl xl:text-8xl font-extrabold tracking-[0.24em] gold-text leading-none">
                    {game.roomCode}
                  </div>
                </div>

                <div className="mt-5 px-5 py-2.5 rounded-2xl bg-white/8 border border-white/15 text-lg xl:text-xl text-[#3CE6C8] font-mono font-bold break-all">
                  {joinUrl}
                </div>
                <p className="mt-3 text-base text-white/65">
                  Connect phones to home Wi-Fi &amp; point your camera at the QR code
                </p>
              </div>

              {/* Right: Guests & Big Start Button */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-6">
                <div className="glass-panel rounded-3xl p-8 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-3">
                      <Users className="w-8 h-8 text-[#F5C451]" />
                      <h2 className="font-[family-name:var(--font-display)] text-3xl lg:text-4xl font-bold text-[#FFF7E8]">
                        Party Guests ({game.players.length}/12)
                      </h2>
                    </div>
                    <span className="text-base lg:text-lg font-bold px-4 py-1.5 rounded-full bg-[#F5C451]/15 border border-[#F5C451]/35 text-[#FFE49B]">
                      {game.players.length < 3
                        ? `Need ${3 - game.players.length} more to start`
                        : game.players.length === 3
                        ? '3-Player Mode Ready!'
                        : game.players.length >= 7
                        ? 'Odyssey Party Mode (2 votes)'
                        : 'Ready to Celebrate!'}
                    </span>
                  </div>

                  {game.players.length === 0 ? (
                    <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center border-2 border-dashed border-white/15 rounded-3xl p-8">
                      <p className="text-2xl lg:text-3xl font-bold text-white/80">
                        Waiting for friends to scan the QR code...
                      </p>
                      <p className="text-lg lg:text-xl text-white/55 mt-3">
                        All {totalCards} cards loaded · First to 30 points wins
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <AnimatePresence>
                        {game.players.map((p) => {
                          const av = getAvatar(p.avatarId);
                          return (
                            <motion.div
                              key={p.id}
                              initial={{ scale: 0.7, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.7, opacity: 0 }}
                              className="group relative flex items-center gap-3.5 p-4 rounded-2xl bg-white/8 border border-white/15"
                            >
                              <div
                                className="w-14 h-14 rounded-full flex items-center justify-center text-3xl shrink-0 border-2"
                                style={{
                                  backgroundColor: `${p.color}25`,
                                  borderColor: p.color,
                                }}
                              >
                                {av.emoji}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-extrabold text-xl truncate text-[#FFF7E8]">
                                  {p.name}
                                </div>
                                <div className="text-sm text-emerald-300 font-semibold">
                                  {p.connected ? 'Ready' : 'Reconnecting...'}
                                </div>
                              </div>
                              <button
                                onClick={() => handleKick(p.id)}
                                className="opacity-0 group-hover:opacity-100 w-8 h-8 rounded-full bg-white/15 hover:bg-rose-500/80 flex items-center justify-center transition-all cursor-pointer"
                                title="Remove player"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}

                  <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-base lg:text-lg text-white/65">
                    <span>
                      🃏 All decks active (<strong className="text-[#FFE49B]">{totalCards}</strong>{' '}
                      cards)
                    </span>
                    <span>
                      🏆 First to <strong className="text-[#FFE49B]">30 points</strong> wins
                    </span>
                  </div>
                </div>

                {error && (
                  <div className="px-5 py-4 rounded-2xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-lg font-semibold">
                    {error}
                  </div>
                )}

                <button
                  onClick={handleStartGame}
                  disabled={game.players.length < 3}
                  className="w-full py-6 px-10 rounded-3xl font-[family-name:var(--font-display)] text-2xl lg:text-3xl font-extrabold tracking-wider gold-button disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center gap-4 cursor-pointer transition-transform active:scale-[0.99]"
                >
                  <Play className="w-7 h-7 fill-current" />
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
              className="flex flex-col items-center text-center gap-8"
            >
              <div className="flex items-center gap-3 px-6 py-2.5 rounded-full bg-[#F5C451]/18 border border-[#F5C451]/45 text-[#FFE49B] text-lg font-bold uppercase tracking-[0.2em]">
                <Crown className="w-5 h-5" />
                Round {game.roundNumber} Storyteller
              </div>

              <div className="flex flex-col items-center gap-4">
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
                  className="w-28 h-28 rounded-full flex items-center justify-center text-6xl border-3 shadow-[0_0_50px_rgba(245,196,81,0.4)]"
                  style={{
                    backgroundColor: `${storyteller.color}25`,
                    borderColor: storyteller.color,
                  }}
                >
                  {storytellerAvatar.emoji}
                </motion.div>
                <h1 className="font-[family-name:var(--font-display)] text-5xl sm:text-6xl xl:text-7xl font-extrabold gold-text">
                  {storyteller.name}&apos;s Turn
                </h1>
                <p className="text-2xl lg:text-3xl text-[#FFF7E8]/85 max-w-3xl">
                  <strong>{storyteller.name}</strong> is picking a secret card and crafting a clue
                  on their phone...
                </p>
              </div>

              <motion.div
                animate={{ rotate: [-2, 2, -2] }}
                transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
                className="w-48"
              >
                <CardBack label="Choosing Clue..." />
              </motion.div>

              <div className="w-full max-w-4xl mt-2">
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
              className="flex flex-col items-center text-center gap-9"
            >
              {/* Prominent Clue Banner */}
              <div className="glass-panel rounded-3xl px-10 sm:px-16 py-9 max-w-5xl w-full border-[#F5C451]/50 shadow-[0_0_60px_rgba(245,196,81,0.18)]">
                <div className="text-base lg:text-lg font-bold uppercase tracking-[0.24em] text-[#FFE49B]/85 mb-3">
                  {storyteller.name}&apos;s Clue
                </div>
                <div className="font-[family-name:var(--font-serif)] italic text-4xl sm:text-6xl xl:text-7xl font-bold text-[#FFF7E8] flex items-center justify-center gap-4">
                  {game.spokenAloud && <Mic className="w-10 h-10 text-[#FF5D9E] shrink-0" />}
                  <span>
                    {game.spokenAloud ? 'Listen to the Storyteller!' : `“${game.clue}”`}
                  </span>
                </div>
              </div>

              <p className="text-2xl lg:text-3xl text-[#FFF7E8]/85">
                Everyone else: choose{' '}
                <strong className="text-[#FFE49B]">
                  {game.decoysRequiredPerPlayer}{' '}
                  {game.decoysRequiredPerPlayer === 1 ? 'card' : 'cards'}
                </strong>{' '}
                from your phone that best matches the clue!
              </p>

              {/* Player submission checkmarks */}
              <div className="flex flex-wrap items-center justify-center gap-6 max-w-6xl">
                {game.players.map((p) => {
                  const isST = p.id === game.storytellerId;
                  const isReady = isST || game.readyPlayerIds.includes(p.id);
                  const av = getAvatar(p.avatarId);
                  return (
                    <motion.div
                      key={p.id}
                      animate={{ scale: isReady ? 1 : 0.95, opacity: isReady ? 1 : 0.65 }}
                      className={`flex flex-col items-center gap-3 p-5 rounded-3xl border-2 w-44 ${
                        isReady
                          ? 'bg-[#F5C451]/18 border-[#F5C451]/70'
                          : 'bg-white/6 border-white/15'
                      }`}
                    >
                      <div className="relative">
                        <div
                          className="w-16 h-16 rounded-full flex items-center justify-center text-3xl border-2"
                          style={{
                            backgroundColor: `${p.color}25`,
                            borderColor: p.color,
                          }}
                        >
                          {av.emoji}
                        </div>
                        {isReady && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-emerald-400 text-[#0B0D1D] flex items-center justify-center shadow"
                          >
                            <Check className="w-4 h-4 stroke-[3]" />
                          </motion.div>
                        )}
                      </div>
                      <span className="text-lg font-extrabold truncate w-full">{p.name}</span>
                      <span className="text-sm font-bold text-[#FFE49B]">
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
              className="flex flex-col gap-6"
            >
              {/* Clue & Outcome Header */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-5 glass-panel rounded-3xl px-8 py-5">
                <div className="text-center md:text-left">
                  <div className="text-sm font-bold uppercase tracking-[0.22em] text-[#FFE49B]/80">
                    {storyteller?.name}&apos;s Clue
                  </div>
                  <div className="font-[family-name:var(--font-serif)] italic text-3xl sm:text-4xl lg:text-5xl font-bold text-[#FFF7E8]">
                    {game.spokenAloud ? 'Spoken Aloud Clue' : `“${game.clue}”`}
                  </div>
                </div>

                {game.phase === 'VOTING' ? (
                  <div className="flex items-center gap-4">
                    <span className="text-xl font-bold text-[#FFF7E8]/85">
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
                              className={`w-12 h-12 rounded-full flex items-center justify-center text-xl border-2 transition-all ${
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
                  <div className="flex flex-wrap items-center justify-end gap-5">
                    <div className="text-right">
                      <div className="text-xl lg:text-2xl font-extrabold text-[#3CE6C8]">
                        {game.lastRoundSummary?.outcome === 'SOME_GUESSED' &&
                          '✨ Perfect Balance!'}
                        {game.lastRoundSummary?.outcome === 'ALL_GUESSED' &&
                          '😅 Too Obvious — Everyone Guessed!'}
                        {game.lastRoundSummary?.outcome === 'NONE_GUESSED' &&
                          '🌫️ Too Mysterious — Nobody Guessed!'}
                      </div>
                      <div className="text-base text-white/75">
                        {game.lastRoundSummary?.outcome === 'SOME_GUESSED'
                          ? 'Storyteller & correct guessers earn +3 pts'
                          : 'Storyteller gets 0 · Everyone else gets +2 pts'}
                      </div>
                    </div>
                    <button
                      onClick={handleNextRound}
                      className="px-8 py-4 rounded-2xl font-extrabold text-xl gold-button cursor-pointer whitespace-nowrap"
                    >
                      Next Round →
                    </button>
                  </div>
                )}
              </div>

              {/* Card Gallery Grid */}
              <div className={`grid ${cardGridCols} gap-5 lg:gap-6 items-start`}>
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
                      className="flex flex-col items-center gap-3"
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
                        <div className="absolute top-3 left-3 w-12 h-12 rounded-full bg-[#0B0D1D]/90 border-2 border-[#F5C451] flex items-center justify-center font-[family-name:var(--font-display)] text-2xl font-extrabold text-[#FFE49B] shadow-lg">
                          {tc.slotIndex + 1}
                        </div>

                        {/* Storyteller Ribbon on Reveal */}
                        {isReveal && tc.isStorytellerCard && (
                          <motion.div
                            initial={{ y: -20, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-[#F5C451] text-[#141026] text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-lg"
                          >
                            <Crown className="w-4 h-4" />
                            True Card
                          </motion.div>
                        )}

                        {/* Vote Tokens Overlay on Reveal */}
                        {isReveal && voters.length > 0 && (
                          <div className="absolute bottom-3 inset-x-3 flex flex-wrap justify-center gap-1.5">
                            {voters.map((voter) => {
                              if (!voter) return null;
                              const vAv = getAvatar(voter.avatarId);
                              return (
                                <motion.div
                                  key={voter.id}
                                  initial={{ scale: 0, y: 16 }}
                                  animate={{ scale: 1, y: 0 }}
                                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                                  className="px-2.5 py-1 rounded-full bg-[#0B0D1D]/92 border-2 text-sm font-bold flex items-center gap-1.5 shadow-lg"
                                  style={{ borderColor: voter.color }}
                                >
                                  <span>{vAv.emoji}</span>
                                  <span className="max-w-[90px] truncate">{voter.name}</span>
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
                          className="flex items-center gap-2 text-base font-bold px-4 py-1.5 rounded-full bg-white/10 border border-white/15"
                        >
                          <span>{ownerAv.emoji}</span>
                          <span className="truncate max-w-[140px]">{owner.name}</span>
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
              className="flex flex-col items-center text-center gap-8 max-w-4xl mx-auto w-full"
            >
              <div className="w-24 h-24 rounded-full bg-[#F5C451]/20 border-2 border-[#F5C451] flex items-center justify-center shadow-[0_0_60px_rgba(245,196,81,0.55)]">
                <Trophy className="w-12 h-12 text-[#FFE49B]" />
              </div>

              <div>
                <div className="text-lg font-bold uppercase tracking-[0.28em] text-[#FFE49B]/85">
                  Dixit 2027 Champion
                </div>
                <h1 className="mt-2 font-[family-name:var(--font-display)] text-6xl sm:text-7xl xl:text-8xl font-extrabold gold-text">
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

              <div className="flex flex-wrap items-center justify-center gap-5 mt-2">
                <button
                  onClick={handleStartGame}
                  className="px-10 py-5 rounded-2xl font-extrabold text-xl gold-button flex items-center gap-3 cursor-pointer"
                >
                  <Play className="w-6 h-6 fill-current" />
                  Play Again
                </button>
                <button
                  onClick={handleReturnToLobby}
                  className="px-9 py-5 rounded-2xl font-bold text-xl bg-white/10 hover:bg-white/18 border border-white/15 flex items-center gap-3 cursor-pointer"
                >
                  <RotateCcw className="w-5 h-5" />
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
