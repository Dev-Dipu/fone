import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '../animations/gsap';
import CircuitTrackSvg from '../components/CircuitTrackSvg';
import ScrambleText from '../components/ScrambleText';
import { SECTION_IDS } from '../data/navigation';
import {
  TOTAL_LAP_MS,
  TRACK_IMAGE_SIZE,
  TRACK_IMAGE_SRC,
  TRACK_SVG_VIEWBOX,
  formatLapTime,
} from '../data/trackCircuit';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import {
  createTrackShaderProgram,
  drawTrackSplitMask,
} from '../shaders/trackSplitShader';
import {
  createQuadBuffer,
  createTexture2D,
  createWebGLContext,
  drawFullscreenQuad,
  syncCanvasResolution,
} from '../shaders/webglUtils';
import { clamp01, smoothstep } from '../utils/math';

const TrackShaderSection = ({
  initialProgress = 0,
  grayscaleAmount = 1,
  monoContrast = 0.9,
  monoBrightness = 0.84,
}) => {
  const sectionRef = useRef(null);
  const canvasRef = useRef(null);
  const svgRef = useRef(null);
  const pathRef = useRef(null);
  const dotRef = useRef(null);
  const flagRef = useRef(null);
  const lapTimeRef = useRef(null);
  const rightCopyRef = useRef(null);

  const reducedMotion = usePrefersReducedMotion();

  const shaderParamsRef = useRef({
    targetProgress: clamp01(initialProgress),
    smoothedProgress: clamp01(initialProgress),
    lastDomProgress: -1,
    grayscaleAmount,
    monoContrast,
    monoBrightness,
    motionScale: reducedMotion ? 0 : 1,
    startNormY: 0.88,
    endNormY: 0.09,
    svgScale: 1,
    svgOffsetTopPx: 0,
    sectionHeightPx: 1,
    pathLength: 0,
  });

  useEffect(() => {
    shaderParamsRef.current.grayscaleAmount = grayscaleAmount;
    shaderParamsRef.current.monoContrast = monoContrast;
    shaderParamsRef.current.monoBrightness = monoBrightness;
    shaderParamsRef.current.motionScale = reducedMotion ? 0 : 1;
  }, [grayscaleAmount, monoContrast, monoBrightness, reducedMotion]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const svg = svgRef.current;
    const path = pathRef.current;
    if (!section || !canvas || !svg || !path) return undefined;

    const totalLen = path.getTotalLength();
    shaderParamsRef.current.pathLength = totalLen;
    shaderParamsRef.current.lastDomProgress = -1;
    path.style.strokeDasharray = `${totalLen}`;

    const gl = createWebGLContext(canvas, { antialias: true, alpha: false });
    const program = gl ? createTrackShaderProgram(gl) : null;
    let quadBuffer = null;
    let uniforms = null;
    let aPositionLoc = -1;

    if (gl && program) {
      quadBuffer = createQuadBuffer(gl);
      aPositionLoc = gl.getAttribLocation(program, 'aPosition');
      uniforms = {
        uTexture: gl.getUniformLocation(program, 'uTexture'),
        uMask: gl.getUniformLocation(program, 'uMask'),
        uResolution: gl.getUniformLocation(program, 'uResolution'),
        uImageResolution: gl.getUniformLocation(program, 'uImageResolution'),
        uTime: gl.getUniformLocation(program, 'uTime'),
        uRevealProgress: gl.getUniformLocation(program, 'uRevealProgress'),
        uWaterY: gl.getUniformLocation(program, 'uWaterY'),
        uGrayscaleAmount: gl.getUniformLocation(program, 'uGrayscaleAmount'),
        uMonoContrast: gl.getUniformLocation(program, 'uMonoContrast'),
        uMonoBrightness: gl.getUniformLocation(program, 'uMonoBrightness'),
        uMotionScale: gl.getUniformLocation(program, 'uMotionScale'),
      };
    }

    const maskCanvas = document.createElement('canvas');
    let imageTexture = null;
    let maskTexture = null;
    let imageLoaded = false;
    let imageLoadingStarted = false;
    let isVisible = false;
    let disposed = false;
    let rafId = 0;

    const imgResolution = { ...TRACK_IMAGE_SIZE };

    const updateMaskTexture = () => {
      if (disposed || canvas.width <= 0 || canvas.height <= 0) return;
      maskCanvas.width = canvas.width;
      maskCanvas.height = canvas.height;
      const metrics = drawTrackSplitMask(maskCanvas, section, svg, path);
      if (metrics) {
        shaderParamsRef.current.startNormY = metrics.startNormY;
        shaderParamsRef.current.endNormY = metrics.endNormY;
        shaderParamsRef.current.svgScale = metrics.svgScale;
        shaderParamsRef.current.svgOffsetTopPx = metrics.svgOffsetTopPx;
        shaderParamsRef.current.sectionHeightPx = metrics.sectionHeightPx;
      }

      if (!gl || !program) return;
      if (!maskTexture) {
        maskTexture = createTexture2D(gl, maskCanvas);
      } else {
        gl.bindTexture(gl.TEXTURE_2D, maskTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
      }
    };

    const syncCanvasSize = () => {
      syncCanvasResolution(canvas, section, gl);
      updateMaskTexture();
    };

    const computeWaterLevelY = (p, tipSvgY) => {
      const { startNormY, endNormY, svgScale, svgOffsetTopPx, sectionHeightPx } =
        shaderParamsRef.current;
      if (p <= 0.001) return 1.08;
      if (p >= 0.998) return -0.15;

      if (p < 0.06) {
        const t = p / 0.06;
        return 1.08 + (startNormY - 1.08) * t;
      }
      if (p > 0.94) {
        const t = (p - 0.94) / 0.06;
        return endNormY + (-0.15 - endNormY) * t;
      }

      if (sectionHeightPx > 0 && TRACK_SVG_VIEWBOX.height > 0) {
        return (svgOffsetTopPx + tipSvgY * svgScale) / sectionHeightPx;
      }
      return startNormY;
    };

    let lastTipSvgY = 631.944;
    const syncDomVisuals = (p) => {
      if (Math.abs(p - shaderParamsRef.current.lastDomProgress) < 0.00005) {
        return lastTipSvgY;
      }
      shaderParamsRef.current.lastDomProgress = p;

      const len = shaderParamsRef.current.pathLength;
      path.style.strokeDashoffset = `${len * (1 - p)}`;

      const pt = path.getPointAtLength(clamp01(p) * len);
      lastTipSvgY = pt.y;

      if (dotRef.current) {
        dotRef.current.setAttribute('cx', `${pt.x}`);
        dotRef.current.setAttribute('cy', `${pt.y}`);
        const dotAlpha = smoothstep(0.0, 0.03, p) * (1 - smoothstep(0.96, 1.0, p));
        dotRef.current.style.opacity = `${dotAlpha}`;
      }

      if (flagRef.current) {
        flagRef.current.style.opacity = `${0.3 + 0.7 * smoothstep(0.92, 1.0, p)}`;
      }

      if (lapTimeRef.current) {
        lapTimeRef.current.textContent = formatLapTime(p * TOTAL_LAP_MS);
      }

      if (rightCopyRef.current) {
        rightCopyRef.current.style.opacity = `${0.35 + 0.65 * smoothstep(0.18, 0.48, p)}`;
      }

      return pt.y;
    };

    const renderFrame = (timeMs) => {
      if (disposed) return false;

      const params = shaderParamsRef.current;
      const diff = params.targetProgress - params.smoothedProgress;
      const isConverging = !reducedMotion && Math.abs(diff) >= 0.0003;

      params.smoothedProgress = isConverging
        ? params.smoothedProgress + diff * 0.22
        : params.targetProgress;

      const tipSvgY = syncDomVisuals(params.smoothedProgress);
      const waterY = computeWaterLevelY(params.smoothedProgress, tipSvgY);

      if (gl && program && imageLoaded && imageTexture && maskTexture) {
        gl.useProgram(program);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, imageTexture);
        gl.uniform1i(uniforms.uTexture, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, maskTexture);
        gl.uniform1i(uniforms.uMask, 1);

        gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
        gl.uniform2f(uniforms.uImageResolution, imgResolution.width, imgResolution.height);
        gl.uniform1f(uniforms.uTime, timeMs * 0.001);
        gl.uniform1f(uniforms.uRevealProgress, params.smoothedProgress);
        gl.uniform1f(uniforms.uWaterY, waterY);
        gl.uniform1f(uniforms.uGrayscaleAmount, params.grayscaleAmount);
        gl.uniform1f(uniforms.uMonoContrast, params.monoContrast);
        gl.uniform1f(uniforms.uMonoBrightness, params.monoBrightness);
        gl.uniform1f(uniforms.uMotionScale, params.motionScale);

        drawFullscreenQuad(gl, quadBuffer, aPositionLoc);
      }

      const activeWaveMidState =
        !reducedMotion && params.smoothedProgress > 0.001 && params.smoothedProgress < 0.998;
      return isConverging || activeWaveMidState;
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (timeMs) => {
      rafId = 0;
      if (disposed || !isVisible) return;
      const needsNextFrame = renderFrame(timeMs);
      if (needsNextFrame && isVisible) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const requestTick = () => {
      if (!disposed && isVisible && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const loadTrackTexture = () => {
      if (imageLoadingStarted || disposed) return;
      imageLoadingStarted = true;
      const img = new Image();
      img.onload = () => {
        if (disposed) return;
        imgResolution.width = img.naturalWidth || TRACK_IMAGE_SIZE.width;
        imgResolution.height = img.naturalHeight || TRACK_IMAGE_SIZE.height;
        if (gl && program) {
          imageTexture = createTexture2D(gl, img);
        }
        imageLoaded = true;
        syncCanvasSize();
        ScrollTrigger.refresh();
        renderFrame(performance.now());
        requestTick();
      };
      img.src = TRACK_IMAGE_SRC;
    };

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      renderFrame(performance.now());
    });
    resizeObserver.observe(section);
    resizeObserver.observe(svg);

    const preloadObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          loadTrackTexture();
          preloadObserver.disconnect();
        }
      },
      { rootMargin: '800px 0px' }
    );
    preloadObserver.observe(section);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry ? entry.isIntersecting : false;
        if (isVisible) {
          loadTrackTexture();
          const needsMore = renderFrame(performance.now());
          if (needsMore) requestTick();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(section);

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: '+=240%',
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          // Complete track & water-flow by 85% of pinned scroll so animation settles cleanly before unpinning
          const mappedProgress = clamp01(self.progress / 0.85);
          shaderParamsRef.current.targetProgress = Math.max(
            clamp01(initialProgress),
            mappedProgress
          );
          requestTick();
        },
      });
    });

    mm.add('(prefers-reduced-motion: reduce)', () => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 80%',
        end: 'top 20%',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          shaderParamsRef.current.targetProgress = Math.max(
            clamp01(initialProgress),
            self.progress
          );
          renderFrame(performance.now());
        },
      });
    });

    syncCanvasSize();
    syncDomVisuals(shaderParamsRef.current.smoothedProgress);

    return () => {
      disposed = true;
      stopLoop();
      mm.revert();
      resizeObserver.disconnect();
      preloadObserver.disconnect();
      intersectionObserver.disconnect();
      if (gl) {
        if (imageTexture) gl.deleteTexture(imageTexture);
        if (maskTexture) gl.deleteTexture(maskTexture);
        if (quadBuffer) gl.deleteBuffer(quadBuffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [initialProgress, reducedMotion]);

  return (
    <section
      id={SECTION_IDS.ABOUT}
      ref={sectionRef}
      aria-label="Precision lap circuit showcase"
      className="relative w-full h-dvh min-h-[560px] overflow-hidden bg-[#111] bg-[url('/images/ogcolorbg.webp')] bg-cover bg-center select-none"
    >
      {/* WebGL Water-Flow Shader Split Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full block pointer-events-none z-0"
      />

      {/* Circuit Track SVG Overlay */}
      <CircuitTrackSvg
        svgRef={svgRef}
        pathRef={pathRef}
        dotRef={dotRef}
        flagRef={flagRef}
      />

      {/* Top-Left Telemetry & Statement */}
      <div className="relative z-20 pt-[clamp(22px,7.8%,56px)] pl-[clamp(16px,3.2vw,48px)] max-w-[56%] sm:max-w-none drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
        <p className="text-[clamp(12px,3.4vw,16px)] sm:text-[clamp(12px,1.75vw,24px)] font-semibold tracking-[-0.03em] leading-[1.08] text-white">
          <ScrambleText
            text={'Precision meets passion.\nEvery detail engineered for\nthe love of speed.'}
          />
        </p>

        <p className="mt-3 sm:mt-4 text-[clamp(11px,3.1vw,14px)] sm:text-[clamp(11px,1.55vw,20px)] font-semibold uppercase tracking-[-0.025em] leading-none text-white">
          <ScrambleText text="LAP TIME / 01" />
        </p>

        <p
          ref={lapTimeRef}
          className="mt-1.5 sm:mt-2.5 text-[clamp(11px,3.1vw,14px)] sm:text-[clamp(11px,1.55vw,20px)] font-semibold tabular-nums tracking-[-0.025em] leading-none text-white"
        >
          0:00.000
        </p>
      </div>

      {/* Right-Middle Statement */}
      <div
        ref={rightCopyRef}
        className="absolute top-[58%] sm:top-[60.5%] right-[clamp(16px,3.2vw,48px)] z-20 text-right max-w-[52%] sm:max-w-none drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]"
      >
        <p className="text-[clamp(12px,3.4vw,16px)] sm:text-[clamp(12px,1.75vw,24px)] font-semibold tracking-[-0.03em] leading-[1.08] text-white">
          <ScrambleText
            text={'Driven by passion,\ndefined by precision.\nEvery second counts.'}
          />
        </p>
      </div>
    </section>
  );
};

export default TrackShaderSection;
