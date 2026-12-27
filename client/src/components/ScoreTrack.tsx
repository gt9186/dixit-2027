import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Player, ScoreDelta } from '@dixit-2027/shared';
import { Crown, Trophy } from 'lucide-react';
import { sound } from '../lib/sound';
import { CartoonHead } from './CartoonHead';
import { PlayerAvatar } from './PlayerAvatar';

interface ScoreTrackProps {
  players: Player[];
  targetScore: number;
  deltas?: Record<string, ScoreDelta>;
  storytellerId?: string | null;
  roundKey?: number;
}

interface Point {
  x: number; // percentage 0..100
  y: number; // percentage 0..100
}

/**
 * Generates a spacious 3-row winding S-curve board path (0..30)
 * sized for comfortable living-room TV viewing.
 */
function buildTrackPoints(maxSpace: number): Point[] {
  const pts: Point[] = [];
  const total = Math.max(10, maxSpace);
  const row1Count = 11; // 0..10 (left -> right)
  const row2Count = 10; // 11..20 (right -> left)
  const row3Count = Math.max(1, total + 1 - row1Count - row2Count); // 21..30 (left -> right)

  const xLeft = 6;
  const xRight = 94;
  const yRows = [22, 54, 85];

  for (let i = 0; i < row1Count && pts.length <= total; i++) {
    const t = i / (row1Count - 1);
    const wave = Math.sin(t * Math.PI * 2) * 2.0;
    pts.push({ x: xLeft + t * (xRight - xLeft), y: yRows[0] + wave });
  }
  for (let i = 0; i < row2Count && pts.length <= total; i++) {
    const t = i / (row2Count - 1);
    const wave = Math.sin(t * Math.PI * 2) * 2.0;
    pts.push({ x: xRight - t * (xRight - xLeft), y: yRows[1] - wave });
  }
  for (let i = 0; i < row3Count && pts.length <= total; i++) {
    const t = row3Count === 1 ? 1 : i / (row3Count - 1);
    const wave = Math.sin(t * Math.PI * 2) * 2.0;
    pts.push({ x: xLeft + t * (xRight - xLeft), y: yRows[2] + wave });
  }
  return pts;
}

