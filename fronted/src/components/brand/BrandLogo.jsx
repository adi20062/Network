import { useId } from 'react';
import { useTheme } from '../../context/hooks';

const SIZE_MAP = {
  xs: { icon: 24, title: 'text-xs', sub: 'text-[9px]', gap: 'gap-2', mon: 'text-sm' },
  sm: { icon: 32, title: 'text-sm', sub: 'text-[10px]', gap: 'gap-2.5', mon: 'text-base' },
  md: { icon: 38, title: 'text-base', sub: 'text-[11px]', gap: 'gap-3', mon: 'text-lg' },
  lg: { icon: 48, title: 'text-xl', sub: 'text-xs', gap: 'gap-3.5', mon: 'text-2xl' },
  xl: { icon: 64, title: 'text-2xl', sub: 'text-sm', gap: 'gap-4', mon: 'text-3xl' },
};

/**
 * BrandMark — Clean geometric hexagonal protocol shield with 3 routing packet nodes.
 * Supports `default` (full color), `light`, `dark`, and `mono` color modes.
 */
export function BrandMark({ size = 38, tone = 'auto', className = '' }) {
  const uid = useId().replace(/:/g, '');
  const { isDark } = useTheme();
  const effectiveTone = tone === 'auto' ? (isDark ? 'dark' : 'light') : tone;
  const isMono = effectiveTone === 'mono';

  const bgId = `npe-bg-${uid}`;
  const accentId = `npe-accent-${uid}`;
  const strokeId = `npe-stroke-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label="NETPROTOCOL EXPLORER Logo"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isMono ? '#1E293B' : '#0B1220'} />
          <stop offset="100%" stopColor={isMono ? '#334155' : '#111C33'} />
        </linearGradient>
        <linearGradient id={accentId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isMono ? '#E2E8F0' : '#06B6D4'} />
          <stop offset="55%" stopColor={isMono ? '#CBD5E1' : '#3B82F6'} />
          <stop offset="100%" stopColor={isMono ? '#94A3B8' : '#10B981'} />
        </linearGradient>
        <linearGradient id={strokeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isMono ? '#F8FAFC' : '#22D3EE'} />
          <stop offset="100%" stopColor={isMono ? '#94A3B8' : '#3B82F6'} />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill={`url(#${bgId})`}
        stroke={effectiveTone === 'light' ? '#CBD5E1' : '#1E293B'}
        strokeWidth="2"
      />

      <polygon
        points="32,9 51,19.5 51,42.5 32,55 13,42.5 13,19.5"
        fill={isMono ? '#0F172A' : '#0F172A'}
        fillOpacity="0.92"
        stroke={`url(#${strokeId})`}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      <line
        x1="22"
        y1="24"
        x2="42"
        y2="24"
        stroke={isMono ? '#CBD5E1' : '#38BDF8'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <line
        x1="22"
        y1="24"
        x2="32"
        y2="41"
        stroke={`url(#${accentId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line
        x1="42"
        y1="24"
        x2="32"
        y2="41"
        stroke={isMono ? '#94A3B8' : '#34D399'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      <circle
        cx="22"
        cy="24"
        r="4.2"
        fill={isMono ? '#F8FAFC' : '#06B6D4'}
        stroke="#0B1220"
        strokeWidth="1.5"
      />
      <circle
        cx="42"
        cy="24"
        r="4.2"
        fill={isMono ? '#CBD5E1' : '#3B82F6'}
        stroke="#0B1220"
        strokeWidth="1.5"
      />
      <circle
        cx="32"
        cy="41"
        r="4.6"
        fill={isMono ? '#94A3B8' : '#10B981'}
        stroke="#0B1220"
        strokeWidth="1.5"
      />

      <circle cx="32" cy="30" r="2.2" fill="#F8FAFC" />
    </svg>
  );
}

/**
 * BrandLogo — Unified NETPROTOCOL EXPLORER brand identity component.
 * Variants:
 * - primary: Stacked/two-line lockup (mark + NETPROTOCOL / EXPLORER)
 * - horizontal: Single-line landscape lockup for headers and footers
 * - icon: Mark-only favicon / collapsed sidebar emblem
 * - compact: Mark + crisp NPE monogram badge
 * - light: High-contrast lockup tailored for light backgrounds
 * - dark: Crisp luminous lockup tailored for dark backgrounds
 * - mono: Monochrome architectural seal for prints, PDFs & watermarks
 */
export default function BrandLogo({
  variant = 'horizontal',
  size = 'md',
  showSubtitle = false,
  subtitle = 'Networking & Security Lab',
  className = '',
}) {
  const { isDark } = useTheme();
  const dims = SIZE_MAP[size] || SIZE_MAP.md;

  const tone =
    variant === 'light'
      ? 'light'
      : variant === 'dark'
        ? 'dark'
        : variant === 'mono'
          ? 'mono'
          : isDark
            ? 'dark'
            : 'light';

  if (variant === 'icon') {
    return <BrandMark size={dims.icon} tone={tone} className={className} />;
  }

  const primaryTextClass =
    tone === 'mono'
      ? 'text-slate-400'
      : tone === 'light'
        ? 'text-slate-900'
        : 'text-white';

  const explorerTextClass =
    tone === 'mono'
      ? 'text-slate-500'
      : tone === 'light'
        ? 'text-cyan-600'
        : 'text-cyan-400';

  const subTextClass =
    tone === 'mono'
      ? 'text-slate-500'
      : tone === 'light'
        ? 'text-slate-500'
        : 'text-slate-400';

  if (variant === 'compact') {
    return (
      <span className={`inline-flex items-center ${dims.gap} ${className}`}>
        <BrandMark size={dims.icon} tone={tone} />
        <span className="flex flex-col leading-none">
          <span
            className={`font-black tracking-[0.14em] uppercase ${dims.mon} ${primaryTextClass}`}
          >
            NPE
          </span>
          {showSubtitle && (
            <span className={`font-medium tracking-wider uppercase ${dims.sub} ${subTextClass}`}>
              Protocol Lab
            </span>
          )}
        </span>
      </span>
    );
  }

  if (variant === 'primary') {
    return (
      <span className={`inline-flex flex-col items-center text-center ${dims.gap} ${className}`}>
        <BrandMark size={Math.round(dims.icon * 1.25)} tone={tone} />
        <span className="flex flex-col leading-tight">
          <span
            className={`font-extrabold tracking-[0.12em] uppercase ${dims.title} ${primaryTextClass}`}
          >
            NETPROTOCOL
          </span>
          <span
            className={`font-bold tracking-[0.26em] uppercase ${dims.sub} ${explorerTextClass}`}
          >
            EXPLORER
          </span>
          {showSubtitle && (
            <span className={`mt-1 text-xs ${subTextClass}`}>{subtitle}</span>
          )}
        </span>
      </span>
    );
  }

  // horizontal | light | dark | mono
  return (
    <span className={`inline-flex items-center ${dims.gap} ${className}`}>
      <BrandMark size={dims.icon} tone={tone} />
      <span className="flex flex-col leading-tight">
        <span className={`flex items-baseline gap-1.5 font-extrabold tracking-tight uppercase ${dims.title}`}>
          <span className={primaryTextClass}>NETPROTOCOL</span>
          <span className={explorerTextClass}>EXPLORER</span>
        </span>
        {showSubtitle && (
          <span className={`font-medium tracking-wide ${dims.sub} ${subTextClass}`}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
