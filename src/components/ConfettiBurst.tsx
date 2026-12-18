import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';

const FESTIVE_COLORS = [
  '#14532D',
  '#166534',
  '#B91C1C',
  '#7F1D1D',
  '#D4A72C',
  '#FFFAF0',
];

interface ConfettiBurstProps {
  active: boolean;
  triggerKey?: string | number;
  intensity?: 'normal' | 'celebration';
}

export function ConfettiBurst({
  active,
  triggerKey = 0,
  intensity = 'normal',
}: ConfettiBurstProps) {
  const lastKeyRef = useRef<string | number | null>(null);

  useEffect(() => {
    if (!active) {
      return;
    }
    if (lastKeyRef.current === triggerKey) {
      return;
    }
    lastKeyRef.current = triggerKey;

    if (intensity === 'celebration') {
      void confetti({
        particleCount: 55,
        angle: 60,
        spread: 60,
        origin: { x: 0.1, y: 0.65 },
        colors: FESTIVE_COLORS,
        disableForReducedMotion: true,
      });
      void confetti({
        particleCount: 55,
        angle: 120,
        spread: 60,
        origin: { x: 0.9, y: 0.65 },
        colors: FESTIVE_COLORS,
        disableForReducedMotion: true,
      });
    } else {
      void confetti({
        particleCount: 65,
        spread: 70,
        origin: { y: 0.6 },
        colors: FESTIVE_COLORS,
        disableForReducedMotion: true,
      });
    }

    return () => {
      confetti.reset();
    };
  }, [active, triggerKey, intensity]);

  return null;
}
