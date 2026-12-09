import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useReducedMotion,
} from 'framer-motion';

/* Non-uniform organic wave delays (choreograph Rule 3: shrinking gaps, capped <= 150ms) */
const WAVE_DELAYS = [0, 0.045, 0.08, 0.105, 0.125, 0.14];

export function getWaveDelay(index = 0) {
  return WAVE_DELAYS[Math.min(Math.max(index, 0), WAVE_DELAYS.length - 1)];
}

/* 1. Cursor-Tracking 3D Tilt for Hero Consoles (zero React re-renders per frame) */
export function HeroTilt3D({ children, maxTilt = 3.5, className = '' }) {
  const containerRef = useRef(null);
  const prefersReduced = useReducedMotion();
  const [finePointer, setFinePointer] = useState(false);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, { stiffness: 240, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRotateY, { stiffness: 240, damping: 24, mass: 0.6 });

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    setFinePointer(mq.matches);
    const onChange = (e) => setFinePointer(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const enabled = finePointer && !prefersReduced;

  const handlePointerMove = (e) => {
    if (!enabled || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateX.set(-py * maxTilt * 2);
    rawRotateY.set(px * maxTilt * 2);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={enabled ? handlePointerMove : undefined}
      onPointerLeave={enabled ? handlePointerLeave : undefined}
      style={{ perspective: enabled ? 1100 : undefined }}
      className={className}
    >
      <motion.div
        style={
          enabled
            ? {
                rotateX,
                rotateY,
                transformStyle: 'preserve-3d',
              }
            : undefined
        }
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
}

/* 2. Rolling Text Hover (pure GPU CSS translateY slot, zero layout shift) */
export function RollingText({ children, className = '' }) {
  return (
    <span className={`rolling-text-wrap ${className}`}>
      <span className="rolling-text-primary">{children}</span>
      <span className="rolling-text-clone" aria-hidden="true">
        {children}
      </span>
    </span>
  );
}

/* 6. Staggered Scroll Reveal (transform + opacity only, immediate interactivity) */
export function ScrollReveal({
  children,
  index = 0,
  distance = 14,
  className = '',
}) {
  const prefersReduced = useReducedMotion();
  const delay = prefersReduced ? 0 : getWaveDelay(index);
  const yOffset = prefersReduced ? 0 : Math.max(distance - index * 2, 6);

  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{
        duration: prefersReduced ? 0.14 : 0.28,
        delay,
        ease: [0.23, 1, 0.32, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* Subtle top scroll-progress hairline synced to smooth scroll (GPU scaleX) */
export function ScrollProgressBar() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="pointer-events-none h-[2px] w-full bg-[#00CCFF]"
    />
  );
}
