import React from 'react';

interface Props {
  label?: string;
  sublabel?: string;
  fullScreen?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BarberLoader({
  label = 'Cargando sistema de agendamiento...',
  sublabel,
  fullScreen = false,
  size = 'lg',
}: Props) {
  const ringDim =
    size === 'sm' ? 'w-12 h-12' : size === 'md' ? 'w-16 h-16' : 'w-24 h-24';
  const svgDim =
    size === 'sm' ? 'w-8 h-8' : size === 'md' ? 'w-11 h-11' : 'w-16 h-16';

  const content = (
    <div className="flex flex-col items-center justify-center gap-4 text-center px-4">
      <div className={`relative flex items-center justify-center ${ringDim}`}>
        {/* Outer rotating gold ring */}
        <div
          className="absolute inset-0 rounded-full border-2 border-zinc-200 dark:border-zinc-800 border-t-amber-500 border-r-amber-400/70 animate-spin"
          style={{ animationDuration: '1.35s' }}
        />
        {/* Subtle inner glow */}
        <div className="absolute inset-2 rounded-full bg-amber-500/10 dark:bg-amber-500/10 border border-amber-500/20" />

        {/* Animated Snipping Scissors */}
        <svg
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={`${svgDim} relative z-10`}
          aria-hidden="true"
        >
          {/* Top blade + bottom ring */}
          <g className="animate-scissor-top">
            <path
              d="M32 64 L78 46"
              stroke="#F59E0B"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle
              cx="26"
              cy="67"
              r="8.5"
              stroke="#F59E0B"
              strokeWidth="4.5"
              fill="none"
            />
          </g>

          {/* Bottom blade + top ring */}
          <g className="animate-scissor-bottom">
            <path
              d="M32 36 L78 54"
              stroke="#FBBF24"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle
              cx="26"
              cy="33"
              r="8.5"
              stroke="#FBBF24"
              strokeWidth="4.5"
              fill="none"
            />
          </g>

          {/* Center pivot screw */}
          <circle cx="50" cy="50" r="4" fill="#FEF3C7" stroke="#92400E" strokeWidth="1.5" />

          {/* Tiny snip spark at blade tips */}
          <g className="animate-cut-spark" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round">
            <line x1="82" y1="43" x2="87" y2="39" />
            <line x1="83" y1="50" x2="90" y2="50" />
            <line x1="82" y1="57" x2="87" y2="61" />
          </g>
        </svg>
      </div>

      {label && (
        <div className="space-y-1">
          <div className="text-sm font-bold text-zinc-800 dark:text-zinc-100 tracking-tight">
            {label}
          </div>
          {sublabel && (
            <div className="text-xs text-zinc-500 dark:text-zinc-400">{sublabel}</div>
          )}
        </div>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 transition-colors">
        {content}
      </div>
    );
  }

  return <div className="py-10 flex items-center justify-center">{content}</div>;
}
