import { memo, useMemo } from 'react';

interface Flake {
  id: number;
  left: string;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
}

// Balanced ambient snowfall — clearly visible without distracting from content or cursor
const FLAKE_COUNT = 64;

function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Zero-JS-loop ambient snow overlay.
 * Uses only GPU-composited CSS transforms and pointer-events: none.
 */
export const SnowOverlay = memo(function SnowOverlay() {
  const flakes = useMemo<Flake[]>(() => {
    return Array.from({ length: FLAKE_COUNT }, (_, i) => ({
      id: i,
      left: `${(seeded(i, 1) * 98 + 1).toFixed(2)}%`,
      size: Number((seeded(i, 2) * 2.8 + 1.8).toFixed(2)), // 1.8px–4.6px
      opacity: Number((seeded(i, 3) * 0.36 + 0.22).toFixed(2)), // 0.22–0.58
      duration: Number((seeded(i, 4) * 13 + 11).toFixed(2)), // 11s–24s fall
      delay: Number((-seeded(i, 5) * 24).toFixed(2)),
      drift: Number(((seeded(i, 6) - 0.5) * 64).toFixed(1)),
    }));
  }, []);

  return (
    <div
      className="snow-overlay pointer-events-none fixed inset-0 z-[2] overflow-hidden"
      aria-hidden="true"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="snow-flake absolute -top-2 rounded-full bg-white dark:bg-white"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            boxShadow: f.size > 3.2 ? '0 0 6px rgba(255,255,255,0.45)' : undefined,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--snow-drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
});
