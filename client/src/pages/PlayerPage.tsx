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
 * Center-crops and compresses a mobile camera photo into a crisp 220x220 JPEG data URL (~14 KB).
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

  const size = 220;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.84);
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

  // Interactive selections (supports 1 or 2 cards for 3-player decoy mode)
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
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
      game.phase !== 'LOBBY' &&
      game.phase !== 'GAME_OVER' &&
      (!priv || (priv.hand.length === 0 && game.phase !== 'VOTING'))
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
    setSelectedCardIds([]);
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
      // If already joined in a room, immediately push the new selfie to the TV!
      if (playerId && game) {
        getSocket().emit('player:updateAvatar', {
          roomCode: game.roomCode,
          playerId,
          avatarImage: compressed,
        });
        try {
          const raw = localStorage.getItem(SESSION_KEY);
          if (raw) {
            const saved = JSON.parse(raw) as SavedSession;
            localStorage.setItem(
              SESSION_KEY,
              JSON.stringify({ ...saved, avatarImage: compressed })
            );
          }
        } catch {
          // ignore
        }
      }
    } catch {
      setError('Could not read that photo—please try again.');
    } finally {
      setProcessingSelfie(false);
      e.target.value = '';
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

  const toggleHandCard = (cardId: string, maxPick: number) => {
    setSelectedCardIds((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId);
      }
      if (maxPick === 1) return [cardId];
      if (prev.length >= maxPick) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  const handleStorytellerLockCard = () => {
    if (!game || !playerId || selectedCardIds.length !== 1) return;
    setError(null);
    getSocket().emit(
      'player:submitClue',
      {
        roomCode: game.roomCode,
        playerId,
        cardId: selectedCardIds[0],
        clue: '',
        spokenAloud: true,
      },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          sound.playCardSubmit();
          setSelectedCardIds([]);
        } else {
          setError(res?.error || 'Could not lock in card.');
        }
      }
    );
  };

  const handleSubmitDecoys = () => {
    if (!game || !playerId) return;
    if (selectedCardIds.length !== game.decoysRequiredPerPlayer) return;
    setError(null);
    getSocket().emit(
      'player:submitDecoy',
      {
        roomCode: game.roomCode,
        playerId,
        cardIds: selectedCardIds,
      },
      (res: { ok: boolean; error?: string }) => {
        if (res?.ok) {
          sound.playCardSubmit();
          setSelectedCardIds([]);
        } else {
          setError(res?.error || 'Could not submit card(s).');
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
            {/* Step 1: Take a Selfie (Front & Center!) */}
            <div className="rounded-3xl p-4 bg-[#FFF7E6] border-2 border-[#F5A623]/50 flex flex-col items-center text-center gap-3">
              <div className="text-sm font-extrabold uppercase tracking-wider text-[#E87A24]">
                Step 1 · Snap Your Character Selfie
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleSelfieChange}
                className="hidden"
              />

              {/* Live preview of circular selfie head + cute cartoon body */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center cursor-pointer transition-transform active:scale-95"
              >
                <div className="relative z-10 w-28 h-28 rounded-full border-4 border-[#F5A623] bg-white shadow-lg overflow-hidden flex items-center justify-center">
                  {selfieUrl ? (
                    <img
                      src={selfieUrl}
                      alt="Your selfie"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Camera className="w-11 h-11 text-[#E87A24]" />
                  )}
                </div>
                <svg viewBox="0 0 64 36" className="w-16 h-9 -mt-2" aria-hidden="true">
                  <path
                    d="M16 10 Q6 14 8 22"
                    fill="none"
                    stroke="#FF6B8B"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M48 10 Q58 14 56 22"
                    fill="none"
                    stroke="#FF6B8B"
                    strokeWidth="6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M18 5 C24 2 40 2 46 5 L50 28 C50 32 42 34 32 34 C22 34 14 32 14 28 Z"
                    fill="#FF6B8B"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 px-4 rounded-2xl font-extrabold text-base bg-[#FF6B8B] hover:bg-[#f25578] text-white shadow-md flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-98"
              >
                {selfieUrl ? (
                  <>
                    <RefreshCw className="w-5 h-5" />
                    Retake Selfie
                  </>
                ) : (
                  <>
                    <Camera className="w-5 h-5" />
                    {processingSelfie ? 'Processing Photo...' : 'Take a Selfie 📸'}
                  </>
                )}
              </button>
              <p className="text-xs font-semibold text-[#6B5B8A]">
                {selfieUrl
                  ? 'Looking awesome! Your face will hop along the TV map!'
                  : 'Optional — if skipped, we’ll draw a cute cartoon face for you'}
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

            {/* Room Code */}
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
  const isNextStoryteller =
    game.phase === 'REVEAL_SCORING' &&
    !game.gameEndingSoon &&
    game.nextStorytellerId === playerId;
  const storyteller = game.players.find((p) => p.id === game.storytellerId);
  const nextStoryteller = game.players.find((p) => p.id === game.nextStorytellerId);
  const myHand = priv?.hand ?? [];
  const mySubmittedCard = priv?.submittedCards?.[0] ?? null;
  const submittedCount = priv?.submittedCardIds.length ?? 0;
  const hasSubmittedDecoys = submittedCount >= game.decoysRequiredPerPlayer;
  const hasVoted = (priv?.votedSlotIndices.length ?? 0) > 0;
  const myDelta = game.lastRoundSummary?.deltas[playerId];

  const isPickingAsStoryteller =
    (game.phase === 'STORYTELLER_CLUE' && isStoryteller) || isNextStoryteller;
  const isPickingDecoys =
    game.phase === 'DECOY_SUBMISSION' && !isStoryteller && !hasSubmittedDecoys;

  const canSelectFromHand = isPickingAsStoryteller || isPickingDecoys;
  const maxHandSelect = isPickingDecoys ? game.decoysRequiredPerPlayer : 1;

  // Show hand grid during Clue, Decoy (for non-storytellers), AND Reveal (for next Storyteller!)
  const showHandGrid =
    myHand.length > 0 &&
    (game.phase === 'STORYTELLER_CLUE' ||
      (game.phase === 'DECOY_SUBMISSION' && !isStoryteller) ||
      isNextStoryteller);

  const showStickyStorytellerBar = isPickingAsStoryteller && selectedCardIds.length === 1;
  const showStickyDecoyBar = isPickingDecoys;
  const showStickyVoteBar = game.phase === 'VOTING' && !isStoryteller && !hasVoted;

  return (
    <div className="min-h-screen festive-bg relative flex flex-col pb-28">
      <SparkleBackdrop />

      {/* Mobile Top Bar */}
      <header className="relative z-20 sticky top-0 px-4 py-3 bg-white/92 backdrop-blur-md border-b-2 border-[#F5A623]/25 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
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
          <div className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="user"
              onChange={handleSelfieChange}
              className="hidden"
            />
            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
            >
              <PlayerAvatar player={me} size="2xl" className="border-4 shadow-xl" />
            </motion.div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-3 rounded-2xl font-extrabold text-base bg-[#FF6B8B] hover:bg-[#f25578] text-white shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Camera className="w-5 h-5" />
              {me.avatarImage ? 'Retake Selfie 📸' : 'Take Your Selfie 📸'}
            </button>

            <div>
              <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold gold-text">
                You&apos;re Ready, {me.name}!
              </h2>
              <p className="mt-2 text-base text-[#5D4E7A] max-w-xs mx-auto leading-relaxed">
                Look up at the living room TV. Your secret cards will appear here when the game
                starts!
              </p>
            </div>
            <div className="px-5 py-2.5 rounded-full bg-white border-2 border-[#E7D8C0] text-sm font-bold text-[#5D4E7A] shadow-xs">
              🎉 {game.players.length} {game.players.length === 1 ? 'player' : 'players'} in the
              room
            </div>
          </div>
        )}

        {/* STORYTELLER CLUE PHASE (Round 1) */}
        {game.phase === 'STORYTELLER_CLUE' && (
          <>
            {isStoryteller ? (
              <div className="rounded-3xl p-5 bg-gradient-to-br from-[#FFF3D1] to-[#FFE4B5] border-[3px] border-[#F5A623] shadow-md text-center">
                <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#F58F29] text-white text-sm font-extrabold uppercase tracking-wider shadow-xs">
                  <Crown className="w-5 h-5 fill-current" />
                  You Are The Storyteller!
                </div>
                <p className="mt-2.5 text-base font-bold text-[#2B2142]">
                  Tap a card below and hit <strong>Lock In Card</strong>, then say your clue aloud!
                </p>
              </div>
            ) : (
              <div className="glass-panel rounded-3xl p-5 text-center">
                <div className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-[#E87A24]">
                  <Mic className="w-4 h-4" />
                  Listen to {storyteller?.name}!
                </div>
                <p className="mt-1.5 text-base font-bold text-[#2B2142]">
                  {storyteller?.name} is picking a secret card...
                </p>
                <p className="mt-1 text-xs font-medium text-[#6B5B8A]">
                  Browse your hand below while you wait (tap 🔍 to zoom).
                </p>
              </div>
            )}
          </>
        )}

        {/* DECOY SUBMISSION PHASE */}
        {game.phase === 'DECOY_SUBMISSION' && (
          <div className="space-y-4">
            {isStoryteller ? (
              /* Storyteller sees ONLY their chosen card large so they can give their clue while looking at it! */
              <div className="space-y-4 text-center">
                <div className="rounded-3xl p-4 bg-gradient-to-br from-[#FFF3D1] to-[#FFE4B5] border-[3px] border-[#F5A623] shadow-md">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F58F29] text-white text-xs font-extrabold uppercase tracking-wider">
                    <Crown className="w-4 h-4 fill-current" />
                    You Are The Storyteller
                  </div>
                  <p className="mt-2 text-base font-extrabold text-[#2B2142]">
                    Say your clue aloud while looking at your card!
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[#8A5A12]">
                    Waiting for friends to pick ({game.readyPlayerIds.length}/
                    {game.players.length - 1} ready)
                  </p>
                </div>

                {mySubmittedCard && (
                  <div className="max-w-[270px] mx-auto">
                    <div className="aspect-[2/3] rounded-3xl overflow-hidden border-4 border-[#F5A623] shadow-2xl">
                      <img
                        src={mySubmittedCard.imageUrl}
                        alt="Your chosen storyteller card"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="glass-panel rounded-3xl p-4 text-center border-[#F5A623]/60">
                  <div className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2B2142] flex items-center justify-center gap-2">
                    <Mic className="w-6 h-6 text-[#FF6B8B]" />
                    Listen to {storyteller?.name}!
                  </div>
                </div>

                {hasSubmittedDecoys ? (
                  <div className="glass-panel rounded-3xl p-5 text-center border-[#20B89E]/60">
                    <div className="inline-flex items-center gap-1.5 text-[#169C85] font-extrabold text-lg">
                      <Check className="w-5 h-5 stroke-[3]" />
                      {game.decoysRequiredPerPlayer > 1 ? 'Both Cards Locked In!' : 'Card Locked In!'}
                    </div>
                    <p className="mt-1 text-sm text-[#5D4E7A]">
                      Watch the TV for the reveal ({game.readyPlayerIds.length}/
                      {game.players.length - 1} ready).
                    </p>
                  </div>
                ) : (
                  <div className="px-4 py-2.5 rounded-2xl bg-[#FFF2D6] border border-[#F5A623]/40 text-center text-sm font-extrabold text-[#A8560B]">
                    {game.decoysRequiredPerPlayer > 1
                      ? `Tap 2 cards from your hand (${selectedCardIds.length}/2 selected)`
                      : 'Tap 1 card from your hand that matches!'}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* VOTING PHASE */}
        {game.phase === 'VOTING' && (
          <div className="space-y-4">
            {isStoryteller ? (
              <div className="space-y-4 text-center">
                <div className="rounded-3xl p-5 bg-gradient-to-br from-[#FFF3D1] to-[#FFE4B5] border-[3px] border-[#F5A623] shadow-md">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F58F29] text-white text-xs font-extrabold uppercase tracking-wider">
                    <Crown className="w-4 h-4 fill-current" />
                    You Are The Storyteller
                  </div>
                  <div className="mt-2 font-extrabold text-lg text-[#2B2142]">
                    Keep a poker face — everyone is voting!
                  </div>
                  <p className="mt-1 text-sm font-bold text-[#8A5A12]">
                    {game.readyPlayerIds.length} / {game.players.length - 1} votes cast
                  </p>
                </div>

                {mySubmittedCard && (
                  <div className="max-w-[230px] mx-auto opacity-95">
                    <div className="aspect-[2/3] rounded-3xl overflow-hidden border-4 border-[#F5A623] shadow-xl">
                      <img
                        src={mySubmittedCard.imageUrl}
                        alt="Your storyteller card"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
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
                <div className="px-4 py-3 rounded-2xl bg-[#FFF2D6] border-2 border-[#F5A623]/45 text-center text-base font-extrabold text-[#A8560B]">
                  Which card is {storyteller?.name}&apos;s?
                  {game.maxVotesPerPlayer > 1 ? ' (Pick 1 for +1 bonus, or 2)' : ''}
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
          <div className="space-y-4">
            <div className="glass-panel rounded-3xl p-5 text-center space-y-2.5 border-[#F5A623]/60">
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
              </div>
            </div>

            {game.gameEndingSoon ? (
              <div className="rounded-3xl p-5 bg-gradient-to-r from-[#FFF3D1] to-[#FFE1EE] border-2 border-[#F5A623] text-center font-extrabold text-lg text-[#2B2142]">
                🏆 Someone reached 30! Watch the TV!
              </div>
            ) : isNextStoryteller ? (
              <div className="rounded-3xl p-5 bg-gradient-to-br from-[#FFF3D1] to-[#FFE4B5] border-[3px] border-[#F5A623] shadow-md text-center">
                <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#F58F29] text-white text-sm font-extrabold uppercase tracking-wider">
                  <Crown className="w-5 h-5 fill-current" />
                  You Are The Next Storyteller!
                </div>
                <p className="mt-2 text-sm font-bold text-[#2B2142]">
                  Whenever everyone is ready, tap a card below and hit{' '}
                  <strong>Lock In Card</strong> to automatically start Round {game.roundNumber + 1}!
                </p>
              </div>
            ) : (
              <div className="glass-panel rounded-2xl p-4 text-center text-sm font-bold text-[#5D4E7A]">
                Watch your character hop on the TV! Next up:{' '}
                <strong className="text-[#E87A24]">{nextStoryteller?.name}</strong> is the next
                Storyteller.
              </div>
            )}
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

        {/* PRIVATE HAND GRID */}
        {showHandGrid && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#6B5B8A]">
                Your Secret Hand ({myHand.length})
              </span>
              <span className="text-xs font-semibold text-[#8A7BA6]">Tap 🔍 to zoom</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {myHand.map((card) => {
                const selIdx = selectedCardIds.indexOf(card.id);
                const isSelected = selIdx !== -1;

                return (
                  <motion.div
                    key={card.id}
                    layout
                    whileTap={{ scale: 0.97 }}
                    onClick={() => canSelectFromHand && toggleHandCard(card.id, maxHandSelect)}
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
                        {maxHandSelect > 1 ? `Card ${selIdx + 1} ✓` : 'Selected ✓'}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* STICKY BOTTOM ACTION BAR */}
      {(showStickyStorytellerBar || showStickyDecoyBar || showStickyVoteBar) && (
        <div className="fixed bottom-0 inset-x-0 z-30 p-4 bg-white/95 backdrop-blur-md border-t-2 border-[#F5A623]/35 shadow-[0_-8px_28px_rgba(43,33,66,0.12)]">
          <div className="max-w-lg mx-auto">
            {showStickyStorytellerBar && (
              <button
                onClick={handleStorytellerLockCard}
                className="w-full py-4 rounded-2xl font-extrabold text-lg gold-button flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-5 h-5" />
                {isNextStoryteller
                  ? `Lock In Card & Start Round ${game.roundNumber + 1}`
                  : 'Lock In Card'}
              </button>
            )}

            {showStickyDecoyBar && (
              <button
                onClick={handleSubmitDecoys}
                disabled={selectedCardIds.length !== game.decoysRequiredPerPlayer}
                className="w-full py-4 rounded-2xl font-extrabold text-lg gold-button disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-5 h-5 stroke-[3]" />
                {game.decoysRequiredPerPlayer > 1
                  ? selectedCardIds.length === 2
                    ? 'Confirm Both Cards ✓'
                    : `Pick ${2 - selectedCardIds.length} More Card${
                        2 - selectedCardIds.length === 1 ? '' : 's'
                      } (${selectedCardIds.length}/2)`
                  : selectedCardIds.length === 1
                  ? 'Confirm Selected Card ✓'
                  : 'Tap a Card Above to Select'}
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
                    toggleHandCard(zoomContext.card.id, maxHandSelect);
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
