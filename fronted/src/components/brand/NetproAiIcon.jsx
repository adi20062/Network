import { useId } from 'react';

/**
 * Official NETPRO AI Icon — hexagonal core matching NETPROTOCOL EXPLORER brand palette.
 */
export default function NetproAiIcon({ size = 28, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `netpro-ai-g-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label="NETPRO AI Icon"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#06B6D4" />
          <stop offset="55%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B1220" stroke="#1E293B" strokeWidth="2" />
      <polygon
        points="32,10 50,20 50,44 32,54 14,44 14,20"
        fill="#0F172A"
        stroke={`url(#${gradId})`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Neural spark diamond + packet nodes */}
      <path
        d="M32 19 L35.5 28.5 L45 32 L35.5 35.5 L32 45 L28.5 35.5 L19 32 L28.5 28.5 Z"
        fill={`url(#${gradId})`}
      />
      <circle cx="21" cy="21" r="2.2" fill="#22D3EE" />
      <circle cx="43" cy="21" r="2.2" fill="#3B82F6" />
      <circle cx="43" cy="43" r="2.2" fill="#10B981" />
    </svg>
  );
}
