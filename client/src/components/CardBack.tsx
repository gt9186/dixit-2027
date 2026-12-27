import React from 'react';
import { Sparkles } from 'lucide-react';

interface CardBackProps {
  className?: string;
  label?: string;
}

export const CardBack: React.FC<CardBackProps> = ({ className = '', label }) => {
  return (
    <div
      className={`relative aspect-[2/3] rounded-2xl overflow-hidden select-none border-4 border-white bg-gradient-to-br from-[#FF9F43] via-[#FF6B8B] to-[#7C5CFA] shadow-xl ${className}`}
    >
      <div className="absolute inset-2.5 rounded-xl border-2 border-white/50 flex flex-col items-center justify-center p-3">
        <div className="absolute inset-1.5 rounded-lg border border-dashed border-white/35" />
        <div className="relative z-10 flex flex-col items-center gap-2 text-center text-white">
          <div className="w-12 h-12 rounded-full bg-white/25 border-2 border-white/70 flex items-center justify-center shadow-md">
            <Sparkles className="w-6 h-6 text-[#FFF6D6]" />
          </div>
          <div className="font-[family-name:var(--font-display)] text-lg tracking-wider font-bold drop-shadow">
            Dixit
          </div>
          <div className="font-[family-name:var(--font-display)] text-base font-bold px-2.5 py-0.5 rounded-full bg-[#2B2142]/80 text-[#FFE082]">
            2027
          </div>
          {label && (
            <span className="mt-1 px-2.5 py-0.5 rounded-full bg-white/25 text-xs font-bold text-white">
              {label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
