import React from 'react';

const SHAPES = [
  { top: '7%', left: '8%', size: 14, color: '#FFB83F', opacity: 0.35 },
  { top: '14%', left: '82%', size: 18, color: '#FF6B8B', opacity: 0.28 },
  { top: '30%', left: '22%', size: 10, color: '#20B89E', opacity: 0.32 },
  { top: '10%', left: '54%', size: 12, color: '#5B7CFA', opacity: 0.25 },
  { top: '46%', left: '93%', size: 16, color: '#FFB83F', opacity: 0.3 },
  { top: '70%', left: '6%', size: 16, color: '#FF6B8B', opacity: 0.26 },
  { top: '82%', left: '88%', size: 12, color: '#20B89E', opacity: 0.32 },
  { top: '90%', left: '36%', size: 14, color: '#A78BFA', opacity: 0.28 },
];

export const SparkleBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {SHAPES.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full animate-pulse"
          style={{
            top: s.top,
            left: s.left,
            width: s.size,
            height: s.size,
            backgroundColor: s.color,
            opacity: s.opacity,
            animationDelay: `${i * 0.45}s`,
            animationDuration: '4.2s',
            filter: 'blur(1px)',
          }}
        />
      ))}
    </div>
  );
};
