import React from 'react';
import { AVATARS, Player } from '@dixit-2027/shared';

interface PlayerAvatarProps {
  player: Pick<Player, 'name' | 'avatarId' | 'avatarImage' | 'color'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-12 h-12 text-xl',
  lg: 'w-16 h-16 text-2xl',
  xl: 'w-24 h-24 text-4xl',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  player,
  size = 'md',
  className = '',
}) => {
  const fallback = AVATARS.find((a) => a.id === player.avatarId) ?? AVATARS[0];
  const initial = (player.name || '?').trim().charAt(0).toUpperCase();

  return (
    <div
      className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 border-2 shadow-sm font-extrabold ${SIZE_CLASSES[size]} ${className}`}
      style={{
        backgroundColor: `${player.color}28`,
        borderColor: player.color,
        color: '#2B2142',
      }}
    >
      {player.avatarImage ? (
        <img
          src={player.avatarImage}
          alt={player.name}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="select-none" title={player.name}>
          {initial || fallback.emoji}
        </span>
      )}
    </div>
  );
};
