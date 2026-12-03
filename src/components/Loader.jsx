import { useEffect, useRef, useState } from 'react';
import { startLoaderSequence } from '../animations/loaderSequence';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { lockScroll, unlockScroll } from '../utils/smoothScroll';

const Loader = ({ onMorphStart, onComplete }) => {
  const overlayRef = useRef(null);
  const backdropRef = useRef(null);
  const morphCanvasRef = useRef(null);
  const topBarRef = useRef(null);
  const brandRef = useRef(null);
  const countRef = useRef(null);
  const bottomTrackRef = useRef(null);
  const carRef = useRef(null);
  const lineRef = useRef(null);
  const barsRef = useRef([]);

  const callbacksRef = useRef({ onMorphStart, onComplete });
  const reducedMotion = usePrefersReducedMotion();

  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onMorphStart, onComplete };
  }, [onMorphStart, onComplete]);

  useEffect(() => {
    const overlay = overlayRef.current;
    const backdrop = backdropRef.current;
    const morphCanvas = morphCanvasRef.current;
    const topBar = topBarRef.current;
    const brand = brandRef.current;
    const countEl = countRef.current;
    const bottomTrack = bottomTrackRef.current;
    const car = carRef.current;
    const line = lineRef.current;

    if (
      !overlay ||
      !backdrop ||
      !morphCanvas ||
      !topBar ||
      !brand ||
      !countEl ||
      !bottomTrack ||
      !car ||
      !line
    ) {
      return undefined;
    }

    lockScroll('loader');

    const cleanupSequence = startLoaderSequence({
      elements: {
        overlay,
        backdrop,
        morphCanvas,
        topBar,
        brand,
        countEl,
        bottomTrack,
        car,
        line,
        bars: barsRef.current.filter(Boolean),
      },
      reducedMotion,
      onExiting: () => setExiting(true),
      onMorphStart: () => callbacksRef.current.onMorphStart?.(),
      onComplete: () => {
        unlockScroll('loader');
        setVisible(false);
        callbacksRef.current.onComplete?.();
      },
    });

    return () => {
      cleanupSequence();
      unlockScroll('loader');
    };
  }, [reducedMotion]);

  if (!visible) return null;

  return (
    <div
      ref={overlayRef}
      role="status"
      aria-live="polite"
      aria-label="Loading Speed Formula experience"
      className={`fixed inset-0 z-[100] text-white overflow-hidden select-none flex flex-col justify-between px-[clamp(16px,1.5vw,28px)] pt-[clamp(18px,3vh,32px)] pb-[clamp(14px,2.2vh,26px)] ${
        exiting ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
    >
      {/* Solid #c30e19 Fallback Backdrop (hands off seamlessly to WebGL liquid wave canvas) */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[#c30e19]"
      />

      {/* WebGL Liquid Wave Curtain Canvas */}
      <canvas
        ref={morphCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] w-full h-full block"
      />

      {/* Top Row: Left label + Right charging slanted battery bars */}
      <div ref={topBarRef} className="relative z-10 w-full flex items-center justify-between opacity-0">
        <p className="font-['inter'] text-[clamp(12px,1.05vw,15px)] font-semibold tracking-[-0.02em] leading-none text-white/95">
          Loading experience...
        </p>

        <div aria-hidden="true" className="flex items-center gap-[4px] pr-0.5">
          {[0, 1, 2].map((idx) => (
            <span
              key={idx}
              ref={(el) => {
                barsRef.current[idx] = el;
              }}
              className="block w-[2.5px] h-[14px] bg-white rounded-[1px] origin-bottom transition-opacity duration-150"
              style={{ transform: 'skewX(-18deg)' }}
            />
          ))}
        </div>
      </div>

      {/* Center Display: SF 01 -> SF 16 (falls & morphs with liquid wave into #hero-sf16) */}
      <div className="relative z-10 flex items-center justify-center">
        <div
          ref={brandRef}
          className="font-['eurolt'] font-normal not-italic uppercase tracking-[-0.06em] leading-[0.82] text-[clamp(2.6rem,5.2vw,4.8rem)] text-white inline-flex items-baseline gap-[0.22em] opacity-0 origin-center"
        >
          <span>SF</span>
          <span
            ref={countRef}
            className="inline-block min-w-[1.65ch] text-left tabular-nums"
          >
            01
          </span>
        </div>
      </div>

      {/* Bottom Track Floor: Car sits directly on the growing white line */}
      <div ref={bottomTrackRef} className="relative z-10 w-full flex flex-col justify-end">
        <div className="relative w-full h-[clamp(38px,5.1vw,66px)] flex items-end overflow-visible">
          <img
            ref={carRef}
            src="/images/loadercar.webp"
            alt=""
            width={402}
            height={113}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            draggable="false"
            className="relative z-10 block h-[clamp(38px,5.1vw,66px)] w-auto max-w-none object-contain translate-y-[3px] drop-shadow-[0_4px_8px_rgba(0,0,0,0.4)]"
          />
        </div>

        {/* Continuous bottom white line completing beneath the car */}
        <div className="relative z-0 w-full h-[2px] bg-white/15 overflow-hidden rounded-full">
          <div
            ref={lineRef}
            className="h-full w-full bg-white origin-left"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </div>
  );
};

export default Loader;
