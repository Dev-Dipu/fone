import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  createImageTexture,
  createProductTransitionProgram,
} from '../shaders/productTransitionShader';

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
    disposed: false,
    tween: null,
    rafId: 0,
    drawFrame: null,
    ensureTexture: null,
  });

  const configRef = useRef({
    parallaxSpeed,
    displacementStrength,
    chromaticStrength,
  });

  useEffect(() => {
    configRef.current = {
      parallaxSpeed,
      displacementStrength,
      chromaticStrength,
    };
    glStateRef.current.drawFrame?.(performance.now());
  }, [parallaxSpeed, displacementStrength, chromaticStrength]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const state = glStateRef.current;
    if (!wrapper || !canvas) return;

    state.disposed = false;
    const gl =
      canvas.getContext('webgl2', { antialias: true, alpha: false }) ||
      canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return;

    const program = createProductTransitionProgram(gl);
    if (!program) return;

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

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
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(aPositionLoc);
      gl.vertexAttribPointer(aPositionLoc, 2, gl.FLOAT, false, 0, 0);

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

      gl.drawArrays(gl.TRIANGLES, 0, 6);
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
        entry.texture = createImageTexture(gl, img);
        entry.ready = true;
        drawFrame(performance.now());
      };
      img.src = url;
    };

    const syncSize = () => {
      const rect = wrapper.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));

      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        gl.viewport(0, 0, nextW, nextH);
      }
    };

    const updateParallax = () => {
      const speed = configRef.current.parallaxSpeed;
      if (!speed || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        state.parallaxY = 0;
        return;
      }

      const rect = wrapper.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const total = (vh + rect.height) * 0.5;
      if (total <= 0) return;

      const normalized = Math.min(
        Math.max((rect.top + rect.height * 0.5 - vh * 0.5) / total, -1),
        1
      );
      state.parallaxY = normalized * Math.min(Math.abs(speed), 0.1);
    };

    const scheduleDraw = () => {
      if (state.disposed || state.rafId) return;
      state.rafId = window.requestAnimationFrame((timeMs) => {
        state.rafId = 0;
        if (state.isVisible) {
          updateParallax();
          drawFrame(timeMs);
        }
      });
    };

    state.gl = gl;
    state.program = program;
    state.quadBuffer = quadBuffer;
    state.uniforms = uniforms;
    state.textures = new Map();
    state.drawFrame = drawFrame;
    state.ensureTexture = ensureTexture;

    initialSrcsRef.current.forEach(ensureTexture);
    syncSize();
    updateParallax();
    drawFrame(performance.now());

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      updateParallax();
      if (state.isVisible) drawFrame(performance.now());
    });
    resizeObserver.observe(wrapper);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        state.isVisible = entry ? entry.isIntersecting : true;
        if (state.isVisible) {
          scheduleDraw();
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(wrapper);

    window.addEventListener('scroll', scheduleDraw, { passive: true });

    const texturesRef = state.textures;

    return () => {
      state.disposed = true;
      state.tween?.kill();
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener('scroll', scheduleDraw);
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
