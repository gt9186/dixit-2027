import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AVATARS,
  Card,
  PlayerPrivateState,
  PublicGameState,
} from '@dixit-2027/shared';
import {
  Check,
  Crown,
  Maximize2,
  Mic,
  Send,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { getSocket } from '../lib/socket';
import { sound } from '../lib/sound';
import { SparkleBackdrop } from '../components/SparkleBackdrop';

const SESSION_KEY = 'dixit2027_player_session';

interface SavedSession {
  roomCode: string;
  playerId: string;
  name: string;
  avatarId: string;
}

export const PlayerPage: React.FC = () => {
  const { code: urlCode } = useParams<{ code?: string }>();
  const [roomCode, setRoomCode] = useState((urlCode || '').toUpperCase());
  const [name, setName] = useState('');
  const [avatarId, setAvatarId] = useState(AVATARS[0].id);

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
  const [zoomCard, setZoomCard] = useState<Card | null>(null);

  const sessionRef = React.useRef<{ roomCode: string; playerId: string } | null>(null);
  useEffect(() => {
    if (playerId && roomCode) {
      sessionRef.current = { roomCode, playerId };
    }
  }, [playerId, roomCode]);

  useEffect(() => {
    const socket = getSocket();

    const onGameState = (state: PublicGameState) => {
      setGame(state);
    };
    const onPrivateState = (pState: PlayerPrivateState) => {
      setPriv(pState);
    };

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

      // Otherwise attempt automatic reconnect from localStorage
      const raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        try {
          const saved = JSON.parse(raw) as SavedSession;
          const targetCode = (urlCode || saved.roomCode || '').toUpperCase();
          if (saved.playerId && saved.roomCode === targetCode) {
            setRoomCode(saved.roomCode);
            setName(saved.name);
            setAvatarId(saved.avatarId);
            socket.emit(
              'player:join',
              {
                roomCode: saved.roomCode,
                name: saved.name,
                avatarId: saved.avatarId,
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
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };

    socket.on('game:state', onGameState);
    socket.on('player:private', onPrivateState);
    socket.on('connect', syncNow);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (socket.connected) {
      syncNow();
    }

    return () => {
      socket.off('game:state', onGameState);
      socket.off('player:private', onPrivateState);
      socket.off('connect', syncNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [urlCode]);

  // Safety guard: if game is active and this player's hand hasn't arrived yet, pull it immediately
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
    setError(null);
  }, [game?.phase, game?.roundNumber]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = roomCode.trim().toUpperCase();
    const cleanedName = name.trim();
    if (!cleanedCode || !cleanedName) {
      setError('Enter the room code and your name.');
      return;
    }

    setJoining(true);
    setError(null);
    getSocket().emit(
      'player:join',
      { roomCode: cleanedCode, name: cleanedName, avatarId },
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
          localStorage.setItem(
            SESSION_KEY,
            JSON.stringify({
              roomCode: cleanedCode,
              playerId: res.playerId,
              name: cleanedName,
              avatarId,
            })
          );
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
      if (maxVotes === 1) {
        return [slotIndex];
      }
      if (prev.length >= maxVotes) {
        return [...prev.slice(1), slotIndex];
      }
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

  // ===================== JOIN FORM =====================
  if (!playerId || !game) {
    return (
      <div className="min-h-screen festive-bg relative flex flex-col items-center justify-center px-5 py-8">
        <SparkleBackdrop />
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-6 sm:p-7"
        >
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[#FFE49B]/80">
              <Sparkles className="w-3.5 h-3.5" />
              Join the Party
            </div>
            <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-extrabold gold-text">
              DIXIT 2027
            </h1>
          </div>

          <form onSubmit={handleJoin} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/65 mb-1.5">
                Room Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="ABCD"
                className="w-full px-4 py-3.5 rounded-2xl bg-white/8 border border-white/15 text-center font-[family-name:var(--font-display)] text-2xl font-bold tracking-[0.25em] uppercase text-[#FFE49B] placeholder:text-white/25 focus:outline-none focus:border-[#F5C451]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/65 mb-1.5">
                Your Name
              </label>
              <input
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter nickname"
                autoFocus
                className="w-full px-4 py-3.5 rounded-2xl bg-white/8 border border-white/15 text-base font-semibold text-[#FFF7E8] placeholder:text-white/30 focus:outline-none focus:border-[#F5C451]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-white/65 mb-2">
                Choose Your Token
              </label>
              <div className="grid grid-cols-6 gap-2">
                {AVATARS.map((av) => {
                  const active = avatarId === av.id;
                  return (
                    <button
                      type="button"
                      key={av.id}
                      onClick={() => setAvatarId(av.id)}
                      className={`aspect-square rounded-2xl text-2xl flex items-center justify-center border transition-all cursor-pointer ${
                        active
                          ? 'scale-110 bg-[#F5C451]/20 border-[#F5C451] shadow-[0_0_16px_rgba(245,196,81,0.35)]'
                          : 'bg-white/6 border-white/10 opacity-70 hover:opacity-100'
                      }`}
                    >
                      {av.emoji}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="px-4 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={joining}
              className="w-full py-4 rounded-2xl font-bold text-base gold-button cursor-pointer transition-transform active:scale-[0.98]"
            >
              {joining ? 'Joining...' : 'Enter the Party ✨'}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const me = game.players.find((p) => p.id === playerId);
  const myAvatar = AVATARS.find((a) => a.id === me?.avatarId) ?? AVATARS[0];
  const isStoryteller = game.storytellerId === playerId;
  const storyteller = game.players.find((p) => p.id === game.storytellerId);
  const myHand = priv?.hand ?? [];
  const submittedCount = priv?.submittedCardIds.length ?? 0;
  const hasSubmittedDecoys = submittedCount >= game.decoysRequiredPerPlayer;
  const hasVoted = (priv?.votedSlotIndices.length ?? 0) > 0;
  const myDelta = game.lastRoundSummary?.deltas[playerId];

  return (
    <div className="min-h-screen festive-bg relative flex flex-col pb-8">
      <SparkleBackdrop />

      {/* Mobile Top Bar */}
      <header className="relative z-10 sticky top-0 px-4 py-3 bg-[#0B0D1D]/80 backdrop-blur-md border-b border-[#F5C451]/20 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-lg border shrink-0"
            style={{
              backgroundColor: `${me?.color ?? '#F5C451'}22`,
              borderColor: me?.color ?? '#F5C451',
            }}
          >
            {myAvatar.emoji}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm truncate text-[#FFF7E8]">{me?.name}</div>
            <div className="text-[11px] text-[#FFE49B]/75 font-semibold">
              Room {game.roomCode}
              {game.roundNumber > 0 ? ` · Round ${game.roundNumber}` : ''}
            </div>
          </div>
        </div>

        <div className="px-3.5 py-1.5 rounded-full bg-[#F5C451]/15 border border-[#F5C451]/40 text-sm font-extrabold text-[#FFE49B] tabular-nums">
          {me?.score ?? 0} pts
        </div>
      </header>

      {/* Mobile Main Area */}
      <main className="relative z-10 flex-1 px-4 pt-5 max-w-lg mx-auto w-full flex flex-col gap-5">
        {error && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* LOBBY WAITING */}
        {game.phase === 'LOBBY' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center py-12 gap-5">
            <motion.div
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ repeat: Infinity, duration: 2.6 }}
              className="w-24 h-24 rounded-full flex items-center justify-center text-5xl border-2 shadow-[0_0_35px_rgba(245,196,81,0.3)]"
              style={{
                backgroundColor: `${me?.color ?? '#F5C451'}22`,
                borderColor: me?.color ?? '#F5C451',
              }}
            >
              {myAvatar.emoji}
            </motion.div>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-text">
                You&apos;re in the Party!
              </h2>
              <p className="mt-2 text-sm text-white/70 max-w-xs mx-auto">
                Keep an eye on the living room TV. Your secret hand will appear here as soon as the
                host starts the game.
              </p>
            </div>
            <div className="px-4 py-2 rounded-full bg-white/8 border border-white/12 text-xs text-white/75">
              {game.players.length} {game.players.length === 1 ? 'guest' : 'guests'} connected
            </div>
          </div>
        )}

        {/* STORYTELLER CLUE PHASE */}
        {game.phase === 'STORYTELLER_CLUE' && (
          <>
            {isStoryteller ? (
              <div className="space-y-4">
                <div className="glass-panel rounded-2xl p-4 border-[#F5C451]/50">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#FFE49B]">
                    <Crown className="w-4 h-4" />
                    You are the Storyteller!
                  </div>
                  <p className="mt-1 text-sm text-white/80">
                    Tap a card from your hand below, then enter a clue (not too easy, not too hard!).
                  </p>
                </div>

                {/* Clue Input Controls */}
                <div className="glass-panel rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-widest text-white/65">
                      Your Clue
                    </span>
                    <button
                      type="button"
                      onClick={() => setSpokenAloud(!spokenAloud)}
                      className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-colors ${
                        spokenAloud
                          ? 'bg-[#FF5D9E]/25 border-[#FF5D9E] text-[#FFB3D1]'
                          : 'bg-white/6 border-white/15 text-white/70'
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
                      className="w-full px-4 py-3 rounded-xl bg-white/8 border border-white/15 text-sm text-[#FFF7E8] placeholder:text-white/35 focus:outline-none focus:border-[#F5C451]"
                    />
                  )}

                  <button
                    onClick={handleSubmitClue}
                    disabled={!selectedCardId || (!spokenAloud && !clueText.trim())}
                    className="w-full py-3.5 rounded-xl font-bold text-sm gold-button disabled:opacity-35 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    Lock In Card &amp; Clue
                  </button>
                </div>
              </div>
            ) : (
              <div className="glass-panel rounded-2xl p-5 text-center">
                <div className="text-xs font-bold uppercase tracking-widest text-[#FFE49B]/80">
                  Storyteller Thinking
                </div>
                <p className="mt-1.5 text-base font-semibold text-[#FFF7E8]">
                  <strong>{storyteller?.name}</strong> is choosing a card and clue...
                </p>
                <p className="mt-1 text-xs text-white/60">
                  Browse your hand below while you wait (tap any card to zoom in).
                </p>
              </div>
            )}
          </>
        )}

        {/* DECOY SUBMISSION PHASE */}
        {game.phase === 'DECOY_SUBMISSION' && (
          <div className="space-y-4">
            <div className="glass-panel rounded-2xl p-4 text-center border-[#F5C451]/45">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFE49B]/75">
                {storyteller?.name}&apos;s Clue
              </div>
              <div className="mt-1 font-[family-name:var(--font-serif)] italic text-2xl font-bold text-[#FFF7E8]">
                {game.spokenAloud ? 'Spoken aloud in the room' : `“${game.clue}”`}
              </div>
            </div>

            {isStoryteller ? (
              <div className="glass-panel rounded-2xl p-5 text-center">
                <div className="text-emerald-300 font-bold text-sm">Your clue is live!</div>
                <p className="mt-1 text-xs text-white/70">
                  Waiting for everyone else to submit their decoy cards (
                  {game.readyPlayerIds.length}/{game.players.length - 1} ready).
                </p>
              </div>
            ) : hasSubmittedDecoys ? (
              <div className="glass-panel rounded-2xl p-5 text-center border-emerald-400/40">
                <div className="inline-flex items-center gap-1.5 text-emerald-300 font-bold text-base">
                  <Check className="w-5 h-5" />
                  Decoy Locked In!
                </div>
                <p className="mt-1 text-xs text-white/70">
                  Watch the TV for the big reveal ({game.readyPlayerIds.length}/
                  {game.players.length - 1} ready).
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-center text-[#FFE49B]/85 font-semibold">
                  Pick{' '}
                  {game.decoysRequiredPerPlayer > 1
                    ? `card ${submittedCount + 1} of ${game.decoysRequiredPerPlayer}`
                    : 'a decoy card'}{' '}
                  that matches the clue
                </p>
                <button
                  onClick={handleSubmitDecoy}
                  disabled={!selectedCardId}
                  className="w-full py-3.5 rounded-xl font-bold text-sm gold-button disabled:opacity-35 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  Submit Selected Decoy
                </button>
              </div>
            )}
          </div>
        )}

        {/* VOTING PHASE */}
        {game.phase === 'VOTING' && (
          <div className="space-y-4">
            <div className="glass-panel rounded-2xl p-4 text-center border-[#F5C451]/45">
              <div className="text-[11px] font-bold uppercase tracking-widest text-[#FFE49B]/75">
                {storyteller?.name}&apos;s Clue
              </div>
              <div className="mt-1 font-[family-name:var(--font-serif)] italic text-2xl font-bold text-[#FFF7E8]">
                {game.spokenAloud ? 'Spoken aloud in the room' : `“${game.clue}”`}
              </div>
            </div>

            {isStoryteller ? (
              <div className="glass-panel rounded-2xl p-6 text-center">
                <Crown className="w-8 h-8 text-[#F5C451] mx-auto mb-2" />
                <div className="font-bold text-base text-[#FFF7E8]">
                  Players are voting on your card!
                </div>
                <p className="mt-1 text-xs text-white/65">
                  Keep a poker face — {game.readyPlayerIds.length}/{game.players.length - 1} votes
                  cast.
                </p>
              </div>
            ) : hasVoted ? (
              <div className="glass-panel rounded-2xl p-6 text-center border-emerald-400/40">
                <div className="inline-flex items-center gap-1.5 text-emerald-300 font-bold text-base">
                  <Check className="w-5 h-5" />
                  Vote Locked In!
                </div>
                <p className="mt-1 text-xs text-white/70">
                  Look up at the TV for the reveal ({game.readyPlayerIds.length}/
                  {game.players.length - 1} voted).
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs text-center text-[#FFE49B] font-semibold">
                  Which card belongs to {storyteller?.name}?
                  {game.maxVotesPerPlayer > 1
                    ? ' (Pick 1 card for +1 bonus, or split across 2)'
                    : ''}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {game.tableCards.map((tc) => {
                    const isMine = priv?.ownTableSlotIndices.includes(tc.slotIndex) ?? false;
                    const isPicked = selectedVoteSlots.includes(tc.slotIndex);
                    return (
                      <div
                        key={tc.card.id}
                        onClick={() => !isMine && toggleVoteSlot(tc.slotIndex)}
                        className={`relative aspect-[2/3] rounded-2xl overflow-hidden border-2 transition-all ${
                          isMine
                            ? 'opacity-45 border-white/15 cursor-not-allowed'
                            : isPicked
                            ? 'border-[#F5C451] scale-[1.03] shadow-[0_0_24px_rgba(245,196,81,0.5)] cursor-pointer'
                            : 'border-white/15 cursor-pointer'
                        }`}
                      >
                        <img
                          src={tc.card.imageUrl}
                          alt={`Card ${tc.slotIndex + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 left-2 w-8 h-8 rounded-full bg-[#0B0D1D]/85 border-2 border-[#F5C451] flex items-center justify-center font-[family-name:var(--font-display)] text-sm font-extrabold text-[#FFE49B]">
                          {tc.slotIndex + 1}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomCard(tc.card);
                          }}
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/65 flex items-center justify-center text-white/90"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                        {isMine && (
                          <div className="absolute inset-x-0 bottom-0 py-1.5 bg-black/80 text-center text-[11px] font-bold uppercase tracking-wider text-white/80">
                            Your Card
                          </div>
                        )}
                        {isPicked && !isMine && (
                          <div className="absolute inset-x-0 bottom-0 py-1.5 bg-[#F5C451] text-[#141026] text-center text-xs font-extrabold uppercase tracking-wider">
                            Selected ✓
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <button
                  onClick={handleSubmitVote}
                  disabled={selectedVoteSlots.length === 0}
                  className="w-full py-4 rounded-2xl font-bold text-base gold-button disabled:opacity-35 cursor-pointer"
                >
                  Confirm Vote ({selectedVoteSlots.map((s) => `#${s + 1}`).join(', ') || 'None'})
                </button>
              </>
            )}
          </div>
        )}

        {/* REVEAL SCORING SUMMARY ON PHONE */}
        {game.phase === 'REVEAL_SCORING' && myDelta && (
          <div className="glass-panel rounded-3xl p-6 text-center space-y-3 border-[#F5C451]/45">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-[#FFE49B]/80">
              Round {game.roundNumber} Results
            </div>
            <div className="font-[family-name:var(--font-display)] text-5xl font-extrabold gold-text">
              +{myDelta.totalDelta} pts
            </div>
            <div className="flex flex-wrap justify-center gap-2 text-xs">
              {myDelta.storytellerPoints > 0 && (
                <span className="px-3 py-1 rounded-full bg-[#F5C451]/20 text-[#FFE49B] font-bold">
                  Storyteller +{myDelta.storytellerPoints}
                </span>
              )}
              {myDelta.correctGuessPoints > 0 && (
                <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-300 font-bold">
                  Correct Guess +{myDelta.correctGuessPoints}
                </span>
              )}
              {myDelta.odysseySingleVoteBonus > 0 && (
                <span className="px-3 py-1 rounded-full bg-cyan-400/20 text-cyan-200 font-bold">
                  Single-Vote Bonus +{myDelta.odysseySingleVoteBonus}
                </span>
              )}
              {myDelta.allOrNoneCompensation > 0 && (
                <span className="px-3 py-1 rounded-full bg-indigo-400/25 text-indigo-200 font-bold">
                  All/None Bonus +{myDelta.allOrNoneCompensation}
                </span>
              )}
              {myDelta.decoyBonusPoints > 0 && (
                <span className="px-3 py-1 rounded-full bg-[#FF5D9E]/25 text-[#FFB3D1] font-bold">
                  Fooled Others +{myDelta.decoyBonusPoints}
                </span>
              )}
              {myDelta.totalDelta === 0 && (
                <span className="px-3 py-1 rounded-full bg-white/10 text-white/65">
                  No points this round — get &apos;em next time!
                </span>
              )}
            </div>
            <p className="text-xs text-white/60 pt-1">
              Look at the TV for full breakdown. Waiting for host to start the next round...
            </p>
          </div>
        )}

        {/* GAME OVER ON PHONE */}
        {game.phase === 'GAME_OVER' && (
          <div className="glass-panel rounded-3xl p-7 text-center space-y-4 border-[#F5C451]/50">
            <Trophy className="w-12 h-12 text-[#FFE49B] mx-auto" />
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold gold-text">
              {game.winnerIds.includes(playerId) ? 'You Won! 🎉' : 'Celebration Complete!'}
            </h2>
            <p className="text-sm text-white/75">
              Final Score: <strong className="text-[#FFE49B]">{me?.score ?? 0} points</strong>
            </p>
          </div>
        )}

        {/* PRIVATE HAND GRID (shown during Clue & Decoy phases) */}
        {(game.phase === 'STORYTELLER_CLUE' || game.phase === 'DECOY_SUBMISSION') &&
          myHand.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#FFE49B]/80">
                  Your Secret Hand ({myHand.length})
                </span>
                <span className="text-[11px] text-white/50">Tap 🔍 to zoom</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {myHand.map((card) => {
                  const canSelect =
                    (game.phase === 'STORYTELLER_CLUE' && isStoryteller) ||
                    (game.phase === 'DECOY_SUBMISSION' && !isStoryteller && !hasSubmittedDecoys);
                  const isSelected = selectedCardId === card.id;

                  return (
                    <motion.div
                      key={card.id}
                      layout
                      whileTap={{ scale: 0.97 }}
                      onClick={() => canSelect && setSelectedCardId(card.id)}
                      className={`relative aspect-[2/3] rounded-2xl overflow-hidden border-2 transition-all ${
                        isSelected
                          ? 'border-[#F5C451] scale-[1.02] shadow-[0_0_24px_rgba(245,196,81,0.5)]'
                          : 'border-white/15'
                      } ${canSelect ? 'cursor-pointer' : ''}`}
                    >
                      <img
                        src={card.imageUrl}
                        alt="Card in hand"
                        loading="eager"
                        decoding="async"
                        className="w-full h-full object-cover bg-[#1C1742]"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setZoomCard(card);
                        }}
                        className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/65 backdrop-blur-sm flex items-center justify-center text-white/95"
                        title="Inspect artwork"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                      {isSelected && (
                        <div className="absolute inset-x-0 bottom-0 py-1.5 bg-[#F5C451] text-[#141026] text-center text-xs font-extrabold uppercase tracking-wider">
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

      {/* Fullscreen Card Zoom Modal */}
      <AnimatePresence>
        {zoomCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-5"
            onClick={() => setZoomCard(null)}
          >
            <button
              onClick={() => setZoomCard(null)}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/15 flex items-center justify-center text-white"
            >
              <X className="w-6 h-6" />
            </button>
            <motion.img
              initial={{ scale: 0.88 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.88 }}
              src={zoomCard.imageUrl}
              alt="Zoomed card artwork"
              className="max-h-[82vh] max-w-full aspect-[2/3] object-contain rounded-3xl card-frame-storyteller"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
