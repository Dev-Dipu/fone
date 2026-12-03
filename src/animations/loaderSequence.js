import { gsap } from './gsap';
import { SECTION_IDS } from '../data/navigation';
import { createLoaderMorphProgram } from '../shaders/loaderMorphShader';
import {
  createQuadBuffer,
  createWebGLContext,
  drawFullscreenQuad,
  syncCanvasResolution,
} from '../shaders/webglUtils';

export const LOADER_MIN_COUNT = 1;
export const LOADER_MAX_COUNT = 16;

const formatCount = (num) => String(num).padStart(2, '0');

/**
 * Orchestrates the SF 01 -> SF 16 car sprint timeline and critically damped
 * WebGL liquid wave curtain transition into #hero-sf16.
 */
export const startLoaderSequence = ({
  elements,
  reducedMotion,
  onMorphStart,
  onComplete,
  onExiting,
}) => {
  const { overlay, backdrop, morphCanvas, topBar, brand, countEl, bottomTrack, car, line, bars } =
    elements;

  const cleanupHeroOverrides = () => {
    const heroSection = document.getElementById(SECTION_IDS.HOME);
    const heroSf16 = document.getElementById(SECTION_IDS.HERO_TITLE);
    if (heroSection) gsap.set(heroSection, { clearProps: 'transform,opacity' });
    if (heroSf16) gsap.set(heroSf16, { clearProps: 'opacity' });
  };

  const finish = () => {
    cleanupHeroOverrides();
    onComplete?.();
  };

  if (reducedMotion) {
    countEl.textContent = formatCount(LOADER_MAX_COUNT);
    gsap.set([topBar, brand], { opacity: 1 });
    gsap.set(line, { scaleX: 1 });

    const timer = window.setTimeout(() => {
      onExiting?.();
      onMorphStart?.();
      gsap.to(overlay, {
        opacity: 0,
        duration: 0.35,
        ease: 'power2.out',
        onComplete: finish,
      });
    }, 450);

    return () => {
      window.clearTimeout(timer);
      gsap.killTweensOf(overlay);
      cleanupHeroOverrides();
    };
  }

  let disposed = false;
  let started = false;
  let mainTl = null;
  let chargeTween = null;
  let morphTickerFn = null;
  let resizeHandler = null;

  const gl = createWebGLContext(morphCanvas, { antialias: true, alpha: true });
  const program = gl ? createLoaderMorphProgram(gl) : null;
  let quadBuffer = null;
  let aPositionLoc = -1;
  let uniforms = null;

  if (gl && program) {
    quadBuffer = createQuadBuffer(gl);
    aPositionLoc = gl.getAttribLocation(program, 'aPosition');
    uniforms = {
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uProgress: gl.getUniformLocation(program, 'uProgress'),
      uTime: gl.getUniformLocation(program, 'uTime'),
    };
  }

  const syncMorphCanvas = () => syncCanvasResolution(morphCanvas, overlay, gl);

  const drawMorphWave = (progress, timeSec) => {
    if (!gl || !program || morphCanvas.width <= 0) return false;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniform2f(uniforms.uResolution, morphCanvas.width, morphCanvas.height);
    gl.uniform1f(uniforms.uProgress, progress);
    gl.uniform1f(uniforms.uTime, timeSec);
    drawFullscreenQuad(gl, quadBuffer, aPositionLoc);
    return true;
  };

  const updateBatteryBars = (stepVal) => {
    bars.forEach((bar, index) => {
      const lit = index < Math.floor(stepVal);
      const charging = index === Math.floor(stepVal);
      bar.style.opacity = lit ? '1' : charging ? '0.68' : '0.22';
      bar.style.transform = lit ? 'skewX(-18deg) scaleY(1)' : 'skewX(-18deg) scaleY(0.86)';
    });
  };

  const chargeState = { step: 0 };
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
    onExiting?.();
    onMorphStart?.();

    const heroSection = document.getElementById(SECTION_IDS.HOME);
    const heroSf16 = document.getElementById(SECTION_IDS.HERO_TITLE);
    if (!heroSection || !heroSf16) {
      finish();
      return;
    }

    syncMorphCanvas();
    const hasWebGL = drawMorphWave(0, performance.now() * 0.001);

    let morphTarget = (() => {
      const sourceRect = brand.getBoundingClientRect();
      const targetRect = heroSf16.getBoundingClientRect();
      return {
        dx: targetRect.left + targetRect.width / 2 - (sourceRect.left + sourceRect.width / 2),
        dy: targetRect.top + targetRect.height / 2 - (sourceRect.top + sourceRect.height / 2),
        targetScale:
          targetRect.height > 0 && sourceRect.height > 0
            ? targetRect.height / sourceRect.height
            : 0.9,
      };
    })();

    resizeHandler = () => {
      syncMorphCanvas();
      const currentTransform = brand.style.transform;
      brand.style.transform = 'none';
      const sourceRect = brand.getBoundingClientRect();
      const targetRect = heroSf16.getBoundingClientRect();
      brand.style.transform = currentTransform;
      morphTarget = {
        dx: targetRect.left + targetRect.width / 2 - (sourceRect.left + sourceRect.width / 2),
        dy: targetRect.top + targetRect.height / 2 - (sourceRect.top + sourceRect.height / 2),
        targetScale:
          targetRect.height > 0 && sourceRect.height > 0
            ? targetRect.height / sourceRect.height
            : 0.9,
      };
    };
    window.addEventListener('resize', resizeHandler, { passive: true });

    if (hasWebGL) {
      backdrop.style.opacity = '0';
    }

    heroSf16.style.opacity = '0';
    heroSection.style.transformOrigin = '50% 50%';
    heroSection.style.transform = 'scale(1.045)';
    heroSection.style.opacity = '0.9';

    let rawP = 0;
    let smoothP = 0;

    morphTickerFn = (_time, deltaMs) => {
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, deltaMs * 0.001));
      // Critically damped double-lerp: zero initial velocity spike + soft settle into #hero-sf16
      const rawRate = 1 - Math.exp(-3.5 * dt);
      const smoothRate = 1 - Math.exp(-5.8 * dt);
      rawP += (1 - rawP) * rawRate;
      smoothP += (rawP - smoothP) * smoothRate;

      if (smoothP >= 0.992) {
        smoothP = 1;
      }

      if (hasWebGL) {
        drawMorphWave(smoothP, performance.now() * 0.001);
      } else {
        backdrop.style.opacity = `${(1 - smoothP).toFixed(4)}`;
      }

      const currentScale = 1 + (morphTarget.targetScale - 1) * smoothP;
      brand.style.transform = `translate3d(${(morphTarget.dx * smoothP).toFixed(2)}px, ${(morphTarget.dy * smoothP).toFixed(2)}px, 0) scale(${currentScale.toFixed(4)})`;

      const heroScale = 1.045 - 0.045 * smoothP;
      const heroAlpha = 0.9 + 0.1 * smoothP;
      heroSection.style.transform = `scale(${heroScale.toFixed(4)})`;
      heroSection.style.opacity = `${heroAlpha.toFixed(4)}`;

      if (smoothP >= 1) {
        gsap.ticker.remove(morphTickerFn);
        morphTickerFn = null;
        heroSf16.style.opacity = '1';
        gsap.to(brand, {
          opacity: 0,
          duration: 0.12,
          ease: 'power1.out',
          onComplete: finish,
        });
      }
    };

    gsap.ticker.add(morphTickerFn);
  };

  const startSprint = () => {
    if (disposed || started) return;
    started = true;

    const viewportW = window.innerWidth || 1280;
    const trackRect = bottomTrack.getBoundingClientRect();
    const trackW = trackRect.width || Math.max(320, viewportW - 48);
    const carRect = car.getBoundingClientRect();
    const carW = carRect.width || 220;
    const endX = Math.max(0, trackW - carW);

    const startLineScale = Math.min(0.35, Math.max(0.06, (carW * 0.28) / trackW));
    const progressState = { value: LOADER_MIN_COUNT, lineScale: startLineScale };

    gsap.set(car, { x: 0 });
    gsap.set(line, { scaleX: startLineScale });
    countEl.textContent = formatCount(LOADER_MIN_COUNT);
    gsap.to([topBar, brand], {
      opacity: 1,
      duration: 0.22,
      ease: 'power2.out',
    });

    mainTl = gsap.timeline({
      onComplete: beginLerpedMorph,
    });

    mainTl
      .to(
        progressState,
        {
          value: LOADER_MAX_COUNT,
          lineScale: 1,
          duration: 2.35,
          ease: 'power2.inOut',
          onUpdate: () => {
            const nextCount = Math.min(
              LOADER_MAX_COUNT,
              Math.max(LOADER_MIN_COUNT, Math.round(progressState.value))
            );
            countEl.textContent = formatCount(nextCount);
            line.style.transform = `scaleX(${progressState.lineScale.toFixed(4)})`;
          },
        },
        0
      )
      .to(
        car,
        {
          x: endX,
          duration: 2.35,
          ease: 'power2.inOut',
        },
        0
      )
      .add(() => {
        chargeTween?.kill();
        bars.forEach((bar) => {
          bar.style.opacity = '1';
          bar.style.transform = 'skewX(-18deg) scaleY(1)';
        });
        countEl.textContent = formatCount(LOADER_MAX_COUNT);
        line.style.transform = 'scaleX(1)';
      })
      .to(car, {
        x: trackW + 60,
        opacity: 0,
        duration: 0.34,
        ease: 'power3.in',
        delay: 0.14,
      })
      .to(
        [topBar, bottomTrack],
        {
          opacity: 0,
          duration: 0.28,
          ease: 'power2.out',
        },
        '<+0.05'
      );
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

  const fallbackTimer = window.setTimeout(startSprint, 1800);
  Promise.all(readinessPromises).then(() => {
    window.clearTimeout(fallbackTimer);
    startSprint();
  });

  return () => {
    disposed = true;
    window.clearTimeout(fallbackTimer);
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    if (morphTickerFn) gsap.ticker.remove(morphTickerFn);
    chargeTween?.kill();
    mainTl?.kill();
    gsap.killTweensOf(brand);
    if (gl && quadBuffer) gl.deleteBuffer(quadBuffer);
    if (gl && program) gl.deleteProgram(program);
    cleanupHeroOverrides();
  };
};
