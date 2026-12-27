import React from 'react';
import { Sparkles } from 'lucide-react';

interface CardBackProps {
  className?: string;
  label?: string;
}

export const CardBack: React.FC<CardBackProps> = ({ className = '', label }) => {
  return (
    <div
      className={`relative aspect-[2/3] rounded-2xl overflow-hidden select-none border border-[#F5C451]/45 bg-gradient-to-br from-[#1C1742] via-[#13102E] to-[#1F1538] shadow-2xl ${className}`}
    >
      {/* Ornate inner golden frame */}
      <div className="absolute inset-2 rounded-xl border border-[#F5C451]/35 flex flex-col items-center justify-center p-3">
        <div className="absolute inset-1.5 rounded-lg border border-dashed border-[#F5C451]/20" />
        <div className="relative z-10 flex flex-col items-center gap-2 text-center">
          <div className="w-11 h-11 rounded-full bg-[#F5C451]/15 border border-[#F5C451]/50 flex items-center justify-center shadow-[0_0_24px_rgba(245,196,81,0.3)]">
            <Sparkles className="w-5 h-5 text-[#FFE49B]" />
          </div>
          <div className="font-[family-name:var(--font-display)] text-sm tracking-[0.22em] font-bold gold-text uppercase">
            Dixit
          </div>
          <div className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#FFE49B]/90 tracking-[0.18em]">
            2027
          </div>
          {label && (
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-[#F5C451]/15 text-[11px] font-semibold text-[#FFE49B] tracking-wide">
              {label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
