import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { createLoaderMorphProgram } from '../shaders/loaderMorphShader';
import { getSmoothScroll } from '../utils/smoothScroll';

const MIN_COUNT = 1;
const MAX_COUNT = 16;

const formatCount = (num) => String(num).padStart(2, '0');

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

  const [visible, setVisible] = useState(true);
  const [exiting, setExiting] = useState(false);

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
      gsap.set([topBar, brand], { opacity: 1 });
      gsap.set(line, { scaleX: 1 });
      const timer = window.setTimeout(() => {
        setExiting(true);
        onMorphStart?.();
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
    let chargeTween = null;
    let morphRafId = 0;

    // Initialize TrackShader-inspired liquid wave reveal WebGL context ahead of morph
    const gl =
      morphCanvas.getContext('webgl2', { antialias: true, alpha: true }) ||
      morphCanvas.getContext('webgl', { antialias: true, alpha: true });
    const program = gl ? createLoaderMorphProgram(gl) : null;
    let quadBuffer = null;
    let aPositionLoc = -1;
    let uniforms = null;

    if (gl && program) {
      quadBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );
      aPositionLoc = gl.getAttribLocation(program, 'aPosition');
      uniforms = {
        uResolution: gl.getUniformLocation(program, 'uResolution'),
        uProgress: gl.getUniformLocation(program, 'uProgress'),
        uTime: gl.getUniformLocation(program, 'uTime'),
      };
    }

    const syncMorphCanvas = () => {
      const rect = overlay.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (morphCanvas.width !== w || morphCanvas.height !== h) {
        morphCanvas.width = w;
        morphCanvas.height = h;
      }
      if (gl) {
        gl.viewport(0, 0, w, h);
      }
    };

    const drawMorphWave = (progress, timeSec) => {
      if (!gl || !program || morphCanvas.width <= 0) return false;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(aPositionLoc);
      gl.vertexAttribPointer(aPositionLoc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(uniforms.uResolution, morphCanvas.width, morphCanvas.height);
      gl.uniform1f(uniforms.uProgress, progress);
      gl.uniform1f(uniforms.uTime, timeSec);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      return true;
    };

    const stopRaf = window.requestAnimationFrame(() => {
      if (!disposed) getSmoothScroll()?.stop();
    });

    // Battery-style sequential charging across the 3 top-right slanted bars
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

    const beginLerpedMorph = () => {
      if (disposed) return;
      setExiting(true);
      onMorphStart?.();

      const heroSection = document.getElementById('home');
      const heroSf16 = document.getElementById('hero-sf16');
      if (!heroSection || !heroSf16) {
        finishLoader();
        return;
      }

      syncMorphCanvas();
      const hasWebGL = drawMorphWave(0, performance.now() * 0.001);

      const sourceRect = brand.getBoundingClientRect();
      const targetRect = heroSf16.getBoundingClientRect();
      const dx = (targetRect.left + targetRect.width / 2) - (sourceRect.left + sourceRect.width / 2);
      const dy = (targetRect.top + targetRect.height / 2) - (sourceRect.top + sourceRect.height / 2);
      const targetScale = targetRect.height > 0 && sourceRect.height > 0
        ? targetRect.height / sourceRect.height
        : 0.9;

      // Once WebGL renders solid #c30e19 frame 0, remove CSS fallback so wave curtain alpha reveals cleanly
      if (hasWebGL) {
        backdrop.style.opacity = '0';
      }

      heroSf16.style.opacity = '0';
      heroSection.style.transformOrigin = '50% 50%';
      heroSection.style.transform = 'scale(1.045)';
      heroSection.style.opacity = '0.9';

      let rawP = 0;
      let smoothP = 0;
      let lastNow = performance.now();

      const stepMorph = (now) => {
        if (disposed) return;

        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
        lastNow = now;

        // Critically damped double-lerp matching TrackShaderSection fluid inertia:
        // zero initial velocity spike + buttery soft settle into #hero-sf16
        const rawRate = 1 - Math.exp(-3.5 * dt);
        const smoothRate = 1 - Math.exp(-5.8 * dt);
        rawP += (1 - rawP) * rawRate;
        smoothP += (rawP - smoothP) * smoothRate;

        if (smoothP >= 0.992) {
          smoothP = 1;
        }

        if (hasWebGL) {
          drawMorphWave(smoothP, now * 0.001);
        } else {
          backdrop.style.opacity = `${(1 - smoothP).toFixed(4)}`;
        }

        const currentScale = 1 + (targetScale - 1) * smoothP;
        brand.style.transform = `translate3d(${(dx * smoothP).toFixed(2)}px, ${(dy * smoothP).toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;

        const heroScale = 1.045 - 0.045 * smoothP;
        const heroAlpha = 0.9 + 0.1 * smoothP;
        heroSection.style.transform = `scale(${heroScale.toFixed(4)})`;
        heroSection.style.opacity = `${heroAlpha.toFixed(4)}`;

        if (smoothP >= 1) {
          heroSf16.style.opacity = '1';
          gsap.to(brand, {
            opacity: 0,
            duration: 0.12,
            ease: 'power1.out',
            onComplete: finishLoader,
          });
          return;
        }

        morphRafId = window.requestAnimationFrame(stepMorph);
      };

      morphRafId = window.requestAnimationFrame(stepMorph);
    };

    const startSequence = () => {
      if (disposed || started) return;
      started = true;

      const viewportW = window.innerWidth || 1280;
      const trackRect = bottomTrack.getBoundingClientRect();
      const trackW = trackRect.width || Math.max(320, viewportW - 48);
      const carRect = car.getBoundingClientRect();
      const carW = carRect.width || 220;
      const endX = Math.max(0, trackW - carW);

      const startLineScale = Math.min(0.35, Math.max(0.06, (carW * 0.28) / trackW));
      const progressState = { value: MIN_COUNT, lineScale: startLineScale };

      gsap.set(car, { x: 0 });
      gsap.set(line, { scaleX: startLineScale });
      countEl.textContent = formatCount(MIN_COUNT);
      gsap.to([topBar, brand], {
        opacity: 1,
        duration: 0.22,
        ease: 'power2.out',
      });

      mainTl = gsap.timeline({
        onComplete: beginLerpedMorph,
      });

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

      // Phase 2: Lock full battery charge at SF 16 + completed white line
      mainTl.add(() => {
        chargeTween?.kill();
        bars.forEach((bar) => {
          bar.style.opacity = '1';
          bar.style.transform = 'skewX(-18deg) scaleY(1)';
        });
        countEl.textContent = formatCount(MAX_COUNT);
        line.style.transform = 'scaleX(1)';
      });

      // Phase 3: Clear car, top bar & track line, then launch unified liquid wave + SF 16 lerp morph
      mainTl.to(car, {
        x: trackW + 60,
        opacity: 0,
        duration: 0.34,
        ease: 'power3.in',
        delay: 0.14,
      });

      mainTl.to([topBar, bottomTrack], {
        opacity: 0,
        duration: 0.28,
        ease: 'power2.out',
      }, '<+0.05');
    };

    const readinessPromises = [];
    if (document.fonts) {
      if (typeof document.fonts.load === 'function') {
        readinessPromises.push(
          Promise.allSettled([
            document.fonts.load('400 48px eurolt'),
            document.fonts.load('600 14px inter'),
          ])
        );
      }
      if (document.fonts.ready) {
        readinessPromises.push(document.fonts.ready);
      }
    }
    if (!car.complete) {
      readinessPromises.push(
        new Promise((resolve) => {
          car.addEventListener('load', resolve, { once: true });
          car.addEventListener('error', resolve, { once: true });
        })
      );
    }

    const fallbackTimer = window.setTimeout(startSequence, 1800);
    Promise.all(readinessPromises).then(() => {
      window.clearTimeout(fallbackTimer);
      startSequence();
    });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(stopRaf);
      window.cancelAnimationFrame(morphRafId);
      window.clearTimeout(fallbackTimer);
      chargeTween?.kill();
      mainTl?.kill();
      if (gl && quadBuffer) gl.deleteBuffer(quadBuffer);
      if (gl && program) gl.deleteProgram(program);
      cleanupHeroOverrides();
      unlockScroll();
    };
  }, [onComplete, onMorphStart]);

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
              className="block w-[2.5px] h-[14px] bg-white rounded-[1px] origin-bottom transition-opacity duration-150 will-change-transform"
              style={{ transform: 'skewX(-18deg)' }}
            />
          ))}
        </div>
      </div>

      {/* Center Display: SF 01 -> SF 16 (falls & morphs with liquid wave into #hero-sf16) */}
      <div className="relative z-10 flex items-center justify-center">
        <div
          ref={brandRef}
          className="font-['eurolt'] font-normal not-italic uppercase tracking-[-0.06em] leading-[0.82] text-[clamp(2.6rem,5.2vw,4.8rem)] text-white inline-flex items-baseline gap-[0.22em] opacity-0 will-change-transform origin-center"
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
