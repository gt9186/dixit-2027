import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Tv, Smartphone, Sparkles, ArrowRight, BookOpen, X } from 'lucide-react';
import { SparkleBackdrop } from '../components/SparkleBackdrop';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [showRules, setShowRules] = useState(false);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomCode.trim().toUpperCase();
    if (cleaned.length >= 3) {
      navigate(`/play/${cleaned}`);
    }
  };

  return (
    <div className="min-h-screen festive-bg relative flex flex-col items-center justify-center px-5 py-10 overflow-hidden">
      <SparkleBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="relative z-10 w-full max-w-3xl text-center"
      >
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F5C451]/12 border border-[#F5C451]/35 text-[#FFE49B] text-xs font-bold uppercase tracking-[0.22em] mb-5">
          <Sparkles className="w-3.5 h-3.5" />
          Living Room Party Edition
        </div>

        <h1 className="font-[family-name:var(--font-display)] text-5xl sm:text-7xl font-extrabold tracking-wider gold-text drop-shadow-[0_6px_28px_rgba(245,196,81,0.28)]">
          DIXIT 2027
        </h1>
        <p className="mt-4 text-base sm:text-lg text-[#FFF7E8]/75 max-w-xl mx-auto leading-relaxed">
          Turn your living room TV into a dreamy storytelling table. Friends scan a QR code and
          play their private hand right from their phones.
        </p>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
          {/* Host on TV */}
          <div className="glass-panel rounded-3xl p-7 flex flex-col justify-between hover:border-[#F5C451]/50 transition-colors">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#F5C451]/15 border border-[#F5C451]/40 flex items-center justify-center mb-5">
                <Tv className="w-6 h-6 text-[#FFE49B]" />
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#FFF7E8]">
                Host on TV
              </h2>
              <p className="mt-2 text-sm text-[#FFF7E8]/68 leading-relaxed">
                Open this on your living room TV or laptop. Generates a Wi-Fi QR code so friends
                can join in seconds.
              </p>
            </div>
            <button
              onClick={() => navigate('/host')}
              className="mt-6 w-full py-3.5 px-5 rounded-2xl font-bold text-base gold-button flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
            >
              Start Party Table
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Join on Phone */}
          <div className="glass-panel rounded-3xl p-7 flex flex-col justify-between hover:border-[#FF5D9E]/45 transition-colors">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-[#FF5D9E]/15 border border-[#FF5D9E]/40 flex items-center justify-center mb-5">
                <Smartphone className="w-6 h-6 text-[#FF9BC3]" />
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#FFF7E8]">
                Join on Phone
              </h2>
              <p className="mt-2 text-sm text-[#FFF7E8]/68 leading-relaxed">
                Already have a room code from the TV? Enter it below or simply scan the QR code
                with your phone camera.
              </p>
            </div>

            <form onSubmit={handleJoin} className="mt-6 flex gap-2.5">
              <input
                type="text"
                maxLength={6}
                placeholder="CODE"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="flex-1 min-w-0 px-4 py-3.5 rounded-2xl bg-white/8 border border-white/15 text-center font-[family-name:var(--font-display)] text-lg font-bold tracking-[0.25em] uppercase text-[#FFF7E8] placeholder:text-white/30 focus:outline-none focus:border-[#F5C451]"
              />
              <button
                type="submit"
                disabled={roomCode.trim().length < 3}
                className="px-5 py-3.5 rounded-2xl font-bold bg-[#FF5D9E] hover:bg-[#ff72ab] disabled:opacity-40 text-white cursor-pointer transition-all active:scale-[0.98]"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        <button
          onClick={() => setShowRules(true)}
          className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#FFE49B]/80 hover:text-[#FFE49B] cursor-pointer transition-colors"
        >
          <BookOpen className="w-4 h-4" />
          How to Play Dixit
        </button>
      </motion.div>

      {/* Quick Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="glass-panel rounded-3xl max-w-lg w-full p-6 sm:p-8 text-left relative max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowRules(false)}
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-text mb-4">
              How to Play Dixit 2027
            </h3>
            <ol className="space-y-3 text-sm text-[#FFF7E8]/85 leading-relaxed list-decimal list-inside">
              <li>
                <strong>The Clue:</strong> Each round, one player is the <em>Storyteller</em>. Pick
                a card on your phone and give a word, phrase, song lyric, or story inspired by it.
              </li>
              <li>
                <strong>The Decoys:</strong> Everyone else secretly chooses a card from their own
                hand that best matches the Storyteller&apos;s clue.
              </li>
              <li>
                <strong>The Reveal &amp; Vote:</strong> All cards are shuffled on the TV. Everyone
                except the Storyteller secretly votes for which card belongs to the Storyteller (no
                voting for your own!).
              </li>
              <li>
                <strong>The Goldilocks Scoring:</strong>
                <ul className="mt-1.5 ml-5 list-disc space-y-1 text-[#FFF7E8]/75">
                  <li>
                    If <strong>some</strong> (not all, not none) guess right: Storyteller &amp;
                    correct guessers get <strong>+3 pts</strong>.
                  </li>
                  <li>
                    If <strong>everyone</strong> or <strong>no one</strong> guesses right:
                    Storyteller gets <strong>0</strong>, everyone else gets <strong>+2 pts</strong>.
                  </li>
                  <li>
                    <strong>Decoy Bonus:</strong> +1 pt for every player who voted for your decoy
                    card (max +3).
                  </li>
                </ul>
              </li>
              <li>
                <strong>Winning:</strong> First player to reach <strong>30 points</strong> wins the
                celebration!
              </li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
