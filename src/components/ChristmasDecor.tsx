import type { CSSProperties } from 'react';
import { cn } from '../utils/cn';

export function ChristmasTreeIllustration({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 96 108"
      fill="none"
      className={cn('festive-decorative', className)}
    >
      {/* Golden star topper */}
      <path
        d="M48 4L51.3 11.4L59.4 12.2L53.2 17.5L55.1 25.4L48 21.1L40.9 25.4L42.8 17.5L36.6 12.2L44.7 11.4L48 4Z"
        fill="#D4A72C"
      />
      {/* Trunk */}
      <rect x="41" y="84" width="14" height="16" rx="3" fill="#6B4423" />
      {/* Tree tiers */}
      <path d="M48 19L26 45H70L48 19Z" fill="#166534" />
      <path d="M48 35L19 65H77L48 35Z" fill="#14532D" />
      <path d="M48 52L13 86H83L48 52Z" fill="#166534" />
      {/* Subtle snow tips */}
      <path
        d="M28 45C32 42 36 45 40 43C44 41 48 44 52 43C56 42 62 45 68 45"
        stroke="#FFFAF0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <path
        d="M21 65C26 62 32 65 37 63C43 61 48 64 55 63C61 62 68 65 75 65"
        stroke="#FFFAF0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      <path
        d="M15 86C22 83 28 86 35 84C42 82 50 85 58 84C65 83 73 86 81 86"
        stroke="#FFFAF0"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      {/* Ornaments */}
      <circle cx="42" cy="39" r="3.2" fill="#B91C1C" />
      <circle cx="55" cy="54" r="3.5" fill="#D4A72C" />
      <circle cx="35" cy="58" r="3.2" fill="#FFFAF0" />
      <circle cx="47" cy="73" r="3.6" fill="#B91C1C" />
      <circle cx="64" cy="76" r="3.2" fill="#D4A72C" />
      <circle cx="31" cy="77" r="3.2" fill="#D4A72C" />
    </svg>
  );
}

export function GiftIllustration({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      className={cn('festive-decorative', className)}
    >
      <path
        d="M32 18C27 11 19 10 17 14C15 18 22 20 32 20C42 20 49 18 47 14C45 10 37 11 32 18Z"
        stroke="#D4A72C"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <rect x="10" y="20" width="44" height="10" rx="3" fill="#B91C1C" />
      <rect x="13" y="30" width="38" height="26" rx="4" fill="#991B1B" />
      <rect x="28" y="20" width="8" height="36" fill="#D4A72C" />
      <rect x="13" y="39" width="38" height="6" fill="#D4A72C" />
    </svg>
  );
}

export function HollyAccent({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 44 28"
      fill="none"
      className={cn('festive-decorative', className)}
    >
      <path
        d="M21 15C15 7 7 6 3 10C6 14 5 18 2 21C8 22 15 21 21 15Z"
        fill="#166534"
      />
      <path
        d="M23 15C29 7 37 6 41 10C38 14 39 18 42 21C36 22 29 21 23 15Z"
        fill="#14532D"
      />
      <circle cx="19.5" cy="15.5" r="3" fill="#B91C1C" />
      <circle cx="24.5" cy="15.5" r="3" fill="#B91C1C" />
      <circle cx="22" cy="11.5" r="3" fill="#7F1D1D" />
      <circle cx="21.2" cy="10.6" r="0.9" fill="#FFFAF0" />
    </svg>
  );
}

export function SnowflakeMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('festive-decorative', className)}
    >
      <path d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17" />
      <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
      <path d="M4.2 10.2l3.1-.4.4-3.1M19.8 13.8l-3.1.4-.4 3.1" />
      <path d="M19.8 10.2l-3.1-.4-.4-3.1M4.2 13.8l3.1.4.4 3.1" />
    </svg>
  );
}

