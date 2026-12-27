import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Tv, Smartphone, ArrowRight, BookOpen, X } from 'lucide-react';
import { SparkleBackdrop } from '../components/SparkleBackdrop';
import { DixitLogo } from '../components/DixitLogo';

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
        transition={{ duration: 0.5 }}
        className="relative z-10 w-full max-w-3xl text-center"
      >
        <div className="flex justify-center mb-4">
          <DixitLogo size="lg" />
        </div>

        <p className="mt-3 text-lg sm:text-xl text-[#5D4E7A] max-w-xl mx-auto leading-relaxed font-medium">
          Gather around the living room TV for a joyful storytelling party! Friends scan the QR
          code, snap a fun selfie, and play right from their phones.
        </p>

        <div className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
          {/* Host on TV */}
          <div className="glass-panel rounded-3xl p-7 flex flex-col justify-between hover:border-[#F5A623]/60 transition-colors">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-[#FFF1D6] border-2 border-[#F5A623]/40 flex items-center justify-center mb-5">
                <Tv className="w-7 h-7 text-[#E87A24]" />
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2B2142]">
                Host on TV
              </h2>
              <p className="mt-2 text-sm text-[#5D4E7A] leading-relaxed">
                Open on your living room TV or laptop. Displays a big Wi-Fi QR code and the
                animated 30-step storytelling board.
              </p>
            </div>
            <button
              onClick={() => navigate('/host')}
              className="mt-6 w-full py-4 px-5 rounded-2xl font-bold text-lg gold-button flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
            >
              Open TV Table
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          {/* Join on Phone */}
          <div className="glass-panel rounded-3xl p-7 flex flex-col justify-between hover:border-[#FF6B8B]/50 transition-colors">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-[#FFE8EE] border-2 border-[#FF6B8B]/40 flex items-center justify-center mb-5">
                <Smartphone className="w-7 h-7 text-[#E84D7A]" />
              </div>
              <h2 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#2B2142]">
                Join on Phone
              </h2>
              <p className="mt-2 text-sm text-[#5D4E7A] leading-relaxed">
                Enter the 4-letter room code shown on the TV, or simply point your phone camera at
                the TV QR code.
              </p>
            </div>

            <form onSubmit={handleJoin} className="mt-6 flex gap-2.5">
              <input
                type="text"
                maxLength={6}
                placeholder="CODE"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                className="flex-1 min-w-0 px-4 py-3.5 rounded-2xl bg-[#FFF9EE] border-2 border-[#E7D8C0] text-center font-[family-name:var(--font-display)] text-xl font-bold tracking-[0.22em] uppercase text-[#2B2142] placeholder:text-[#B6A7C9] focus:outline-none focus:border-[#F5A623]"
              />
              <button
                type="submit"
                disabled={roomCode.trim().length < 3}
                className="px-6 py-3.5 rounded-2xl font-bold text-base bg-[#FF6B8B] hover:bg-[#f25578] disabled:opacity-40 text-white cursor-pointer transition-all active:scale-[0.98] shadow-md"
              >
                Join
              </button>
            </form>
          </div>
        </div>

        <button
          onClick={() => setShowRules(true)}
          className="mt-8 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/80 hover:bg-white border border-[#E7D8C0] text-sm font-bold text-[#5D4E7A] cursor-pointer transition-colors shadow-xs"
        >
          <BookOpen className="w-4 h-4 text-[#E87A24]" />
          How to Play Dixit
        </button>
      </motion.div>

      {/* Quick Rules Modal */}
      {showRules && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2142]/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRules(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 text-left relative max-h-[85vh] overflow-y-auto shadow-2xl border-2 border-[#F5A623]/30"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setShowRules(false)}
              className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#FFF4E4] hover:bg-[#FFE4BD] flex items-center justify-center cursor-pointer text-[#2B2142]"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold gold-text mb-4">
              How to Play Dixit 2027
            </h3>
            <ol className="space-y-3 text-sm text-[#4A3D66] leading-relaxed list-decimal list-inside">
              <li>
                <strong>The Clue:</strong> Each round, one player is the <em>Storyteller</em>. Pick
                a card on your phone and give a word, phrase, lyric, or story inspired by it.
              </li>
              <li>
                <strong>The Decoys:</strong> Everyone else secretly chooses a card from their hand
                that best matches the clue.
              </li>
              <li>
                <strong>Reveal &amp; Vote:</strong> All cards are shuffled on the TV. Everyone
                except the Storyteller votes for the Storyteller&apos;s card (never your own!).
              </li>
              <li>
                <strong>Scoring:</strong>
                <ul className="mt-1.5 ml-5 list-disc space-y-1 text-[#5D4E7A]">
                  <li>
                    <strong>Some</strong> guess right: Storyteller &amp; correct guessers hop{' '}
                    <strong>+3 steps</strong>!
                  </li>
                  <li>
                    <strong>Everyone</strong> or <strong>nobody</strong> guesses right: Storyteller
                    stays put (0), everyone else hops <strong>+2 steps</strong>.
                  </li>
                  <li>
                    <strong>Decoy Bonus:</strong> +1 extra step for each friend fooled by your card
                    (max +3).
                  </li>
                </ul>
              </li>
              <li>
                <strong>Winning:</strong> First character to reach space <strong>30</strong> wins!
              </li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
