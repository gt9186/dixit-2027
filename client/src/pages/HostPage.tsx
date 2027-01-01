import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { QRCodeSVG } from 'qrcode.react';
import confetti from 'canvas-confetti';
import { PublicGameState, ServerNetworkInfo } from '@dixit-2027/shared';
import {
  Check,
  Crown,
  Home,
  Layers,
  Mic,
  Music,
  Play,
  QrCode,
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
import { DixitLogo } from '../components/DixitLogo';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { CardBack } from '../components/CardBack';
import { ScoreTrack } from '../components/ScoreTrack';

const HOST_ROOM_KEY = 'dixit2027_host_room';

export const HostPage: React.FC = () => {
  const [game, setGame] = useState<PublicGameState | null>(null);
  const [netInfo, setNetInfo] = useState<ServerNetworkInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [confirmLobby, setConfirmLobby] = useState(false);
  const [showManagePlayers, setShowManagePlayers] = useState(false);
  const [manageError, setManageError] = useState<string | null>(null);
  const [revealStage, setRevealStage] = useState<'CARDS' | 'MAP'>('CARDS');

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

    const handleState = (state: PublicGameState) => setGame(state);

    socket.on('game:state', handleState);
    socket.on('connect', initRoom);
    if (socket.connected) initRoom();

    return () => {
      socket.off('game:state', handleState);
      socket.off('connect', initRoom);
      sound.stopMusic();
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
        setRevealStage('CARDS');
        sound.playScore();
      } else if (game.phase === 'GAME_OVER') {
        sound.playVictory();
        const fire = () =>
          confetti({
            particleCount: 130,
            spread: 100,
            origin: { y: 0.58 },
            colors: ['#FFB83F', '#FF6B8B', '#20B89E', '#5B7CFA', '#A78BFA'],
          });
        fire();
        setTimeout(fire, 550);
        setTimeout(fire, 1100);
      }
    }
    prevPhase.current = game.phase;
  }, [game]);

  // Keyboard shortcut: Space or Enter advances from Revealed Cards -> Journey Map
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        game?.phase === 'REVEAL_SCORING' &&
        revealStage === 'CARDS' &&
        (e.key === 'Enter' || e.key === ' ')
      ) {
        e.preventDefault();
        setRevealStage('MAP');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game?.phase, revealStage]);

  // When someone reaches 30, automatically crown the winner right after their character hops onto 30 on the Map!
  useEffect(() => {
    if (game?.phase === 'REVEAL_SCORING' && revealStage === 'MAP' && game.gameEndingSoon) {
      const timer = window.setTimeout(() => {
        getSocket().emit('host:nextRound', game.roomCode);
      }, 4200);
      return () => window.clearTimeout(timer);
    }
  }, [game?.phase, game?.gameEndingSoon, game?.roomCode, revealStage]);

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

  const toggleMusic = () => {
    const playing = sound.toggleMusic();
    setMusicOn(playing);
  };

  const handleKick = (playerId: string) => {
    if (!game) return;
    setManageError(null);
    getSocket().emit(
      'host:kickPlayer',
      { roomCode: game.roomCode, playerId },
      (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) setManageError(res.error);
      }
    );
  };

  const handleAutoPlay = (playerId: string) => {
    if (!game) return;
    setManageError(null);
    getSocket().emit(
      'host:autoPlayPlayer',
      { roomCode: game.roomCode, playerId },
      (res: { ok: boolean; error?: string }) => {
        if (!res?.ok && res?.error) setManageError(res.error);
      }
    );
  };

  const handleStartGame = () => {
    if (!game) return;
    setError(null);
    // Start gentle background music on first host interaction!
    if (!sound.musicPlaying) {
      sound.startMusic();
      setMusicOn(true);
    }
    getSocket().emit('host:startGame', game.roomCode, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok && res?.error) setError(res.error);
    });
  };

  const handleReturnToLobby = () => {
    if (!game) return;
    setConfirmLobby(false);
    getSocket().emit('host:returnToLobby', game.roomCode);
  };

  if (!game) {
    return (
      <div className="min-h-screen festive-bg flex flex-col items-center justify-center text-[#E87A24] gap-5">
        <Sparkles className="w-14 h-14 animate-spin" />
        <p className="font-[family-name:var(--font-display)] text-3xl font-bold tracking-wide">
          Setting up the party table...
        </p>
      </div>
    );
  }

  const storyteller = game.players.find((p) => p.id === game.storytellerId) ?? null;
  const nextStoryteller = game.players.find((p) => p.id === game.nextStorytellerId) ?? null;

  const cardGridCols =
    game.tableCards.length <= 4
      ? 'grid-cols-2 md:grid-cols-4'
      : game.tableCards.length <= 6
      ? 'grid-cols-3 md:grid-cols-6'
      : 'grid-cols-3 md:grid-cols-4 lg:grid-cols-6';

  return (
    <div className="min-h-screen festive-bg relative flex flex-col overflow-x-hidden">
      <SparkleBackdrop />

      {/* Top TV Header Bar with Custom Dixit 2027 Logo */}
      <header className="relative z-20 flex items-center justify-between px-8 lg:px-12 py-4 border-b-2 border-[#F5A623]/20 bg-white/85 backdrop-blur-md shadow-xs">
        <div className="flex items-center gap-5">
          <DixitLogo size="md" showTagline={game.phase === 'LOBBY'} />
          {game.phase !== 'LOBBY' && (
            <span className="px-4 py-1.5 rounded-full bg-[#FFF1D6] border-2 border-[#F5A623]/45 text-lg font-extrabold text-[#C86B11]">
              Round {game.roundNumber}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#FFF9EE] border-2 border-[#E7D8C0] text-base font-bold text-[#4A3D66]">
            <Wifi className="w-5 h-5 text-[#20B89E]" />
            <span>Room</span>
            <strong className="font-[family-name:var(--font-display)] text-xl tracking-[0.2em] text-[#E87A24]">
              {game.roomCode}
            </strong>
          </div>

          <div className="hidden lg:flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#F5F0FF] border border-[#DFD2F5] text-sm font-bold text-[#5D4E7A]">
            <Layers className="w-4 h-4 text-[#7C5CFA]" />
            <span>
              {game.drawPileCount > 0 ? `${game.drawPileCount} left` : `${totalCards} cards`}
            </span>
          </div>

          {game.phase !== 'LOBBY' && (
            <button
              onClick={() => {
                setManageError(null);
                setShowManagePlayers(true);
              }}
              className="relative px-3.5 py-2 rounded-full bg-white hover:bg-[#FFF4E0] border-2 border-[#E7D8C0] text-sm font-bold text-[#4A3D66] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Manage Players / AFK Recovery"
            >
              <Users className="w-4 h-4 text-[#20B89E]" />
              <span className="hidden sm:inline">Players</span>
              {game.players.some((p) => !p.connected) && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
              )}
            </button>
          )}

          {game.phase !== 'LOBBY' && (
            <button
              onClick={() => setShowQrModal(true)}
              className="px-3.5 py-2 rounded-full bg-white hover:bg-[#FFF4E0] border-2 border-[#E7D8C0] text-sm font-bold text-[#4A3D66] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Show Join QR Code"
            >
              <QrCode className="w-4 h-4 text-[#E87A24]" />
              <span className="hidden sm:inline">QR</span>
            </button>
          )}

          {game.phase !== 'LOBBY' && (
            <button
              onClick={() => setConfirmLobby(true)}
              className="px-3.5 py-2 rounded-full bg-white hover:bg-rose-50 border-2 border-[#E7D8C0] text-sm font-bold text-[#4A3D66] flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Return to Lobby"
            >
              <Home className="w-4 h-4 text-[#FF6B8B]" />
              <span className="hidden sm:inline">Lobby</span>
            </button>
          )}

          {/* Light-Mood Background Music Toggle */}
          <button
            onClick={toggleMusic}
            className={`px-3.5 py-2 rounded-full border-2 text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              musicOn
                ? 'bg-[#FFF2D6] border-[#F5A623] text-[#C86B11]'
                : 'bg-white border-[#E7D8C0] text-[#7A6B99]'
            }`}
            title={musicOn ? 'Pause background music' : 'Play light background music'}
          >
            <Music className="w-4 h-4" />
            <span className="hidden sm:inline">{musicOn ? 'Music On' : 'Music'}</span>
          </button>

          <button
            onClick={toggleMute}
            className="w-11 h-11 rounded-full bg-white hover:bg-[#FFF4E0] border-2 border-[#E7D8C0] flex items-center justify-center cursor-pointer transition-colors"
            title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-[#9C8EB3]" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#E87A24]" />
            )}
          </button>
        </div>
      </header>

      {/* MAIN CONTENT STAGE */}
      <main className="relative z-10 flex-1 flex flex-col justify-center px-8 lg:px-12 py-6 max-w-[1760px] w-full mx-auto">
        <AnimatePresence mode="wait">
          {/* ===================== LOBBY ===================== */}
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
                <span className="text-xl font-extrabold uppercase tracking-[0.18em] text-[#E87A24]">
                  Scan to Join &amp; Snap a Selfie!
                </span>

                <div className="mt-5 p-5 rounded-3xl bg-white shadow-[0_14px_40px_rgba(245,143,41,0.22)] border-4 border-[#F5A623]">
                  <QRCodeSVG
                    value={joinUrl || 'http://localhost:3001'}
                    size={360}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#2B2142"
                    className="w-[280px] h-[280px] sm:w-[340px] sm:h-[340px] xl:w-[380px] xl:h-[380px]"
                  />
                </div>

                <div className="mt-5 flex flex-col items-center">
                  <span className="text-sm uppercase tracking-[0.22em] text-[#6B5B8A] font-bold">
                    Room Code
                  </span>
                  <div className="mt-1 font-[family-name:var(--font-display)] text-7xl xl:text-8xl font-bold tracking-[0.22em] gold-text leading-none">
                    {game.roomCode}
                  </div>
                </div>

                <div className="mt-4 px-5 py-2.5 rounded-2xl bg-[#EFFBF8] border-2 border-[#20B89E]/35 text-lg xl:text-xl text-[#138C77] font-mono font-bold break-all">
                  {joinUrl}
                </div>
              </div>

              {/* Right: Guests with LARGE Selfie Icons & Big Start Button */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-6">
                <div className="glass-panel rounded-3xl p-8 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-3">
                      <Users className="w-8 h-8 text-[#E87A24]" />
                      <h2 className="font-[family-name:var(--font-display)] text-3xl lg:text-4xl font-bold text-[#2B2142]">
                        Players ({game.players.length}/12)
                      </h2>
                    </div>
                    <span className="text-lg font-extrabold px-4 py-1.5 rounded-full bg-[#FFF2D6] border-2 border-[#F5A623]/40 text-[#C86B11]">
                      {game.players.length < 3
                        ? `Need ${3 - game.players.length} more to start`
                        : game.players.length === 3
                        ? '3-Player Mode Ready!'
                        : game.players.length >= 7
                        ? 'Big Party Mode (2 votes)!'
                        : 'Ready to Play! 🎉'}
                    </span>
                  </div>

                  {game.players.length === 0 ? (
                    <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center border-2 border-dashed border-[#DFD2F5] bg-[#FFFBF2]/70 rounded-3xl p-8">
                      <p className="text-2xl lg:text-3xl font-extrabold text-[#4A3D66]">
                        Waiting for family &amp; friends to join...
                      </p>
                      <p className="text-xl text-[#7A6B99] mt-3 font-medium">
                        {totalCards} illustrated cards ready · First to 30 steps wins!
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
                      <AnimatePresence>
                        {game.players.map((p) => (
                          <motion.div
                            key={p.id}
                            initial={{ scale: 0.7, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.7, opacity: 0 }}
                            className="group relative flex flex-col items-center text-center gap-2.5 p-5 rounded-3xl bg-white border-2 border-[#EFE4D4] shadow-sm"
                          >
                            <PlayerAvatar player={p} size="xl" className="border-4 shadow-md" />
                            <div className="font-extrabold text-2xl truncate w-full text-[#2B2142]">
                              {p.name}
                            </div>
                            <div className="text-sm text-[#169C85] font-bold">
                              {p.connected ? 'Ready ✓' : 'Reconnecting...'}
                            </div>
                            <button
                              onClick={() => handleKick(p.id)}
                              className="opacity-0 group-hover:opacity-100 absolute top-3 right-3 w-8 h-8 rounded-full bg-rose-100 hover:bg-rose-500 text-rose-600 hover:text-white flex items-center justify-center transition-all cursor-pointer"
                              title="Remove player"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  <div className="mt-6 pt-5 border-t-2 border-[#F3E8D8] flex flex-wrap items-center justify-between gap-2 text-lg font-semibold text-[#6B5B8A]">
                    <span>
                      🃏 All <strong className="text-[#E87A24]">{totalCards}</strong> cards shuffled
                    </span>
                    <span>
                      🏆 First to <strong className="text-[#E87A24]">30 points</strong> wins
                    </span>
                  </div>
                </div>

                {error && (
                  <div className="px-5 py-4 rounded-2xl bg-rose-100 border-2 border-rose-300 text-rose-700 text-lg font-bold">
                    {error}
                  </div>
                )}

                <button
                  onClick={handleStartGame}
                  disabled={game.players.length < 3}
                  className="w-full py-6 px-10 rounded-3xl font-[family-name:var(--font-display)] text-3xl lg:text-4xl font-bold tracking-wide gold-button disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-4 cursor-pointer transition-transform active:scale-[0.99]"
                >
                  <Play className="w-8 h-8 fill-current" />
                  START GAME!
                </button>
              </div>
            </motion.div>
          )}

          {/* ===================== STORYTELLER CLUE (Round 1) ===================== */}
          {game.phase === 'STORYTELLER_CLUE' && storyteller && (
            <motion.div
              key="storyteller"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              className="flex flex-col items-center text-center gap-6"
            >
              <div className="flex flex-col sm:flex-row items-center gap-6 glass-panel rounded-3xl px-10 py-6">
                <motion.div
                  animate={{ y: [0, -8, 0] }}
                  transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
                  className="relative"
                >
                  <Crown className="w-9 h-9 text-[#F58F29] fill-[#FFD54F] mx-auto -mb-2 relative z-10" />
                  <PlayerAvatar player={storyteller} size="2xl" className="border-4 shadow-xl" />
                </motion.div>

                <div className="text-center sm:text-left">
                  <div className="text-base font-extrabold uppercase tracking-[0.2em] text-[#E87A24]">
                    Round {game.roundNumber} Storyteller
                  </div>
                  <h1 className="font-[family-name:var(--font-display)] text-5xl sm:text-6xl font-bold gold-text">
                    {storyteller.name}&apos;s Turn!
                  </h1>
                  <p className="mt-1 text-2xl text-[#5D4E7A] font-semibold">
                    <strong>{storyteller.name}</strong> is picking a secret card on their phone...
                  </p>
                </div>

                <motion.div
                  animate={{ rotate: [-3, 3, -3] }}
                  transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
                  className="w-28 hidden md:block"
                >
                  <CardBack />
                </motion.div>
              </div>

              <div className="w-full">
                <ScoreTrack
                  players={game.players}
                  targetScore={game.settings.targetScore}
                  storytellerId={game.storytellerId}
                  roundKey={game.roundNumber}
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
              {/* Clean "Listen to [Name]!" Banner */}
              <div className="glass-panel rounded-3xl px-10 sm:px-16 py-8 max-w-5xl w-full border-[#F5A623]/55 flex flex-col sm:flex-row items-center justify-center gap-6">
                <div className="relative">
                  <Crown className="w-9 h-9 text-[#F58F29] fill-[#FFD54F] mx-auto -mb-2 relative z-10" />
                  <PlayerAvatar player={storyteller} size="2xl" className="border-4 shadow-xl" />
                </div>
                <div className="text-center sm:text-left">
                  <div className="font-[family-name:var(--font-display)] text-5xl sm:text-6xl xl:text-7xl font-bold text-[#2B2142] flex items-center justify-center sm:justify-start gap-4">
                    <Mic className="w-12 h-12 text-[#FF6B8B] shrink-0" />
                    <span>Listen to {storyteller.name}!</span>
                  </div>
                  <p className="mt-2 text-2xl lg:text-3xl font-bold text-[#5D4E7A]">
                    Pick{' '}
                    <span className="text-[#E87A24]">
                      {game.decoysRequiredPerPlayer}{' '}
                      {game.decoysRequiredPerPlayer === 1 ? 'card' : 'cards'}
                    </span>{' '}
                    on your phone that matches!
                  </p>
                </div>
              </div>

              {/* Player submission cards with LARGE selfie icons */}
              <div className="flex flex-wrap items-center justify-center gap-6 max-w-6xl">
                {game.players.map((p) => {
                  const isST = p.id === game.storytellerId;
                  const isReady = isST || game.readyPlayerIds.includes(p.id);
                  return (
                    <motion.div
                      key={p.id}
                      animate={{ scale: isReady ? 1 : 0.95, opacity: isReady ? 1 : 0.72 }}
                      className={`flex flex-col items-center gap-3 p-5 rounded-3xl border-[3px] w-48 shadow-md ${
                        isReady
                          ? 'bg-white border-[#20B89E]'
                          : 'bg-white/70 border-[#E7D8C0]'
                      }`}
                    >
                      <div className="relative">
                        <PlayerAvatar player={p} size="xl" className="border-4" />
                        {isReady && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-[#20B89E] text-white flex items-center justify-center shadow-md border-2 border-white"
                          >
                            <Check className="w-5 h-5 stroke-[3]" />
                          </motion.div>
                        )}
                      </div>
                      <span className="text-2xl font-extrabold truncate w-full text-[#2B2142]">
                        {p.name}
                      </span>
                      <span
                        className={`text-base font-extrabold ${
                          isReady ? 'text-[#169C85]' : 'text-[#8A7BA6]'
                        }`}
                      >
                        {isST ? 'Storyteller' : isReady ? 'Ready ✓' : 'Picking...'}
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
              {/* Header Banner */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 glass-panel rounded-3xl px-8 py-5">
                <div className="flex items-center gap-4">
                  {storyteller && <PlayerAvatar player={storyteller} size="md" />}
                  <div>
                    <div className="text-sm font-extrabold uppercase tracking-[0.2em] text-[#E87A24]">
                      Round {game.roundNumber} · Storyteller: {storyteller?.name}
                    </div>
                    <div className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold text-[#2B2142]">
                      {game.phase === 'VOTING'
                        ? `Which card is ${storyteller?.name}’s?`
                        : game.lastRoundSummary?.outcome === 'SOME_GUESSED'
                        ? '🎉 Perfect Balance! (+3 steps)'
                        : game.lastRoundSummary?.outcome === 'ALL_GUESSED'
                        ? '😄 Everyone Guessed It! (+2 for others)'
                        : '🤔 Nobody Guessed It! (+2 for others)'}
                    </div>
                  </div>
                </div>

                {game.phase === 'VOTING' ? (
                  <div className="flex items-center gap-4">
                    <span className="text-2xl font-extrabold text-[#4A3D66]">
                      Votes:{' '}
                      <strong className="text-[#E87A24]">
                        {game.readyPlayerIds.length} / {game.players.length - 1}
                      </strong>
                    </span>
                    <div className="flex -space-x-2">
                      {game.players
                        .filter((p) => p.id !== game.storytellerId)
                        .map((p) => {
                          const voted = game.readyPlayerIds.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              title={`${p.name}${voted ? ' (Voted)' : ' (Thinking)'}`}
                              className={`transition-all rounded-full ${
                                voted
                                  ? 'scale-105 opacity-100 ring-4 ring-[#20B89E]'
                                  : 'opacity-40 grayscale'
                              }`}
                            >
                              <PlayerAvatar player={p} size="md" />
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : revealStage === 'CARDS' ? (
                  <button
                    onClick={() => setRevealStage('MAP')}
                    className="px-8 py-4 rounded-2xl font-extrabold text-xl lg:text-2xl gold-button cursor-pointer whitespace-nowrap flex items-center gap-2.5 shadow-lg transition-transform active:scale-98"
                  >
                    Show Journey Map →
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center justify-end gap-4">
                    <button
                      onClick={() => setRevealStage('CARDS')}
                      className="px-5 py-3 rounded-2xl font-bold text-base bg-white hover:bg-[#FFF4E0] border-2 border-[#E7D8C0] text-[#4A3D66] cursor-pointer"
                    >
                      ← View Cards
                    </button>
                    <div className="px-6 py-3 rounded-2xl bg-[#FFF2D6] border-2 border-[#F5A623] text-right">
                      {game.gameEndingSoon ? (
                        <div className="text-xl lg:text-2xl font-extrabold text-[#C86B11]">
                          🏆 Destination Reached! Crowning Champion...
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          {nextStoryteller && <PlayerAvatar player={nextStoryteller} size="sm" />}
                          <div className="text-left">
                            <div className="text-xs font-extrabold uppercase tracking-wider text-[#E87A24]">
                              Next Storyteller
                            </div>
                            <div className="text-lg lg:text-xl font-extrabold text-[#2B2142]">
                              {nextStoryteller?.name}: pick a card to start Round{' '}
                              {game.roundNumber + 1}!
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* STAGE 1 (VOTING or REVEAL CARDS): FULL-SCREEN LARGE CARD GALLERY */}
              {(game.phase === 'VOTING' || revealStage === 'CARDS') && (
                <div className={`grid ${cardGridCols} gap-6 lg:gap-8 items-start`}>
                  {game.tableCards.map((tc, i) => {
                    const isReveal = game.phase === 'REVEAL_SCORING';
                    const owner = isReveal
                      ? game.players.find((p) => p.id === tc.ownerId)
                      : null;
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
                        transition={{ duration: 0.45, delay: i * 0.08 }}
                        className="flex flex-col items-center gap-3.5"
                      >
                        <div
                          className={`relative w-full aspect-[2/3] rounded-3xl overflow-hidden transition-all duration-500 ${
                            isReveal && tc.isStorytellerCard
                              ? 'ring-[8px] ring-[#F5A623] shadow-[0_0_60px_rgba(245,166,35,0.88)] scale-[1.05] z-10'
                              : isReveal
                              ? 'card-frame opacity-90'
                              : 'card-frame'
                          }`}
                        >
                          <img
                            src={tc.card.imageUrl}
                            alt={`Card ${tc.slotIndex + 1}`}
                            className="w-full h-full object-cover"
                          />

                          {/* Big Numbered Medallion */}
                          <div className="absolute top-3 left-3 w-14 h-14 rounded-full bg-[#2B2142]/92 border-[3px] border-[#FFD54F] flex items-center justify-center font-[family-name:var(--font-display)] text-3xl font-bold text-[#FFE082] shadow-lg">
                            {tc.slotIndex + 1}
                          </div>

                          {/* CONSPICUOUS TRUE CARD Banner */}
                          {isReveal && tc.isStorytellerCard && (
                            <motion.div
                              initial={{ y: -24, opacity: 0 }}
                              animate={{ y: 0, opacity: 1 }}
                              className="absolute top-3 right-3 px-4 py-2 rounded-full bg-gradient-to-r from-[#FFB83F] to-[#F57C00] text-white text-lg font-extrabold uppercase tracking-wider flex items-center gap-1.5 shadow-xl border-2 border-white"
                            >
                              <Crown className="w-5 h-5 fill-current" />
                              TRUE CARD
                            </motion.div>
                          )}

                          {/* LARGE CONSPICUOUS GUESSER SELFIE TOKENS */}
                          {isReveal && voters.length > 0 && (
                            <div className="absolute bottom-3 inset-x-2 flex flex-wrap justify-center gap-2">
                              {voters.map((voter) => {
                                if (!voter) return null;
                                return (
                                  <motion.div
                                    key={voter.id}
                                    initial={{ scale: 0, y: 16 }}
                                    animate={{ scale: 1, y: 0 }}
                                    transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                                    className="pl-1.5 pr-4 py-1 rounded-full bg-white/96 border-[3px] text-lg font-extrabold text-[#2B2142] flex items-center gap-2 shadow-xl"
                                    style={{ borderColor: voter.color }}
                                  >
                                    <PlayerAvatar player={voter} size="md" />
                                    <span className="max-w-[120px] truncate">{voter.name}</span>
                                  </motion.div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* LARGE CONSPICUOUS OWNER BADGE BELOW CARD */}
                        {isReveal && owner && (
                          <motion.div
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={`flex items-center gap-3 pl-2 pr-5 py-2 rounded-full border-[3px] shadow-md ${
                              tc.isStorytellerCard
                                ? 'bg-[#FFF3D1] border-[#F5A623]'
                                : 'bg-white border-[#E7D8C0]'
                            }`}
                          >
                            <PlayerAvatar player={owner} size="md" />
                            <div className="text-left leading-tight">
                              <div className="text-xs font-extrabold uppercase tracking-wider text-[#8A7BA6]">
                                {tc.isStorytellerCard ? 'Storyteller' : 'Card by'}
                              </div>
                              <div className="text-2xl font-extrabold text-[#2B2142] max-w-[160px] truncate">
                                {owner.name}
                              </div>
                            </div>
                            {!tc.isStorytellerCard && voters.length > 0 && (
                              <span className="ml-1 px-3 py-0.5 rounded-full bg-emerald-500 text-white text-xl font-extrabold">
                                +{Math.min(3, voters.length)}
                              </span>
                            )}
                          </motion.div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}

              {/* STAGE 2 (REVEAL MAP): FULL-SCREEN GIANT JOURNEY MAP WITH HOPPING AVATARS */}
              {game.phase === 'REVEAL_SCORING' && revealStage === 'MAP' && (
                <motion.div
                  key="reveal-map"
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                >
                  <ScoreTrack
                    players={game.players}
                    targetScore={game.settings.targetScore}
                    deltas={game.lastRoundSummary?.deltas}
                    storytellerId={game.storytellerId}
                    roundKey={game.roundNumber}
                  />
                </motion.div>
              )}
            </motion.div>
          )}

          {/* ===================== GAME OVER PODIUM ===================== */}
          {game.phase === 'GAME_OVER' && (
            <motion.div
              key="gameover"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center text-center gap-6 w-full"
            >
              <div className="flex items-center justify-center gap-6">
                {game.players
                  .filter((p) => game.winnerIds.includes(p.id))
                  .map((winner) => (
                    <div key={winner.id} className="flex flex-col items-center">
                      <Trophy className="w-12 h-12 text-[#F58F29] mb-1" />
                      <PlayerAvatar player={winner} size="2xl" className="border-4 shadow-2xl" />
                    </div>
                  ))}
              </div>

              <div>
                <div className="text-xl font-extrabold uppercase tracking-[0.24em] text-[#E87A24]">
                  Dixit 2027 Champion! 🎉
                </div>
                <h1 className="mt-1 font-[family-name:var(--font-display)] text-6xl sm:text-7xl font-bold gold-text">
                  {game.players
                    .filter((p) => game.winnerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' & ')}
                </h1>
              </div>

              <ScoreTrack
                players={game.players}
                targetScore={game.settings.targetScore}
                roundKey={game.roundNumber + 999}
              />

              <div className="flex flex-wrap items-center justify-center gap-5 mt-1">
                <button
                  onClick={handleStartGame}
                  className="px-10 py-5 rounded-2xl font-extrabold text-2xl gold-button flex items-center gap-3 cursor-pointer"
                >
                  <Play className="w-7 h-7 fill-current" />
                  Play Again!
                </button>
                <button
                  onClick={handleReturnToLobby}
                  className="px-9 py-5 rounded-2xl font-bold text-2xl bg-white hover:bg-[#FFF4E0] border-2 border-[#E7D8C0] text-[#2B2142] flex items-center gap-3 cursor-pointer shadow-sm"
                >
                  <RotateCcw className="w-6 h-6" />
                  Back to Lobby
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Quick Reconnect QR Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2142]/55 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-md w-full text-center relative shadow-2xl border-4 border-[#F5A623]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#FFF4E0] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5 text-[#2B2142]" />
            </button>
            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2B2142] mb-4">
              Scan to Reconnect
            </h3>
            <div className="inline-block p-4 rounded-2xl bg-[#FFFDF7] border-2 border-[#F5A623]/40">
              <QRCodeSVG value={joinUrl} size={260} fgColor="#2B2142" />
            </div>
            <div className="mt-4 font-[family-name:var(--font-display)] text-4xl font-bold tracking-[0.22em] gold-text">
              {game.roomCode}
            </div>
            <div className="mt-2 text-sm font-mono font-bold text-[#138C77] break-all">
              {joinUrl}
            </div>
          </div>
        </div>
      )}

      {/* Manage Players / AFK Recovery Modal */}
      {showManagePlayers && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2142]/55 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setShowManagePlayers(false)}
        >
          <div
            className="bg-white rounded-3xl p-7 max-w-xl w-full relative shadow-2xl border-2 border-[#F5A623]/45 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowManagePlayers(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#FFF4E0] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5 text-[#2B2142]" />
            </button>

            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2B2142]">
              Manage Players (AFK Recovery)
            </h3>
            <p className="mt-1 text-sm text-[#6B5B8A]">
              If a guest&apos;s phone dies or they step away, tap <strong>Auto-Pick</strong> to keep
              the round moving or <strong>Remove</strong> them cleanly.
            </p>

            {manageError && (
              <div className="mt-3 px-4 py-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 text-sm font-bold">
                {manageError}
              </div>
            )}

            <div className="mt-5 space-y-3">
              {game.players.map((p) => {
                const isST = p.id === game.storytellerId;
                const isNextST = p.id === game.nextStorytellerId;
                const needsAction =
                  (game.phase === 'STORYTELLER_CLUE' && isST) ||
                  (game.phase === 'DECOY_SUBMISSION' &&
                    !isST &&
                    !game.readyPlayerIds.includes(p.id)) ||
                  (game.phase === 'VOTING' && !isST && !game.readyPlayerIds.includes(p.id)) ||
                  (game.phase === 'REVEAL_SCORING' && isNextST && !game.gameEndingSoon);

                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FFFBF2] border-2 border-[#EFE4D4]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar player={p} size="sm" />
                      <div className="min-w-0">
                        <div className="font-extrabold text-base text-[#2B2142] truncate">
                          {p.name}
                          {isST && (
                            <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-[#FFF2D6] text-[#C86B11]">
                              Storyteller
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold">
                          {p.connected ? (
                            <span className="text-[#169C85]">● Connected</span>
                          ) : (
                            <span className="text-rose-600">● Disconnected</span>
                          )}
                          {needsAction && (
                            <span className="ml-2 text-[#E87A24]">· Waiting to act</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {needsAction && (
                        <button
                          onClick={() => handleAutoPlay(p.id)}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-[#F5A623] hover:bg-[#e59514] text-white cursor-pointer shadow-xs"
                        >
                          Auto-Pick
                        </button>
                      )}
                      {game.players.length > 3 && (
                        <button
                          onClick={() => handleKick(p.id)}
                          className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-100 hover:bg-rose-500 text-rose-700 hover:text-white cursor-pointer transition-colors"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Return to Lobby Confirm Modal */}
      {confirmLobby && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2142]/55 backdrop-blur-sm flex items-center justify-center p-6"
          onClick={() => setConfirmLobby(false)}
        >
          <div
            className="bg-white rounded-3xl p-8 max-w-md w-full text-center shadow-2xl border-2 border-[#F5A623]/40"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2B2142]">
              Return everyone to Lobby?
            </h3>
            <p className="mt-2 text-base text-[#5D4E7A]">
              This resets the current game so new friends can scan in or you can start fresh.
            </p>
            <div className="mt-6 flex gap-3 justify-center">
              <button
                onClick={() => setConfirmLobby(false)}
                className="px-6 py-3 rounded-xl font-bold bg-[#F3ECF9] text-[#4A3D66] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleReturnToLobby}
                className="px-6 py-3 rounded-xl font-bold bg-[#FF6B8B] text-white cursor-pointer"
              >
                Yes, Back to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
