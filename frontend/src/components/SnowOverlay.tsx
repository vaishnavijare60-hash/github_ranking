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

// Deliberately minimal count so it stays subtle and never competes with the custom cursor
const FLAKE_COUNT = 22;

function seeded(index: number, salt: number): number {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Ultra-subtle, zero-JS-loop ambient snow overlay.
 * Uses only GPU-composited CSS transforms, pointer-events: none, and low opacity.
 */
export const SnowOverlay = memo(function SnowOverlay() {
  const flakes = useMemo<Flake[]>(() => {
    return Array.from({ length: FLAKE_COUNT }, (_, i) => ({
      id: i,
      left: `${(seeded(i, 1) * 98 + 1).toFixed(2)}%`,
      size: Number((seeded(i, 2) * 1.6 + 1.4).toFixed(2)), // 1.4px–3.0px
      opacity: Number((seeded(i, 3) * 0.16 + 0.1).toFixed(2)), // 0.10–0.26
      duration: Number((seeded(i, 4) * 14 + 16).toFixed(2)), // 16s–30s slow fall
      delay: Number((-seeded(i, 5) * 28).toFixed(2)),
      drift: Number(((seeded(i, 6) - 0.5) * 42).toFixed(1)),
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
          className="snow-flake absolute -top-2 rounded-full bg-white dark:bg-white/90"
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--snow-drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  );
});
