import React from 'react';
import { Player } from '@dixit-2027/shared';
import { CartoonHead } from './CartoonHead';

interface PlayerAvatarProps {
  player: Pick<Player, 'name' | 'avatarId' | 'avatarImage' | 'color'>;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  xs: 'w-8 h-8',
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  xl: 'w-24 h-24',
  '2xl': 'w-28 h-28',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  player,
  size = 'md',
  className = '',
}) => {
  return (
    <div
      className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 border-[3px] shadow-md ${SIZE_CLASSES[size]} ${className}`}
      style={{
        backgroundColor: `${player.color}28`,
        borderColor: player.color,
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
  );
};
