import React from 'react';
import { motion } from 'framer-motion';
import { AVATARS, Player, ScoreDelta } from '@dixit-2027/shared';
import { Crown } from 'lucide-react';

interface ScoreTrackProps {
  players: Player[];
  targetScore: number;
  deltas?: Record<string, ScoreDelta>;
  storytellerId?: string | null;
}

export const ScoreTrack: React.FC<ScoreTrackProps> = ({
  players,
  targetScore,
  deltas,
  storytellerId,
}) => {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  const topScore = sorted[0]?.score ?? 0;

  return (
    <div className="glass-panel rounded-3xl p-5 lg:p-6 w-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <Crown className="w-6 h-6 text-[#F5C451]" />
          <span className="text-base lg:text-lg font-bold uppercase tracking-[0.18em] text-[#FFE49B]">
            Celebration Track
          </span>
        </div>
        <span className="text-base lg:text-lg font-semibold text-[#FFF7E8]/70">
          First to <strong className="text-[#FFE49B]">{targetScore}</strong> pts wins
        </span>
      </div>

      <div className="space-y-3.5">
        {sorted.map((player) => {
          const avatar = AVATARS.find((a) => a.id === player.avatarId) ?? AVATARS[0];
          const pct = Math.min(100, Math.round((player.score / targetScore) * 100));
          const delta = deltas?.[player.id]?.totalDelta ?? 0;
          const isLeader = topScore > 0 && player.score === topScore;
          const isStoryteller = player.id === storytellerId;

          return (
            <div key={player.id} className="flex items-center gap-4">
              <div className="w-48 lg:w-56 shrink-0 flex items-center gap-3 truncate">
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0 border-2"
                  style={{
                    backgroundColor: `${player.color}22`,
                    borderColor: `${player.color}99`,
                  }}
                >
                  {avatar.emoji}
                </span>
                <span className="text-lg lg:text-xl font-bold truncate text-[#FFF7E8]">
                  {player.name}
                </span>
                {isStoryteller && (
                  <span className="text-xs px-2 py-0.5 rounded-md bg-[#F5C451]/25 text-[#FFE49B] font-extrabold">
                    ST
                  </span>
                )}
              </div>

              <div className="relative flex-1 h-6 rounded-full bg-white/10 overflow-hidden border border-white/15">
                <motion.div
                  className="h-full rounded-full relative"
                  initial={false}
                  animate={{ width: `${Math.max(4, pct)}%` }}
                  transition={{ type: 'spring', stiffness: 75, damping: 16 }}
                  style={{
                    background: `linear-gradient(90deg, ${player.color}99 0%, ${player.color} 100%)`,
                    boxShadow: `0 0 18px ${player.color}88`,
                  }}
                />
              </div>

              <div className="w-28 shrink-0 flex items-center justify-end gap-2">
                {delta > 0 && (
                  <motion.span
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="px-2.5 py-0.5 rounded-full bg-emerald-400/25 text-emerald-300 text-base font-extrabold"
                  >
                    +{delta}
                  </motion.span>
                )}
                <span
                  className={`text-xl lg:text-2xl font-extrabold tabular-nums ${
                    isLeader ? 'text-[#FFE49B]' : 'text-[#FFF7E8]/95'
                  }`}
                >
                  {player.score}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
