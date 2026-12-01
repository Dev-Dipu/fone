import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { getSmoothScroll } from '../utils/smoothScroll';

const MIN_COUNT = 1;
const MAX_COUNT = 16;

const formatCount = (num) => String(num).padStart(2, '0');

const Loader = ({ onComplete }) => {
  const overlayRef = useRef(null);
  const backdropRef = useRef(null);
  const topBarRef = useRef(null);
  const brandRef = useRef(null);
  const countRef = useRef(null);
  const bottomTrackRef = useRef(null);
  const carRef = useRef(null);
  const lineRef = useRef(null);
  const barsRef = useRef([]);

  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const overlay = overlayRef.current;
    const backdrop = backdropRef.current;
    const topBar = topBarRef.current;
    const brand = brandRef.current;
    const countEl = countRef.current;
    const bottomTrack = bottomTrackRef.current;
    const car = carRef.current;
    const line = lineRef.current;

    if (!overlay || !backdrop || !topBar || !brand || !countEl || !bottomTrack || !car || !line) {
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    getSmoothScroll()?.stop();

    const unlockScroll = () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      getSmoothScroll()?.start();
    };

    const cleanupHeroOverrides = () => {
      const heroSection = document.getElementById('home');
      const heroSf16 = document.getElementById('hero-sf16');
      if (heroSection) gsap.set(heroSection, { clearProps: 'transform,opacity' });
      if (heroSf16) gsap.set(heroSf16, { clearProps: 'opacity' });
    };

    const finishLoader = () => {
      cleanupHeroOverrides();
      unlockScroll();
      setVisible(false);
      onComplete?.();
    };

    if (reducedMotion) {
      countEl.textContent = formatCount(MAX_COUNT);
      gsap.set(line, { scaleX: 1 });
      const timer = window.setTimeout(() => {
        setExiting(true);
        gsap.to(overlay, {
          opacity: 0,
          duration: 0.35,
          ease: 'power2.out',
          onComplete: finishLoader,
        });
      }, 450);

      return () => {
        window.clearTimeout(timer);
        cleanupHeroOverrides();
        unlockScroll();
      };
    }

    let disposed = false;
    let started = false;
    let mainTl = null;
    let morphTl = null;
    let chargeTween = null;

    // Ensure Lenis stays paused while Loader covers viewport
    const stopRaf = window.requestAnimationFrame(() => {
      if (!disposed) getSmoothScroll()?.stop();
    });

    // Continuous battery-style sequential charging across the 3 top-right slanted bars
    const bars = barsRef.current.filter(Boolean);
    const chargeState = { step: 0 };
    const updateBatteryBars = (stepVal) => {
      bars.forEach((bar, index) => {
        const lit = index < Math.floor(stepVal);
        const charging = index === Math.floor(stepVal);
        bar.style.opacity = lit ? '1' : charging ? '0.68' : '0.22';
        bar.style.transform = lit ? 'skewX(-18deg) scaleY(1)' : 'skewX(-18deg) scaleY(0.86)';
      });
    };

    updateBatteryBars(1);
    chargeTween = gsap.to(chargeState, {
      step: 3.99,
      duration: 0.95,
      repeat: -1,
      ease: 'none',
      onUpdate: () => updateBatteryBars(chargeState.step),
    });

    const startSequence = () => {
      if (disposed || started) return;
      started = true;

      const viewportW = window.innerWidth || 1280;
      const trackRect = bottomTrack.getBoundingClientRect();
      const trackW = trackRect.width || Math.max(320, viewportW - 48);
      const carRect = car.getBoundingClientRect();
      const carW = carRect.width || 220;
      const endX = Math.max(0, trackW - carW);

      // Keep the glowing white line starting right under the car's rear axle and finishing flush at right end
      const startLineScale = Math.min(0.35, Math.max(0.06, (carW * 0.28) / trackW));
      const progressState = { value: MIN_COUNT, lineScale: startLineScale };

      gsap.set(car, { x: 0 });
      gsap.set(line, { scaleX: startLineScale });
      countEl.textContent = formatCount(MIN_COUNT);

      mainTl = gsap.timeline();

      // Phase 1: Synchronized 01 -> 16 counter, car sprint, and white ground line completion
      mainTl.to(progressState, {
        value: MAX_COUNT,
        lineScale: 1,
        duration: 2.35,
        ease: 'power2.inOut',
        onUpdate: () => {
          const nextCount = Math.min(MAX_COUNT, Math.max(MIN_COUNT, Math.round(progressState.value)));
          countEl.textContent = formatCount(nextCount);
          line.style.transform = `scaleX(${progressState.lineScale.toFixed(4)})`;
        },
      }, 0);

      mainTl.to(car, {
        x: endX,
        duration: 2.35,
        ease: 'power2.inOut',
      }, 0);

      // Phase 2: Car reaches track end & SF 16 locks full battery charge
      mainTl.add(() => {
        chargeTween?.kill();
        bars.forEach((bar) => {
          bar.style.opacity = '1';
          bar.style.transform = 'skewX(-18deg) scaleY(1)';
        });
        countEl.textContent = formatCount(MAX_COUNT);
        line.style.transform = 'scaleX(1)';
      });

      // Phase 3: Car dashes off right edge while top UI & track line gracefully clear for the Hero morph
      mainTl.to(car, {
        x: trackW + 60,
        opacity: 0,
        duration: 0.34,
        ease: 'power3.in',
        delay: 0.14,
      });

      mainTl.to([topBar, bottomTrack], {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.out',
      }, '<+0.06');

      // Phase 4: Morph Loader into Home Hero (SF 16 glides cleanly onto Hero's #hero-sf16 + Hero settles in)
      mainTl.add(() => {
        setExiting(true);
        const heroSection = document.getElementById('home');
        const heroSf16 = document.getElementById('hero-sf16');
        if (!heroSection || !heroSf16) {
          finishLoader();
          return;
        }

        // Measure Hero resting position BEFORE applying entry zoom scale so landing coordinates are pixel-exact
        const sourceRect = brand.getBoundingClientRect();
        const targetRect = heroSf16.getBoundingClientRect();
        const dx = (targetRect.left + targetRect.width / 2) - (sourceRect.left + sourceRect.width / 2);
        const dy = (targetRect.top + targetRect.height / 2) - (sourceRect.top + sourceRect.height / 2);
        const targetScale = targetRect.height > 0 && sourceRect.height > 0
          ? targetRect.height / sourceRect.height
          : 0.9;

        // Prime Hero subtly zoomed-in underneath while hiding Hero's duplicate SF 16 during flight
        gsap.set(heroSf16, { opacity: 0 });
        gsap.set(heroSection, { scale: 1.06, opacity: 0.25, transformOrigin: '50% 50%' });

        morphTl = gsap.timeline({ onComplete: finishLoader });

        morphTl.to(backdrop, {
          opacity: 0,
          scale: 1.05,
          duration: 0.78,
          ease: 'power3.inOut',
        }, 0);

        morphTl.to(heroSection, {
          scale: 1,
          opacity: 1,
          duration: 0.85,
          ease: 'power3.out',
        }, 0);

        morphTl.to(brand, {
          x: dx,
          y: dy,
          scale: targetScale,
          duration: 0.78,
          ease: 'expo.inOut',
        }, 0);

        // Pixel-exact handoff from Loader SF 16 to Hero #hero-sf16
        morphTl.set(heroSf16, { opacity: 1 }, 0.74);
        morphTl.to(brand, {
          opacity: 0,
          duration: 0.14,
          ease: 'power1.out',
        }, 0.74);
      });
    };

    const readinessPromises = [];
    if (document.fonts?.ready) {
      readinessPromises.push(document.fonts.ready);
    }
    if (!car.complete) {
      readinessPromises.push(
        new Promise((resolve) => {
          car.addEventListener('load', resolve, { once: true });
          car.addEventListener('error', resolve, { once: true });
        })
      );
    }

    const fallbackTimer = window.setTimeout(startSequence, 450);
    Promise.all(readinessPromises).then(() => {
      window.clearTimeout(fallbackTimer);
      startSequence();
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(stopRaf);
      window.clearTimeout(fallbackTimer);
      chargeTween?.kill();
      mainTl?.kill();
      morphTl?.kill();
      cleanupHeroOverrides();
      unlockScroll();
    };
  }, [onComplete]);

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
      {/* Maroon Backdrop Layer (crossfades cleanly into Hero during morph) */}
      <div
        ref={backdropRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[#c30e19] will-change-transform"
      />

      {/* Top Row: Left label + Right charging slanted battery bars */}
      <div ref={topBarRef} className="relative z-10 w-full flex items-center justify-between">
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
              className="block w-[2.5px] h-[14px] bg-white rounded-[1px] origin-bottom transition-opacity duration-150 will-change-transform"
              style={{ transform: 'skewX(-18deg)' }}
            />
          ))}
        </div>
      </div>

      {/* Center Display: SF 01 -> SF 16 (morphs directly into #hero-sf16) */}
      <div className="relative z-10 flex items-center justify-center">
        <div
          ref={brandRef}
          className="font-['eurolt'] font-normal not-italic uppercase tracking-[-0.06em] leading-[0.82] text-[clamp(2.6rem,5.2vw,4.8rem)] text-white inline-flex items-baseline gap-[0.22em] will-change-transform origin-center"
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
            src="/images/loadercar.png"
            alt=""
            draggable="false"
            className="relative z-10 block h-[clamp(38px,5.1vw,66px)] w-auto max-w-none object-contain translate-y-[3px] will-change-transform drop-shadow-[0_4px_8px_rgba(0,0,0,0.4)]"
          />
        </div>

        {/* Continuous bottom white line completing beneath the car */}
        <div className="relative z-0 w-full h-[2px] bg-white/15 overflow-hidden rounded-full">
          <div
            ref={lineRef}
            className="h-full w-full bg-white origin-left will-change-transform"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </div>
  );
};

export default Loader;
