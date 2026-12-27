import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AVATARS, Player, ScoreDelta } from '@dixit-2027/shared';
import { Crown, Trophy } from 'lucide-react';
import { sound } from '../lib/sound';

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
 * Generates a cheerful 3-row winding S-curve board path (0..30)
 * inspired by the classic Dixit stepping-stone meadow track.
 */
function buildTrackPoints(maxSpace: number): Point[] {
  const pts: Point[] = [];
  const total = Math.max(10, maxSpace);
  const row1Count = 11; // 0..10 (left -> right)
  const row2Count = 10; // 11..20 (right -> left)
  const row3Count = Math.max(1, total + 1 - row1Count - row2Count); // 21..30 (left -> right)

  const xLeft = 5.5;
  const xRight = 94.5;
  const yRows = [21, 52, 83];

  for (let i = 0; i < row1Count && pts.length <= total; i++) {
    const t = i / (row1Count - 1);
    const wave = Math.sin(t * Math.PI * 2) * 2.2;
    pts.push({ x: xLeft + t * (xRight - xLeft), y: yRows[0] + wave });
  }
  for (let i = 0; i < row2Count && pts.length <= total; i++) {
    const t = i / (row2Count - 1);
    const wave = Math.sin(t * Math.PI * 2) * 2.2;
    pts.push({ x: xRight - t * (xRight - xLeft), y: yRows[1] - wave });
  }
  for (let i = 0; i < row3Count && pts.length <= total; i++) {
    const t = row3Count === 1 ? 1 : i / (row3Count - 1);
    const wave = Math.sin(t * Math.PI * 2) * 2.2;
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

  // Step-by-step animated positions for each player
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
    // If deltas are provided (end-of-turn reveal), start from prevScore and hop step-by-step!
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
      }, 650 + (step - 1) * 380);
      timers.push(timer);
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [players, deltas, roundKey]);

  // Build smooth SVG polyline path connecting all stones
  const svgPath = useMemo(() => {
    if (points.length === 0) return '';
    return points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x * 10} ${pt.y * 3.4}`)
      .join(' ');
  }, [points]);

  // Group players by their current displayed stone so stacked pawns fan out neatly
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
    <div className="glass-panel rounded-3xl p-5 lg:p-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <Crown className="w-6 h-6 text-[#F58F29]" />
          <span className="font-[family-name:var(--font-display)] text-xl lg:text-2xl font-bold text-[#2B2142]">
            Journey to {targetScore}
          </span>
        </div>

        {/* Compact Scoreboard Legend Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {[...players]
            .sort((a, b) => b.score - a.score)
            .map((p) => {
              const delta = deltas?.[p.id]?.totalDelta ?? 0;
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border-2 text-sm font-bold shadow-xs"
                  style={{ borderColor: p.color }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="max-w-[90px] truncate text-[#2B2142]">{p.name}</span>
                  <span className="text-[#E87A24] font-extrabold tabular-nums">{p.score}</span>
                  {delta > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-xs font-extrabold">
                      +{delta}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {/* Winding Dixit Meadow Board Track */}
      <div className="relative w-full h-[250px] sm:h-[290px] lg:h-[320px] rounded-2xl bg-gradient-to-br from-[#FFF9EB] via-[#F2FBF6] to-[#F5F0FF] border-2 border-[#F5A623]/25 overflow-hidden select-none">
        {/* Winding Ribbon Path */}
        <svg
          viewBox="0 0 1000 340"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <path
            d={svgPath}
            fill="none"
            stroke="#FDE6B8"
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={svgPath}
            fill="none"
            stroke="#F5A623"
            strokeOpacity="0.45"
            strokeWidth="4"
            strokeDasharray="10 10"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Stepping Stones 0..30 */}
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
                className={`rounded-full flex items-center justify-center font-[family-name:var(--font-display)] font-bold shadow-sm border-2 transition-transform ${
                  isFinish
                    ? 'w-11 h-11 bg-gradient-to-br from-[#FFD54F] to-[#F58F29] border-white text-white text-sm shadow-md'
                    : isStart
                    ? 'w-11 h-11 bg-[#20B89E] border-white text-white text-[10px] tracking-wider'
                    : isMilestone
                    ? 'w-9 h-9 bg-[#FFF3D1] border-[#F5A623] text-[#C86B11] text-sm'
                    : 'w-7 h-7 bg-white/95 border-[#E2D4F0] text-[#6B5B8A] text-xs'
                }`}
              >
                {isFinish ? (
                  <Trophy className="w-5 h-5" />
                ) : isStart ? (
                  'START'
                ) : (
                  space
                )}
              </div>
            </div>
          );
        })}

        {/* Animated Little Character Pawns (Selfie Heads!) */}
        {players.map((player) => {
          const space = Math.min(maxSpace, Math.max(0, displayScores[player.id] ?? player.score));
          const pt = points[space] ?? points[0];
          const group = spaceGroups.get(space) ?? [player];
          const idxInGroup = group.findIndex((p) => p.id === player.id);
          const spread = group.length > 1 ? (idxInGroup - (group.length - 1) / 2) * 2.2 : 0;
          const isHopping = hoppingIds.has(player.id);
          const isST = player.id === storytellerId;
          const fallback = AVATARS.find((a) => a.id === player.avatarId) ?? AVATARS[0];
          const initial = (player.name || '?').trim().charAt(0).toUpperCase();

          return (
            <motion.div
              key={player.id}
              animate={{
                left: `${Math.min(97, Math.max(3, pt.x + spread))}%`,
                top: `${pt.y}%`,
                y: isHopping ? [0, -24, 0] : 0,
                scale: isHopping ? [1, 1.18, 1] : 1,
              }}
              transition={{
                left: { type: 'spring', stiffness: 180, damping: 20 },
                top: { type: 'spring', stiffness: 180, damping: 20 },
                y: { duration: 0.32, ease: 'easeOut' },
                scale: { duration: 0.32 },
              }}
              style={{ zIndex: 20 + space + idxInGroup }}
              className="absolute -translate-x-1/2 -translate-y-[82%] flex flex-col items-center pointer-events-none"
            >
              {/* Little Storyteller Crown on Pawn */}
              {isST && (
                <Crown className="w-4 h-4 text-[#F58F29] fill-[#FFD54F] -mb-1 drop-shadow" />
              )}

              {/* Circular Selfie Head */}
              <div
                className="relative z-10 w-11 h-11 lg:w-12 lg:h-12 rounded-full overflow-hidden border-[3px] border-white shadow-md flex items-center justify-center font-extrabold text-sm"
                style={{
                  backgroundColor: player.color,
                  boxShadow: `0 4px 12px rgba(43,33,66,0.28), 0 0 0 2.5px ${player.color}`,
                }}
              >
                {player.avatarImage ? (
                  <img
                    src={player.avatarImage}
                    alt={player.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-white drop-shadow-sm">
                    {initial || fallback.emoji}
                  </span>
                )}
              </div>

              {/* Cute Little Board-Game Character Body */}
              <svg
                viewBox="0 0 36 22"
                className="w-8 h-5 -mt-1.5 drop-shadow-sm"
                aria-hidden="true"
              >
                <path
                  d="M8 2 C8 2 18 0 28 2 L32 16 C32 19 26 21 18 21 C10 21 4 19 4 16 Z"
                  fill={player.color}
                  stroke="#FFFFFF"
                  strokeWidth="2.2"
                />
              </svg>

              {/* Tiny Name Pill */}
              <span className="mt-0.5 px-2 py-0.5 rounded-full bg-white/95 border border-[#2B2142]/15 text-[10px] font-extrabold text-[#2B2142] shadow-xs max-w-[78px] truncate">
                {player.name}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
