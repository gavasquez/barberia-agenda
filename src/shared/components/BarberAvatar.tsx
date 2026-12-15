import React from 'react';
import type { Barber } from '../../domain/entities/types';

interface Props {
  barber: Barber;
  size?: 'sm' | 'md' | 'lg';
}

export function BarberAvatar({ barber, size = 'md' }: Props) {
  const dims =
    size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'sm'
      ? 'w-9 h-9 text-xs'
      : 'w-12 h-12 text-sm';

  if (barber.photoUrl) {
    return (
      <img
        src={barber.photoUrl}
        alt={barber.name}
        className={`${dims} rounded-full object-cover border-2 border-amber-500/60 shrink-0`}
      />
    );
  }

  const initials = barber.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div
      style={{ backgroundColor: barber.avatarColor || '#d97706' }}
      className={`${dims} rounded-full text-white font-bold flex items-center justify-center shrink-0 shadow-xs`}
    >
      {initials}
    </div>
  );
}
