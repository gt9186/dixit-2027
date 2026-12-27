import React from 'react';

const STARS = [
  { top: '8%', left: '12%', size: 4, delay: '0s', opacity: 0.55 },
  { top: '16%', left: '78%', size: 5, delay: '1.1s', opacity: 0.6 },
  { top: '28%', left: '24%', size: 3, delay: '2.2s', opacity: 0.4 },
  { top: '12%', left: '52%', size: 4, delay: '0.6s', opacity: 0.5 },
  { top: '42%', left: '91%', size: 4, delay: '1.8s', opacity: 0.45 },
  { top: '65%', left: '8%', size: 5, delay: '0.9s', opacity: 0.5 },
  { top: '76%', left: '86%', size: 3, delay: '2.5s', opacity: 0.45 },
  { top: '88%', left: '34%', size: 4, delay: '1.4s', opacity: 0.4 },
  { top: '54%', left: '66%', size: 3, delay: '0.3s', opacity: 0.35 },
  { top: '32%', left: '4%', size: 3, delay: '2.9s', opacity: 0.4 },
];

export const SparkleBackdrop: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
      {STARS.map((s, i) => (
        <span
          key={i}
          className="absolute rounded-full bg-[#FFE49B] animate-pulse"
          style={{
            top: s.top,
            left: s.left,
            width: s.size,
            height: s.size,
            opacity: s.opacity,
            animationDelay: s.delay,
            animationDuration: '3.8s',
            boxShadow: '0 0 12px rgba(245, 196, 81, 0.85)',
          }}
        />
      ))}
    </div>
  );
};
