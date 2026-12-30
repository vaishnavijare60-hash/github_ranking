import { useEffect, useRef } from 'react';

interface NaviCursorProps {
  label?: string;
  color?: string;
}

const INPUT_SELECTOR = 'input, textarea, select, [contenteditable="true"]';

/**
 * Original, zero-dependency spring-animated custom cursor for MERITX.
 * Uses direct DOM transforms inside requestAnimationFrame for zero React
 * re-renders per frame, direction-aware tilt, a subtle trailing dot, and
 * edge-aware pill flipping. Automatically disabled on touch devices and
 * restores native text cursor inside form controls.
 */
export function NaviCursor({ label = 'Navi', color = '#FF2E7E' }: NaviCursorProps) {
  const arrowRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || prefersReducedMotion) {
      return;
    }

    const root = document.documentElement;
    root.setAttribute('data-navi-cursor', 'active');

    let rafId = 0;
    let lastTime = performance.now();
    let visible = false;
    let overInput = false;
    let isPressed = false;

    // Target pointer coordinates
    let targetX = -100;
    let targetY = -100;

    // Primary spring state (arrow tip)
    let x = -100;
    let y = -100;
    let vx = 0;
    let vy = 0;

    // Secondary softer spring (subtle trailing dot)
    let tx = -100;
    let ty = -100;
    let tvx = 0;
    let tvy = 0;

    // Smoothed tilt state (degrees)
    let tilt = 0;
    let labelTilt = 0;

    const setOpacity = (show: boolean) => {
      const opacity = show ? '1' : '0';
      if (arrowRef.current) arrowRef.current.style.opacity = opacity;
      if (trailRef.current) trailRef.current.style.opacity = show ? '0.45' : '0';
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;

      const targetEl = e.target as HTMLElement | null;
      overInput = Boolean(targetEl?.closest(INPUT_SELECTOR));

      if (!visible) {
        x = targetX = tx = e.clientX;
        y = targetY = ty = e.clientY;
        visible = true;
      } else {
        targetX = e.clientX;
        targetY = e.clientY;
      }

      setOpacity(visible && !overInput);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      isPressed = true;
    };

    const onPointerUp = () => {
      isPressed = false;
    };

    const onPointerLeave = () => {
      visible = false;
      isPressed = false;
      setOpacity(false);
    };

    const onWindowBlur = () => {
      visible = false;
      isPressed = false;
      setOpacity(false);
    };

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Primary damped spring (snappy yet silky)
      const stiffness = 420;
      const damping = 32;
      const ax = (targetX - x) * stiffness - vx * damping;
      const ay = (targetY - y) * stiffness - vy * damping;
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;

      // Secondary trailing spring (softer echo)
      const tStiff = 165;
      const tDamp = 22;
      const tax = (targetX - tx) * tStiff - tvx * tDamp;
      const tay = (targetY - ty) * tStiff - tvy * tDamp;
      tvx += tax * dt;
      tvy += tay * dt;
      tx += tvx * dt;
      ty += tvy * dt;

      // Subtle direction-aware tilt derived from horizontal velocity
      const targetTilt = Math.max(-18, Math.min(18, vx * 0.022));
      tilt += (targetTilt - tilt) * Math.min(1, dt * 14);

      const targetLabelTilt = Math.max(-8, Math.min(8, -vx * 0.01));
      labelTilt += (targetLabelTilt - labelTilt) * Math.min(1, dt * 10);

      const scale = isPressed ? 0.9 : 1;

      if (arrowRef.current) {
        arrowRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale})`;
        const arrowIcon = arrowRef.current.firstElementChild as HTMLElement | null;
        if (arrowIcon) {
          arrowIcon.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
        }
      }

      if (labelRef.current) {
        const flipLeft = x + 92 > window.innerWidth;
        const flipUp = y + 48 > window.innerHeight;
        const offsetX = flipLeft ? -62 : 16;
        const offsetY = flipUp ? -30 : 18;
        labelRef.current.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) rotate(${labelTilt.toFixed(2)}deg)`;
      }

      if (trailRef.current) {
        trailRef.current.style.transform = `translate3d(${(tx - 4).toFixed(2)}px, ${(ty - 4).toFixed(2)}px, 0)`;
      }

      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave);
    window.addEventListener('blur', onWindowBlur);

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      root.removeAttribute('data-navi-cursor');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', onPointerLeave);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[9999] hidden overflow-hidden [@media(hover:hover)_and_(pointer:fine)]:block"
      aria-hidden="true"
    >
      {/* Subtle trailing dot */}
      <div
        ref={trailRef}
        className="absolute left-0 top-0 h-2 w-2 rounded-full opacity-0 transition-opacity duration-150 will-change-transform"
        style={{
          backgroundColor: color,
          boxShadow: `0 0 10px ${color}`,
        }}
      />

      {/* Primary pointer + floating pill name tag */}
      <div
        ref={arrowRef}
        className="absolute left-0 top-0 opacity-0 transition-opacity duration-150 will-change-transform"
        style={{ transformOrigin: 'top left' }}
      >
        <div style={{ transformOrigin: '2px 2px' }}>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          >
            <path
              d="M3 2.5L20 11.2L12.1 13.4L9.3 21L3 2.5Z"
              fill={color}
              stroke="#070A16"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Floating pill-shaped "Navi" label */}
        <div
          ref={labelRef}
          className="absolute left-0 top-0 select-none whitespace-nowrap rounded-full border border-white/25 px-2.5 py-[3px] text-[11px] font-bold tracking-[0.02em] text-white shadow-[0_4px_14px_rgba(255,46,126,0.38)] will-change-transform"
          style={{
            backgroundColor: color,
            transformOrigin: 'top left',
          }}
        >
          {label}
        </div>
      </div>
    </div>
  );
}
