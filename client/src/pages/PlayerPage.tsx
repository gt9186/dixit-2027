import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card,
  PlayerPrivateState,
  PublicGameState,
} from '@dixit-2027/shared';
import {
  Camera,
  Check,
  Crown,
  Maximize2,
  Mic,
  RefreshCw,
  Send,
  Trophy,
  X,
} from 'lucide-react';
import { getSocket } from '../lib/socket';
import { sound } from '../lib/sound';
import { SparkleBackdrop } from '../components/SparkleBackdrop';
import { DixitLogo } from '../components/DixitLogo';
import { PlayerAvatar } from '../components/PlayerAvatar';

const SESSION_KEY = 'dixit2027_player_session';

interface SavedSession {
  roomCode: string;
  playerId: string;
  name: string;
  avatarImage?: string;
}

/**
 * Center-crops and compresses a mobile camera photo into a crisp 180x180 JPEG data URL (~10 KB).
 */
async function compressSelfie(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = dataUrl;
  });

  const size = 180;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export const PlayerPage: React.FC = () => {
  const { code: urlCode } = useParams<{ code?: string }>();
  const [roomCode, setRoomCode] = useState((urlCode || '').toUpperCase());
  const [name, setName] = useState('');
  const [selfieUrl, setSelfieUrl] = useState<string | undefined>(undefined);
  const [processingSelfie, setProcessingSelfie] = useState(false);

  const [playerId, setPlayerId] = useState<string | null>(null);
  const [game, setGame] = useState<PublicGameState | null>(null);
  const [priv, setPriv] = useState<PlayerPrivateState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // Interactive selections
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [clueText, setClueText] = useState('');
  const [spokenAloud, setSpokenAloud] = useState(false);
  const [selectedVoteSlots, setSelectedVoteSlots] = useState<number[]>([]);
  const [zoomContext, setZoomContext] = useState<{
    card: Card;
    canSelect: boolean;
    slotIndex?: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sessionRef = useRef<{ roomCode: string; playerId: string } | null>(null);

  useEffect(() => {
    if (playerId && roomCode) {
      sessionRef.current = { roomCode, playerId };
    }
  }, [playerId, roomCode]);

  useEffect(() => {
    const socket = getSocket();

    const onGameState = (state: PublicGameState) => setGame(state);
    const onPrivateState = (pState: PlayerPrivateState) => setPriv(pState);

    const syncNow = () => {
      const active = sessionRef.current;
      if (active) {
        socket.emit(
          'player:sync',
          { roomCode: active.roomCode, playerId: active.playerId },
          (res: {
            ok: boolean;
            publicState?: PublicGameState;
            privateState?: PlayerPrivateState;
          }) => {
            if (res?.ok) {
              if (res.publicState) setGame(res.publicState);
              if (res.privateState) setPriv(res.privateState);
            }
          }
        );
        return;
      }

      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        try {
          const saved = JSON.parse(raw) as SavedSession;
          const targetCode = (urlCode || saved.roomCode || '').toUpperCase();
          if (saved.playerId && saved.roomCode === targetCode) {
            setRoomCode(saved.roomCode);
            setName(saved.name);
            setSelfieUrl(saved.avatarImage);
            socket.emit(
              'player:join',
              {
                roomCode: saved.roomCode,
                name: saved.name,
                avatarImage: saved.avatarImage,
                playerId: saved.playerId,
              },
              (res: {
                ok: boolean;
                playerId?: string;
                publicState?: PublicGameState;
                privateState?: PlayerPrivateState;
              }) => {
                if (res?.ok && res.playerId) {
                  setPlayerId(res.playerId);
                  if (res.publicState) setGame(res.publicState);
                  if (res.privateState) setPriv(res.privateState);
                }
              }
            );
          }
        } catch {
          // ignore invalid saved session
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncNow();
    };

    socket.on('game:state', onGameState);
    socket.on('player:private', onPrivateState);
    socket.on('connect', syncNow);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (socket.connected) syncNow();

    return () => {
      socket.off('game:state', onGameState);
      socket.off('player:private', onPrivateState);
      socket.off('connect', syncNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [urlCode]);

  // Safety guard: pull hand immediately if missing during active play
  useEffect(() => {
    if (
      game &&
      playerId &&
      (game.phase === 'STORYTELLER_CLUE' ||
        game.phase === 'DECOY_SUBMISSION' ||
        game.phase === 'VOTING') &&
      (!priv ||
        (priv.hand.length === 0 &&
          (game.phase === 'STORYTELLER_CLUE' || game.phase === 'DECOY_SUBMISSION')))
    ) {
      getSocket().emit(
        'player:sync',
        { roomCode: game.roomCode, playerId },
        (res: {
          ok: boolean;
          publicState?: PublicGameState;
          privateState?: PlayerPrivateState;
        }) => {
          if (res?.ok) {
            if (res.publicState) setGame(res.publicState);
            if (res.privateState) setPriv(res.privateState);
          }
        }
      );
    }
  }, [game?.phase, game?.roundNumber, game?.roomCode, playerId, priv]);

  // Reset per-phase local UI selections cleanly
  useEffect(() => {
    setSelectedCardId(null);
    setClueText('');
    setSpokenAloud(false);
    setSelectedVoteSlots([]);
    setZoomContext(null);
    setError(null);
  }, [game?.phase, game?.roundNumber]);

  const handleSelfieChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingSelfie(true);
    setError(null);
    try {
      const compressed = await compressSelfie(file);
      setSelfieUrl(compressed);
    } catch {
      setError('Could not read that photo—please try again.');
    } finally {
      setProcessingSelfie(false);
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = roomCode.trim().toUpperCase();
    const cleanedName = name.trim();
    if (!cleanedCode || !cleanedName) {
      setError('Please enter your name and room code.');
      return;
    }

    setJoining(true);
    setError(null);
    getSocket().emit(
      'player:join',
      { roomCode: cleanedCode, name: cleanedName, avatarImage: selfieUrl },
      (res: {
        ok: boolean;
        playerId?: string;
        publicState?: PublicGameState;
        privateState?: PlayerPrivateState;
        error?: string;
      }) => {
        setJoining(false);
        if (res?.ok && res.playerId) {
          setPlayerId(res.playerId);
          setRoomCode(cleanedCode);
          if (res.publicState) setGame(res.publicState);
          if (res.privateState) setPriv(res.privateState);
          sound.playJoin();
          try {
            localStorage.setItem(
              SESSION_KEY,
              JSON.stringify({
                roomCode: cleanedCode,
                playerId: res.playerId,
                name: cleanedName,
                avatarImage: selfieUrl,
              })
            );
          } catch {
            // ignore storage quota errors
          }
        } else {
          setError(res?.error || 'Could not join room.');
        }
      }
    );
  };

  const handleSubmitClue = () => {
    if (!game || !playerId || !selectedCardId) return;
    setError(null);
    getSocket().emit(
      'player:submitClue',
      {
        roomCode: game.roomCode,
        playerId,
        cardId: selectedCardId,
        clue: clueText,
        spokenAloud,
      },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          sound.playCardSubmit();
          setSelectedCardId(null);
        } else {
          setError(res?.error || 'Could not submit clue.');
        }
      }
    );
  };

  const handleSubmitDecoy = () => {
    if (!game || !playerId || !selectedCardId) return;
    setError(null);
    getSocket().emit(
      'player:submitDecoy',
      {
        roomCode: game.roomCode,
        playerId,
        cardId: selectedCardId,
      },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          sound.playCardSubmit();
          setSelectedCardId(null);
        } else {
          setError(res?.error || 'Could not submit decoy card.');
        }
      }
    );
  };

  const toggleVoteSlot = (slotIndex: number) => {
    if (!game || !priv) return;
    if (priv.ownTableSlotIndices.includes(slotIndex)) return;
    const maxVotes = game.maxVotesPerPlayer;
    setSelectedVoteSlots((prev) => {
      if (prev.includes(slotIndex)) {
        return prev.filter((s) => s !== slotIndex);
      }
      if (maxVotes === 1) return [slotIndex];
      if (prev.length >= maxVotes) return [...prev.slice(1), slotIndex];
      return [...prev, slotIndex];
    });
  };

  const handleSubmitVote = () => {
    if (!game || !playerId || selectedVoteSlots.length === 0) return;
    setError(null);
    getSocket().emit(
      'player:submitVote',
      {
        roomCode: game.roomCode,
        playerId,
        slotIndices: selectedVoteSlots,
      },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          sound.playCardSubmit();
        } else {
          setError(res?.error || 'Could not submit vote.');
        }
      }
    );
  };

  // ===================== JOIN FORM WITH SELFIE CAPTURE =====================
  if (!playerId || !game) {
    return (
      <div className="min-h-screen festive-bg relative flex flex-col items-center justify-center px-5 py-8">
        <SparkleBackdrop />
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-6 sm:p-7"
        >
          <div className="flex justify-center mb-5">
            <DixitLogo size="md" />
          </div>

          <form onSubmit={handleJoin} className="space-y-5">
            {/* Step 1: Take a Selfie */}
            <div className="flex flex-col items-center text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleSelfieChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="relative group w-28 h-28 rounded-full border-4 border-[#F5A623] bg-[#FFF4E0] shadow-lg overflow-hidden flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95"
              >
                {selfieUrl ? (
                  <>
                    <img
                      src={selfieUrl}
                      alt="Your selfie"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 py-1 bg-[#2B2142]/70 text-white text-[10px] font-bold flex items-center justify-center gap-1">
                      <RefreshCw className="w-3 h-3" />
                      Retake
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1 text-[#C86B11]">
                    <Camera className="w-8 h-8" />
                    <span className="text-xs font-extrabold">
                      {processingSelfie ? 'Saving...' : 'Take Selfie'}
                    </span>
                  </div>
                )}
              </button>
              <p className="mt-2 text-xs font-semibold text-[#6B5B8A]">
                {selfieUrl
                  ? 'Looking great! Your face will hop along the board 🎉'
                  : 'Snap a quick selfie for your game character!'}
              </p>
            </div>

            {/* Step 2: Name */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-widest text-[#6B5B8A] mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gary, Mom, Alex..."
                autoFocus
                className="w-full px-4 py-3.5 rounded-2xl bg-[#FFFBF2] border-2 border-[#E7D8C0] text-lg font-bold text-[#2B2142] placeholder:text-[#B6A7C9] focus:outline-none focus:border-[#F5A623]"
              />
            </div>

            {/* Room Code (editable if not from QR, clean pill if prefilled) */}
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-widest text-[#6B5B8A] mb-1.5">
                Room Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="ABCD"
                className="w-full px-4 py-3 rounded-2xl bg-[#FFFBF2] border-2 border-[#E7D8C0] text-center font-[family-name:var(--font-display)] text-2xl font-bold tracking-[0.25em] uppercase text-[#E87A24] placeholder:text-[#D1C4DE] focus:outline-none focus:border-[#F5A623]"
              />
            </div>

            {error && (
              <div className="px-4 py-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 text-xs font-bold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={joining || !name.trim() || !roomCode.trim()}
              className="w-full py-4 rounded-2xl font-extrabold text-lg gold-button disabled:opacity-45 cursor-pointer transition-transform active:scale-[0.98]"
            >
              {joining ? 'Joining...' : 'Join the Party! 🎉'}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const me = game.players.find((p) => p.id === playerId);
  const isStoryteller = game.storytellerId === playerId;
  const storyteller = game.players.find((p) => p.id === game.storytellerId);
  const myHand = priv?.hand ?? [];
  const submittedCount = priv?.submittedCardIds.length ?? 0;
  const hasSubmittedDecoys = submittedCount >= game.decoysRequiredPerPlayer;
  const hasVoted = (priv?.votedSlotIndices.length ?? 0) > 0;
  const myDelta = game.lastRoundSummary?.deltas[playerId];

  const canSelectFromHand =
    (game.phase === 'STORYTELLER_CLUE' && isStoryteller) ||
    (game.phase === 'DECOY_SUBMISSION' && !isStoryteller && !hasSubmittedDecoys);

  const showStickyDecoyBar =
    game.phase === 'DECOY_SUBMISSION' && !isStoryteller && !hasSubmittedDecoys;
  const showStickyVoteBar = game.phase === 'VOTING' && !isStoryteller && !hasVoted;

  return (
    <div className="min-h-screen festive-bg relative flex flex-col pb-28">
      <SparkleBackdrop />

      {/* Mobile Top Bar */}
      <header className="relative z-20 sticky top-0 px-4 py-3 bg-white/90 backdrop-blur-md border-b-2 border-[#F5A623]/25 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          {me && <PlayerAvatar player={me} size="sm" />}
          <div className="min-w-0">
            <div className="font-extrabold text-base truncate text-[#2B2142]">{me?.name}</div>
            <div className="text-xs text-[#6B5B8A] font-semibold">
              Room <strong className="text-[#E87A24]">{game.roomCode}</strong>
              {game.roundNumber > 0 ? ` · Round ${game.roundNumber}` : ''}
            </div>
          </div>
        </div>

        <div className="px-4 py-1.5 rounded-full bg-[#FFF2D6] border-2 border-[#F5A623]/50 text-base font-extrabold text-[#C86B11] tabular-nums">
          {me?.score ?? 0} pts
        </div>
      </header>

      {/* Mobile Main Area */}
      <main className="relative z-10 flex-1 px-4 pt-5 max-w-lg mx-auto w-full flex flex-col gap-5">
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-rose-100 border border-rose-300 text-rose-700 text-sm font-bold">
            {error}
          </div>
        )}

        {/* LOBBY WAITING */}
        {game.phase === 'LOBBY' && me && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-10 gap-5">
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
            >
              <PlayerAvatar player={me} size="xl" className="border-4 shadow-xl" />
            </motion.div>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold gold-text">
                You&apos;re Ready, {me.name}!
              </h2>
              <p className="mt-2 text-base text-[#5D4E7A] max-w-xs mx-auto leading-relaxed">
                Look up at the living room TV. Your secret cards will pop up here as soon as the
                host starts the game!
              </p>
            </div>
            <div className="px-5 py-2.5 rounded-full bg-white border-2 border-[#E7D8C0] text-sm font-bold text-[#5D4E7A] shadow-xs">
              🎉 {game.players.length} {game.players.length === 1 ? 'player' : 'players'} in the
              room
            </div>
          </div>
        )}

        {/* STORYTELLER CLUE PHASE */}
        {game.phase === 'STORYTELLER_CLUE' && (
          <>
            {isStoryteller ? (
              <div className="space-y-4">
                <div className="glass-panel rounded-3xl p-4 border-[#F5A623]/60 bg-[#FFFDF7]">
                  <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#E87A24]">
                    <Crown className="w-5 h-5 fill-[#FFD54F]" />
                    You are the Storyteller!
                  </div>
                  <p className="mt-1 text-sm text-[#4A3D66] font-medium">
                    1. Tap a card below · 2. Type your clue (or speak aloud) · 3. Lock it in!
                  </p>
                </div>

                {/* Clue Input Controls */}
                <div className="glass-panel rounded-3xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-[#6B5B8A]">
                      Your Clue
                    </span>
                    <button
                      type="button"
                      onClick={() => setSpokenAloud(!spokenAloud)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border-2 cursor-pointer transition-colors ${
                        spokenAloud
                          ? 'bg-[#FF6B8B] border-[#FF6B8B] text-white'
                          : 'bg-[#FFF8EC] border-[#E7D8C0] text-[#5D4E7A]'
                      }`}
                    >
                      <Mic className="w-3.5 h-3.5" />
                      {spokenAloud ? 'Speaking Aloud ✓' : 'Speak Aloud Instead'}
                    </button>
                  </div>

                  {!spokenAloud && (
                    <input
                      type="text"
                      maxLength={100}
                      value={clueText}
                      onChange={(e) => setClueText(e.target.value)}
                      placeholder="A word, phrase, lyric, or movie..."
                      className="w-full px-4 py-3.5 rounded-2xl bg-[#FFFBF2] border-2 border-[#E7D8C0] text-base font-semibold text-[#2B2142] placeholder:text-[#B6A7C9] focus:outline-none focus:border-[#F5A623]"
                    />
                  )}

                  <button
                    onClick={handleSubmitClue}
                    disabled={!selectedCardId || (!spokenAloud && !clueText.trim())}
                    className="w-full py-4 rounded-2xl font-extrabold text-base gold-button disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-5 h-5" />
                    {selectedCardId ? 'Lock In Card & Clue' : 'Tap a Card Below First'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="glass-panel rounded-3xl p-5 text-center">
                <div className="text-xs font-extrabold uppercase tracking-widest text-[#E87A24]">
                  Storyteller Thinking
                </div>
                <p className="mt-1.5 text-lg font-bold text-[#2B2142]">
                  {storyteller?.name} is picking a card &amp; clue...
                </p>
                <p className="mt-1 text-sm text-[#6B5B8A]">
                  Browse your cards below while you wait (tap 🔍 to zoom in!).
                </p>
              </div>
            )}
          </>
        )}

        {/* DECOY SUBMISSION PHASE */}
        {game.phase === 'DECOY_SUBMISSION' && (
          <div className="space-y-4">
            <div className="glass-panel rounded-3xl p-4 text-center border-[#F5A623]/60">
              <div className="text-xs font-extrabold uppercase tracking-widest text-[#E87A24]">
                {storyteller?.name}&apos;s Clue
              </div>
              <div className="mt-1 font-[family-name:var(--font-serif)] italic text-2xl font-bold text-[#2B2142]">
                {game.spokenAloud ? 'Spoken aloud in the room 🎤' : `“${game.clue}”`}
              </div>
            </div>

            {isStoryteller ? (
              <div className="glass-panel rounded-3xl p-5 text-center border-[#20B89E]/50">
                <div className="text-[#169C85] font-extrabold text-base">Your clue is live! ✨</div>
                <p className="mt-1 text-sm text-[#5D4E7A]">
                  Waiting for friends to submit their decoy cards ({game.readyPlayerIds.length}/
                  {game.players.length - 1} ready).
                </p>
              </div>
            ) : hasSubmittedDecoys ? (
              <div className="glass-panel rounded-3xl p-5 text-center border-[#20B89E]/60">
                <div className="inline-flex items-center gap-1.5 text-[#169C85] font-extrabold text-lg">
                  <Check className="w-5 h-5 stroke-[3]" />
                  Card Locked In!
                </div>
                <p className="mt-1 text-sm text-[#5D4E7A]">
                  Watch the TV for the reveal ({game.readyPlayerIds.length}/
                  {game.players.length - 1} ready).
                </p>
              </div>
            ) : (
              <div className="px-4 py-2.5 rounded-2xl bg-[#FFF2D6] border border-[#F5A623]/40 text-center text-sm font-bold text-[#A8560B]">
                Tap{' '}
                {game.decoysRequiredPerPlayer > 1
                  ? `card ${submittedCount + 1} of ${game.decoysRequiredPerPlayer}`
                  : '1 card'}{' '}
                from your hand that fits the clue!
              </div>
            )}
          </div>
        )}

        {/* VOTING PHASE */}
        {game.phase === 'VOTING' && (
          <div className="space-y-4">
            <div className="glass-panel rounded-3xl p-4 text-center border-[#F5A623]/60">
              <div className="text-xs font-extrabold uppercase tracking-widest text-[#E87A24]">
                {storyteller?.name}&apos;s Clue
              </div>
              <div className="mt-1 font-[family-name:var(--font-serif)] italic text-2xl font-bold text-[#2B2142]">
                {game.spokenAloud ? 'Spoken aloud in the room 🎤' : `“${game.clue}”`}
              </div>
            </div>

            {isStoryteller ? (
              <div className="glass-panel rounded-3xl p-6 text-center">
                <Crown className="w-10 h-10 text-[#F58F29] mx-auto mb-2" />
                <div className="font-extrabold text-lg text-[#2B2142]">
                  Everyone is voting now!
                </div>
                <p className="mt-1 text-sm text-[#5D4E7A]">
                  Keep a poker face — {game.readyPlayerIds.length}/{game.players.length - 1} votes
                  cast.
                </p>
              </div>
            ) : hasVoted ? (
              <div className="glass-panel rounded-3xl p-6 text-center border-[#20B89E]/60">
                <div className="inline-flex items-center gap-1.5 text-[#169C85] font-extrabold text-lg">
                  <Check className="w-5 h-5 stroke-[3]" />
                  Vote Locked In!
                </div>
                <p className="mt-1 text-sm text-[#5D4E7A]">
                  Look up at the TV for the big reveal ({game.readyPlayerIds.length}/
                  {game.players.length - 1} voted).
                </p>
              </div>
            ) : (
              <>
                <div className="px-4 py-2.5 rounded-2xl bg-[#FFF2D6] border border-[#F5A623]/40 text-center text-sm font-bold text-[#A8560B]">
                  Which card is {storyteller?.name}&apos;s?
                  {game.maxVotesPerPlayer > 1 ? ' (Pick 1 for +1 bonus, or split 2)' : ''}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {game.tableCards.map((tc) => {
                    const isMine = priv?.ownTableSlotIndices.includes(tc.slotIndex) ?? false;
                    const isPicked = selectedVoteSlots.includes(tc.slotIndex);
                    return (
                      <div
                        key={tc.card.id}
                        onClick={() => !isMine && toggleVoteSlot(tc.slotIndex)}
                        className={`relative aspect-[2/3] rounded-2xl overflow-hidden border-[3px] transition-all shadow-md ${
                          isMine
                            ? 'opacity-50 border-[#D5C9E3] cursor-not-allowed'
                            : isPicked
                            ? 'border-[#F58F29] scale-[1.03] ring-4 ring-[#F5A623]/35 cursor-pointer'
                            : 'border-white cursor-pointer'
                        }`}
                      >
                        <img
                          src={tc.card.imageUrl}
                          alt={`Card ${tc.slotIndex + 1}`}
                          loading="eager"
                          className="w-full h-full object-cover bg-[#F4EAD8]"
                        />
                        <div className="absolute top-2 left-2 w-9 h-9 rounded-full bg-[#2B2142]/90 border-2 border-[#FFD54F] flex items-center justify-center font-[family-name:var(--font-display)] text-base font-bold text-[#FFE082] shadow">
                          {tc.slotIndex + 1}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomContext({
                              card: tc.card,
                              canSelect: !isMine,
                              slotIndex: tc.slotIndex,
                            });
                          }}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-[#2B2142] flex items-center justify-center shadow"
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                        {isMine && (
                          <div className="absolute inset-x-0 bottom-0 py-1.5 bg-[#2B2142]/85 text-center text-xs font-extrabold uppercase tracking-wider text-white">
                            Your Card
                          </div>
                        )}
                        {isPicked && !isMine && (
                          <div className="absolute inset-x-0 bottom-0 py-1.5 bg-[#F58F29] text-white text-center text-xs font-extrabold uppercase tracking-wider">
                            Selected ✓
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* REVEAL SCORING SUMMARY ON PHONE */}
        {game.phase === 'REVEAL_SCORING' && myDelta && (
          <div className="glass-panel rounded-3xl p-6 text-center space-y-3 border-[#F5A623]/60">
            <div className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#E87A24]">
              Round {game.roundNumber} Results
            </div>
            <div className="font-[family-name:var(--font-display)] text-5xl font-bold gold-text">
              +{myDelta.totalDelta} {myDelta.totalDelta === 1 ? 'step' : 'steps'}!
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-xs">
              {myDelta.storytellerPoints > 0 && (
                <span className="px-3 py-1 rounded-full bg-[#FFF2D6] text-[#C86B11] font-extrabold">
                  Storyteller +{myDelta.storytellerPoints}
                </span>
              )}
              {myDelta.correctGuessPoints > 0 && (
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 font-extrabold">
                  Correct Guess +{myDelta.correctGuessPoints}
                </span>
              )}
              {myDelta.odysseySingleVoteBonus > 0 && (
                <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-700 font-extrabold">
                  Single-Vote Bonus +{myDelta.odysseySingleVoteBonus}
                </span>
              )}
              {myDelta.allOrNoneCompensation > 0 && (
                <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-700 font-extrabold">
                  All/None Bonus +{myDelta.allOrNoneCompensation}
                </span>
              )}
              {myDelta.decoyBonusPoints > 0 && (
                <span className="px-3 py-1 rounded-full bg-pink-100 text-pink-700 font-extrabold">
                  Fooled Friends +{myDelta.decoyBonusPoints}
                </span>
              )}
              {myDelta.totalDelta === 0 && (
                <span className="px-3 py-1 rounded-full bg-[#F3ECF9] text-[#6B5B8A] font-bold">
                  No steps this round — next one is yours!
                </span>
              )}
            </div>
            <p className="text-sm text-[#5D4E7A] pt-1 font-medium">
              Watch your character hop on the TV! 🎉
            </p>
          </div>
        )}

        {/* GAME OVER ON PHONE */}
        {game.phase === 'GAME_OVER' && (
          <div className="glass-panel rounded-3xl p-7 text-center space-y-4 border-[#F5A623]/60">
            <Trophy className="w-14 h-14 text-[#F58F29] mx-auto" />
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold gold-text">
              {game.winnerIds.includes(playerId) ? 'You Won! 🎉' : 'What a Game!'}
            </h2>
            <p className="text-base text-[#5D4E7A] font-semibold">
              Final Score: <strong className="text-[#E87A24]">{me?.score ?? 0} points</strong>
            </p>
          </div>
        )}

        {/* PRIVATE HAND GRID (Clue & Decoy phases) */}
        {(game.phase === 'STORYTELLER_CLUE' || game.phase === 'DECOY_SUBMISSION') &&
          myHand.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#6B5B8A]">
                  Your Secret Hand ({myHand.length})
                </span>
                <span className="text-xs font-semibold text-[#8A7BA6]">Tap 🔍 to zoom</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {myHand.map((card) => {
                  const isSelected = selectedCardId === card.id;

                  return (
                    <motion.div
                      key={card.id}
                      layout
                      whileTap={{ scale: 0.97 }}
                      onClick={() => canSelectFromHand && setSelectedCardId(card.id)}
                      className={`relative aspect-[2/3] rounded-2xl overflow-hidden border-[3px] transition-all shadow-md ${
                        isSelected
                          ? 'border-[#F58F29] scale-[1.03] ring-4 ring-[#F5A623]/35'
                          : 'border-white'
                      } ${canSelectFromHand ? 'cursor-pointer' : ''}`}
                    >
                      <img
                        src={card.imageUrl}
                        alt="Card in hand"
                        loading="eager"
                        decoding="async"
                        className="w-full h-full object-cover bg-[#F4EAD8]"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomContext({ card, canSelect: canSelectFromHand });
                        }}
                        className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/90 text-[#2B2142] flex items-center justify-center shadow"
                        title="Inspect artwork"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                      {isSelected && (
                        <div className="absolute inset-x-0 bottom-0 py-1.5 bg-[#F58F29] text-white text-center text-xs font-extrabold uppercase tracking-wider">
                          Selected ✓
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
      </main>

      {/* STICKY BOTTOM ACTION BAR (No scrolling back up needed!) */}
      {(showStickyDecoyBar || showStickyVoteBar) && (
        <div className="fixed bottom-0 inset-x-0 z-30 p-4 bg-white/92 backdrop-blur-md border-t-2 border-[#F5A623]/30 shadow-[0_-8px_24px_rgba(43,33,66,0.1)]">
          <div className="max-w-lg mx-auto">
            {showStickyDecoyBar && (
              <button
                onClick={handleSubmitDecoy}
                disabled={!selectedCardId}
                className="w-full py-4 rounded-2xl font-extrabold text-lg gold-button disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-5 h-5 stroke-[3]" />
                {selectedCardId ? 'Submit Selected Card' : 'Tap a Card Above to Select'}
              </button>
            )}
            {showStickyVoteBar && (
              <button
                onClick={handleSubmitVote}
                disabled={selectedVoteSlots.length === 0}
                className="w-full py-4 rounded-2xl font-extrabold text-lg gold-button disabled:opacity-40 cursor-pointer"
              >
                {selectedVoteSlots.length > 0
                  ? `Confirm Vote (${selectedVoteSlots.map((s) => `#${s + 1}`).join(', ')})`
                  : 'Tap a Card Above to Vote'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Fullscreen Card Zoom Modal with One-Tap Select */}
      <AnimatePresence>
        {zoomContext && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#2B2142]/88 backdrop-blur-md flex flex-col items-center justify-center p-5 gap-4"
            onClick={() => setZoomContext(null)}
          >
            <button
              onClick={() => setZoomContext(null)}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white text-[#2B2142] flex items-center justify-center shadow-lg"
            >
              <X className="w-6 h-6" />
            </button>
            <motion.img
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              src={zoomContext.card.imageUrl}
              alt="Zoomed card artwork"
              className="max-h-[74vh] max-w-full aspect-[2/3] object-contain rounded-3xl border-4 border-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
            {zoomContext.canSelect && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (zoomContext.slotIndex !== undefined) {
                    toggleVoteSlot(zoomContext.slotIndex);
                  } else {
                    setSelectedCardId(zoomContext.card.id);
                  }
                  setZoomContext(null);
                }}
                className="px-8 py-3.5 rounded-2xl font-extrabold text-base gold-button shadow-xl cursor-pointer"
              >
                {zoomContext.slotIndex !== undefined
                  ? `Vote for Card #${zoomContext.slotIndex + 1} ✓`
                  : 'Select This Card ✓'}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