export const ScoreTrack: React.FC<ScoreTrackProps> = ({
  players,
  targetScore,
  deltas,
  storytellerId,
  roundKey = 0,
}) => {
  const maxSpace = Math.max(30, targetScore);
  const points = useMemo(() => buildTrackPoints(maxSpace), [maxSpace]);

  const [displayScores, setDisplayScores] = useState<Record<string, number>>(() => {
    const init: Record<string, number> = {};
    for (const p of players) {
      const delta = deltas?.[p.id]?.totalDelta ?? 0;
      init[p.id] = Math.max(0, p.score - delta);
    }
    return init;
  });

  const [hoppingIds, setHoppingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const hasDeltas = deltas && Object.values(deltas).some((d) => d.totalDelta > 0);
    if (!hasDeltas) {
      const exact: Record<string, number> = {};
      for (const p of players) exact[p.id] = p.score;
      setDisplayScores(exact);
      setHoppingIds(new Set());
      return;
    }

    const current: Record<string, number> = {};
    let maxSteps = 0;
    for (const p of players) {
      const d = deltas[p.id]?.totalDelta ?? 0;
      current[p.id] = Math.max(0, p.score - d);
      if (d > maxSteps) maxSteps = d;
    }
    setDisplayScores({ ...current });

    const timers: number[] = [];
    for (let step = 1; step <= maxSteps; step++) {
      const timer = window.setTimeout(() => {
        const movers = new Set<string>();
        for (const p of players) {
          if (current[p.id] < p.score) {
            current[p.id] += 1;
            movers.add(p.id);
          }
        }
        setDisplayScores({ ...current });
        setHoppingIds(movers);
        if (movers.size > 0) {
          sound.playHop(step - 1);
        }
        if (step === maxSteps) {
          const clearT = window.setTimeout(() => setHoppingIds(new Set()), 420);
          timers.push(clearT);
        }
      }, 650 + (step - 1) * 420);
      timers.push(timer);
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [players, deltas, roundKey]);

  const svgPath = useMemo(() => {
    if (points.length === 0) return '';
    return points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x * 10} ${pt.y * 5.2}`)
      .join(' ');
  }, [points]);

  const spaceGroups = useMemo(() => {
    const groups = new Map<number, Player[]>();
    for (const p of players) {
      const space = Math.min(maxSpace, Math.max(0, displayScores[p.id] ?? p.score));
      const list = groups.get(space) ?? [];
      list.push(p);
      groups.set(space, list);
    }
    return groups;
  }, [players, displayScores, maxSpace]);

  return (
    <div className="glass-panel rounded-3xl p-6 lg:p-8 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <Crown className="w-9 h-9 text-[#F58F29] fill-[#FFD54F]" />
          <span className="font-[family-name:var(--font-display)] text-3xl lg:text-4xl font-bold text-[#2B2142]">
            Journey to {targetScore}
          </span>
        </div>

        {/* Large Living-Room Scoreboard Pills */}
        <div className="flex flex-wrap items-center gap-3">
          {[...players]
            .sort((a, b) => b.score - a.score)
            .map((p) => {
              const delta = deltas?.[p.id]?.totalDelta ?? 0;
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-white border-[3px] shadow-sm"
                  style={{ borderColor: p.color }}
                >
                  <PlayerAvatar player={p} size="sm" />
                  <span className="text-xl lg:text-2xl font-extrabold max-w-[140px] truncate text-[#2B2142]">
                    {p.name}
                  </span>
                  <span className="text-2xl lg:text-3xl text-[#E87A24] font-extrabold tabular-nums">
                    {p.score}
                  </span>
                  {delta > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500 text-white text-lg font-extrabold">
                      +{delta}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* GIANT Winding Dixit Meadow Board Track */}
      <div className="relative w-full h-[460px] lg:h-[540px] xl:h-[600px] rounded-3xl bg-gradient-to-br from-[#FFF9EB] via-[#EFFCF4] to-[#F3EDFF] border-4 border-[#F5A623]/30 overflow-hidden select-none shadow-inner">
        {/* Winding Ribbon Path */}
        <svg
          viewBox="0 0 1000 520"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d={svgPath}
            fill="none"
            stroke="#FDE2A8"
            strokeWidth="36"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={svgPath}
            fill="none"
            stroke="#F5A623"
            strokeOpacity="0.55"
            strokeWidth="6"
            strokeDasharray="14 14"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* HUGE Stepping Stones 0..30 with 3-4x Larger Fonts */}
        {points.map((pt, space) => {
          const isStart = space === 0;
          const isFinish = space === maxSpace;
          const isMilestone = space > 0 && space < maxSpace && space % 5 === 0;

          return (
            <div
              key={space}
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            >
              <div
                className={`rounded-full flex items-center justify-center font-[family-name:var(--font-display)] font-bold shadow-md border-[3px] ${
                  isFinish
                    ? 'w-20 h-20 bg-gradient-to-br from-[#FFD54F] to-[#F58F29] border-white text-white shadow-lg'
                    : isStart
                    ? 'w-20 h-20 bg-[#20B89E] border-white text-white text-lg tracking-wider'
                    : isMilestone
                    ? 'w-16 h-16 bg-[#FFF1C9] border-[#F5A623] text-[#C86B11] text-3xl'
                    : 'w-14 h-14 bg-white border-[#DDD0EE] text-[#4A3D66] text-2xl'
                }`}
              >
                {isFinish ? (
                  <Trophy className="w-10 h-10" />
                ) : isStart ? (
                  'START'
                ) : (
                  space
                )}
              </div>
            </div>
          );
        })}

        {/* Animated Cartoon Characters with DOUBLE-SIZE Selfie Heads */}
        {players.map((player) => {
          const space = Math.min(maxSpace, Math.max(0, displayScores[player.id] ?? player.score));
          const pt = points[space] ?? points[0];
          const group = spaceGroups.get(space) ?? [player];
          const idxInGroup = group.findIndex((p) => p.id === player.id);
          const spread = group.length > 1 ? (idxInGroup - (group.length - 1) / 2) * 3.6 : 0;
          const isHopping = hoppingIds.has(player.id);
          const isST = player.id === storytellerId;

          return (
            <motion.div
              key={player.id}
              animate={{
                left: `${Math.min(95, Math.max(5, pt.x + spread))}%`,
                top: `${pt.y}%`,
                y: isHopping ? [0, -34, 0] : 0,
                scale: isHopping ? [1, 1.15, 1] : 1,
              }}
              transition={{
                left: { type: 'spring', stiffness: 170, damping: 19 },
                top: { type: 'spring', stiffness: 170, damping: 19 },
                y: { duration: 0.36, ease: 'easeOut' },
                scale: { duration: 0.36 },
              }}
              style={{ zIndex: 20 + space + idxInGroup }}
              className="absolute -translate-x-1/2 -translate-y-[82%] flex flex-col items-center pointer-events-none"
            >
              {isST && (
                <Crown className="w-7 h-7 text-[#F58F29] fill-[#FFD54F] -mb-2 relative z-20 drop-shadow" />
              )}

              {/* DOUBLE-SIZE Circular Selfie Head (or Cartoon Head by Name Gender) */}
              <div
                className="relative z-10 w-20 h-20 lg:w-24 lg:h-24 rounded-full overflow-hidden border-4 border-white shadow-xl flex items-center justify-center"
                style={{
                  backgroundColor: player.color,
                  boxShadow: `0 6px 18px rgba(43,33,66,0.34), 0 0 0 3.5px ${player.color}`,
                }}
              >
                {player.avatarImage ? (
                  <img
                    src={player.avatarImage}
                    alt={player.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <CartoonHead name={player.name} accentColor={player.color} />
                )}
              </div>

              {/* Cute Simple Cartoon Body with Arms & Little Shoes */}
              <svg
                viewBox="0 0 64 42"
                className="w-16 h-11 -mt-2.5 drop-shadow-md"
                aria-hidden="true"
              >
                {/* Little joyful arms */}
                <path
                  d="M16 12 Q6 16 8 24"
                  fill="none"
                  stroke={player.color}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <path
                  d="M48 12 Q58 16 56 24"
                  fill="none"
                  stroke={player.color}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                {/* Little shoes */}
                <ellipse cx="23" cy="36" rx="7" ry="4.5" fill="#2B2142" />
                <ellipse cx="41" cy="36" rx="7" ry="4.5" fill="#2B2142" />
                {/* Cute tunic/body */}
                <path
                  d="M18 6 C24 3 40 3 46 6 L51 29 C51 33 43 35 32 35 C21 35 13 33 13 29 Z"
                  fill={player.color}
                  stroke="#FFFFFF"
                  strokeWidth="2.8"
                />
                {/* Cute collar highlight */}
                <path
                  d="M25 6 Q32 12 39 6"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>

              {/* Large Clear Name Pill */}
              <span className="mt-0.5 px-3 py-0.5 rounded-full bg-white/95 border-2 border-[#2B2142]/20 text-base lg:text-lg font-extrabold text-[#2B2142] shadow-sm max-w-[130px] truncate">
                {player.name}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
