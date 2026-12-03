import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '../animations/gsap';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { createProductTransitionProgram } from '../shaders/productTransitionShader';
import {
  createQuadBuffer,
  createTexture2D,
  createWebGLContext,
  drawFullscreenQuad,
  syncCanvasResolution,
} from '../shaders/webglUtils';
import { clamp } from '../utils/math';

const ShaderTransitionMedia = ({
  src,
  preloadSrcs = [],
  direction = 1,
  parallaxSpeed = 0,
  displacementStrength = 0.12,
  chromaticStrength = 0.012,
  duration = 0.95,
  className = '',
}) => {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  const initialSrcsRef = useRef([src, ...preloadSrcs]);
  const glStateRef = useRef({
    gl: null,
    program: null,
    quadBuffer: null,
    uniforms: null,
    textures: new Map(),
    fromSrc: src,
    toSrc: src,
    direction: direction >= 0 ? 1 : -1,
    progress: 1,
    parallaxY: 0,
    isVisible: true,
    hasPreloaded: false,
    disposed: false,
    tween: null,
    drawFrame: null,
    ensureTexture: null,
  });

  const configRef = useRef({
    parallaxSpeed,
    displacementStrength,
    chromaticStrength,
    reducedMotion,
  });

  useEffect(() => {
    configRef.current = {
      parallaxSpeed,
      displacementStrength,
      chromaticStrength,
      reducedMotion,
    };
    if (reducedMotion) {
      glStateRef.current.parallaxY = 0;
    }
    glStateRef.current.drawFrame?.(performance.now());
  }, [parallaxSpeed, displacementStrength, chromaticStrength, reducedMotion]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const state = glStateRef.current;
    if (!wrapper || !canvas) return undefined;

    state.disposed = false;
    const gl = createWebGLContext(canvas, { antialias: true, alpha: false });
    if (!gl) return undefined;

    const program = createProductTransitionProgram(gl);
    if (!program) return undefined;

    const quadBuffer = createQuadBuffer(gl);
    const aPositionLoc = gl.getAttribLocation(program, 'aPosition');
    const uniforms = {
      uTexFrom: gl.getUniformLocation(program, 'uTexFrom'),
      uTexTo: gl.getUniformLocation(program, 'uTexTo'),
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uFromResolution: gl.getUniformLocation(program, 'uFromResolution'),
      uToResolution: gl.getUniformLocation(program, 'uToResolution'),
      uProgress: gl.getUniformLocation(program, 'uProgress'),
      uDirection: gl.getUniformLocation(program, 'uDirection'),
      uParallaxY: gl.getUniformLocation(program, 'uParallaxY'),
      uOverscan: gl.getUniformLocation(program, 'uOverscan'),
      uDisplacementStrength: gl.getUniformLocation(program, 'uDisplacementStrength'),
      uChromaticStrength: gl.getUniformLocation(program, 'uChromaticStrength'),
      uTime: gl.getUniformLocation(program, 'uTime'),
    };

    const drawFrame = (timeMs) => {
      if (state.disposed) return;

      const toEntry = state.textures.get(state.toSrc);
      const fromEntry = state.textures.get(state.fromSrc);
      const activeTo = toEntry?.ready ? toEntry : fromEntry?.ready ? fromEntry : null;
      const activeFrom = fromEntry?.ready ? fromEntry : activeTo;
      if (!activeTo || !activeFrom || canvas.width <= 0 || canvas.height <= 0) return;

      const { parallaxSpeed: speed, displacementStrength: disp, chromaticStrength: chroma } =
        configRef.current;
      const overscan = 1 + Math.min(Math.abs(speed), 0.1) * 2.2;

      gl.useProgram(program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, activeFrom.texture);
      gl.uniform1i(uniforms.uTexFrom, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, activeTo.texture);
      gl.uniform1i(uniforms.uTexTo, 1);

      gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
      gl.uniform2f(uniforms.uFromResolution, activeFrom.width, activeFrom.height);
      gl.uniform2f(uniforms.uToResolution, activeTo.width, activeTo.height);
      gl.uniform1f(uniforms.uProgress, state.progress);
      gl.uniform1f(uniforms.uDirection, state.direction);
      gl.uniform1f(uniforms.uParallaxY, state.parallaxY);
      gl.uniform1f(uniforms.uOverscan, overscan);
      gl.uniform1f(uniforms.uDisplacementStrength, disp);
      gl.uniform1f(uniforms.uChromaticStrength, chroma);
      gl.uniform1f(uniforms.uTime, timeMs * 0.001);

      drawFullscreenQuad(gl, quadBuffer, aPositionLoc);
    };

    const ensureTexture = (url) => {
      if (!url || state.textures.has(url)) return;
      const entry = { texture: null, width: 1280, height: 720, ready: false };
      state.textures.set(url, entry);

      const img = new Image();
      img.onload = () => {
        if (state.disposed) return;
        entry.width = img.naturalWidth || 1280;
        entry.height = img.naturalHeight || 720;
        entry.texture = createTexture2D(gl, img);
        entry.ready = true;
        drawFrame(performance.now());
      };
      img.src = url;
    };

    const syncSize = () => syncCanvasResolution(canvas, wrapper, gl);

    state.gl = gl;
    state.program = program;
    state.quadBuffer = quadBuffer;
    state.uniforms = uniforms;
    state.textures = new Map();
    state.drawFrame = drawFrame;
    state.ensureTexture = ensureTexture;

    syncSize();

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      if (state.isVisible) drawFrame(performance.now());
    });
    resizeObserver.observe(wrapper);

    // Defer preloading all product variants until the section nears the viewport
    const preloadObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !state.hasPreloaded) {
          state.hasPreloaded = true;
          initialSrcsRef.current.forEach(ensureTexture);
          preloadObserver.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    preloadObserver.observe(wrapper);

    const visibilityObserver = new IntersectionObserver(
      ([entry]) => {
        state.isVisible = entry ? entry.isIntersecting : true;
        if (state.isVisible) {
          ensureTexture(state.toSrc);
          drawFrame(performance.now());
        }
      },
      { threshold: 0.01 }
    );
    visibilityObserver.observe(wrapper);

    // Only register ScrollTrigger parallax when parallaxSpeed is non-zero
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (!configRef.current.parallaxSpeed) return;

      ScrollTrigger.create({
        trigger: wrapper,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const maxShift = Math.min(Math.abs(configRef.current.parallaxSpeed), 0.1);
          const normalized = clamp(1 - self.progress * 2, -1, 1);
          state.parallaxY = normalized * maxShift;
          if (state.isVisible) {
            drawFrame(performance.now());
          }
        },
      });
    });

    const texturesRef = state.textures;

    return () => {
      state.disposed = true;
      state.tween?.kill();
      mm.revert();
      resizeObserver.disconnect();
      preloadObserver.disconnect();
      visibilityObserver.disconnect();
      for (const entry of texturesRef.values()) {
        if (entry.texture) gl.deleteTexture(entry.texture);
      }
      texturesRef.clear();
      gl.deleteBuffer(quadBuffer);
      gl.deleteProgram(program);
      state.gl = null;
      state.drawFrame = null;
      state.ensureTexture = null;
    };
  }, []);

  useEffect(() => {
    const state = glStateRef.current;
    if (!src || src === state.toSrc) return;

    state.ensureTexture?.(src);
    state.tween?.kill();
    state.fromSrc = state.toSrc;
    state.toSrc = src;
    state.direction = direction >= 0 ? 1 : -1;

    if (configRef.current.reducedMotion) {
      state.fromSrc = src;
      state.progress = 1;
      state.drawFrame?.(performance.now());
      return;
    }

    state.progress = 0;
    state.drawFrame?.(performance.now());

    const tweenTarget = { progress: 0 };
    state.tween = gsap.to(tweenTarget, {
      progress: 1,
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        state.progress = tweenTarget.progress;
        state.drawFrame?.(performance.now());
      },
      onComplete: () => {
        state.fromSrc = src;
        state.progress = 1;
        state.drawFrame?.(performance.now());
      },
    });
  }, [src, direction, duration]);

  return (
    <div
      ref={wrapperRef}
      style={{ backgroundImage: `url('${src}')` }}
      className={`bg-cover bg-center ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="w-full h-full block pointer-events-none"
      />
    </div>
  );
};

export default ShaderTransitionMedia;