export function OrnamentMark({
  className,
  tone = 'red',
}: {
  className?: string;
  tone?: 'red' | 'gold';
}) {
  const fill = tone === 'gold' ? '#D4A72C' : '#B91C1C';
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 38"
      fill="none"
      className={cn('festive-decorative', className)}
    >
      <path d="M14 0v7" stroke="#D4A72C" strokeWidth="1.8" />
      <rect x="10.5" y="7" width="7" height="4" rx="1.5" fill="#D4A72C" />
      <circle cx="14" cy="22" r="11" fill={fill} />
      <path
        d="M9.5 17.5a5.5 5.5 0 0 1 4-2.5"
        stroke="#FFFAF0"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
    </svg>
  );
}

export function SnowScallopBorder({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 44"
      preserveAspectRatio="none"
      className={cn('festive-decorative block h-5 w-full sm:h-6', className)}
    >
      <path
        d="M0 18C120 40 240 4 360 22C480 38 600 6 720 22C840 38 960 6 1080 22C1140 30 1175 24 1200 18V44H0V18Z"
        fill="var(--color-surface)"
      />
    </svg>
  );
}

export function FestiveBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="festive-decorative pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <SnowflakeMark className="absolute -left-6 top-16 h-28 w-28 text-[var(--color-primary-text)] opacity-[0.07]" />
      <SnowflakeMark className="absolute -right-8 top-32 h-32 w-32 text-[var(--color-accent-text)] opacity-[0.08]" />
      <SnowflakeMark className="absolute bottom-20 left-4 h-20 w-20 text-[var(--color-danger)] opacity-[0.06]" />
      <SnowflakeMark className="absolute bottom-12 right-6 h-24 w-24 text-[var(--color-primary-text)] opacity-[0.07]" />
    </div>
  );
}

const SNOWFLAKES: ReadonlyArray<{
  left: string;
  size: string;
  duration: string;
  delay: string;
  drift: string;
  opacity: number;
}> = [
  { left: '4%', size: '12px', duration: '11s', delay: '-2s', drift: '14px', opacity: 0.45 },
  { left: '10%', size: '15px', duration: '14s', delay: '-7s', drift: '-16px', opacity: 0.35 },
  { left: '17%', size: '11px', duration: '10s', delay: '-4s', drift: '18px', opacity: 0.4 },
  { left: '23%', size: '16px', duration: '15s', delay: '-11s', drift: '-12px', opacity: 0.3 },
  { left: '30%', size: '12px', duration: '12s', delay: '-1s', drift: '10px', opacity: 0.42 },
  { left: '36%', size: '14px', duration: '13s', delay: '-8s', drift: '-18px', opacity: 0.35 },
  { left: '43%', size: '11px', duration: '11s', delay: '-5s', drift: '14px', opacity: 0.4 },
  { left: '49%', size: '16px', duration: '16s', delay: '-9s', drift: '-10px', opacity: 0.28 },
  { left: '56%', size: '13px', duration: '12s', delay: '-3s', drift: '16px', opacity: 0.4 },
  { left: '62%', size: '12px', duration: '10.5s', delay: '-6s', drift: '-14px', opacity: 0.36 },
  { left: '68%', size: '15px', duration: '14.5s', delay: '-10s', drift: '12px', opacity: 0.32 },
  { left: '74%', size: '11px', duration: '11.5s', delay: '-2.5s', drift: '-16px', opacity: 0.42 },
  { left: '80%', size: '14px', duration: '13.5s', delay: '-7.5s', drift: '15px', opacity: 0.35 },
  { left: '86%', size: '12px', duration: '10.8s', delay: '-4.2s', drift: '-12px', opacity: 0.44 },
  { left: '92%', size: '15px', duration: '15.2s', delay: '-12s', drift: '11px', opacity: 0.32 },
  { left: '96%', size: '11px', duration: '12.4s', delay: '-1.5s', drift: '-15px', opacity: 0.38 },
];

export function Snowfall() {
  return (
    <div
      aria-hidden="true"
      className="festive-decorative pointer-events-none fixed inset-0 z-10 overflow-hidden motion-reduce:hidden"
    >
      {SNOWFLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake-particle absolute -top-6 select-none text-[var(--color-accent-text)] dark:text-[#FFFAF0]"
          style={
            {
              left: flake.left,
              fontSize: flake.size,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              opacity: flake.opacity,
              '--drift-x': flake.drift,
            } as CSSProperties
          }
        >
          ❄
        </span>
      ))}
    </div>
  );
}
