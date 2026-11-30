import { useId } from 'react';

/**
 * ReadKomi mark: a manga page cut into two panels by a diagonal gutter.
 * The top panel is solid ink; the bottom panel carries screentone.
 * Drawn in currentColor so it follows the theme's ink.
 */
export function LogoMark({ className = 'w-7 h-7', title }) {
  const toneId = `rk-tone-${useId().replace(/:/g, '')}`;

  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : 'true'}
      focusable="false"
    >
      {title && <title>{title}</title>}
      <defs>
        <pattern id={toneId} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.05" fill="currentColor" />
        </pattern>
      </defs>
      {/* Top panel: solid ink */}
      <path d="M3 3H29V11.5L3 21.5Z" fill="currentColor" />
      {/* Bottom panel: outlined, filled with screentone */}
      <path
        d="M4 25.6L28 16.4V28H4Z"
        fill={`url(#${toneId})`}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

export default function Logo({ className = '', markClassName = 'w-7 h-7', textClassName = 'text-[1.375rem]' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={markClassName} />
      <span className={`font-display leading-none tracking-tight ${textClassName}`}>ReadKomi</span>
    </span>
  );
}
