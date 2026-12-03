import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { createFooterShaderProgram } from '../shaders/footerBgShader';
import {
  createQuadBuffer,
  createTexture2D,
  createWebGLContext,
  drawFullscreenQuad,
  syncCanvasResolution,
} from '../shaders/webglUtils';
import { clamp01 } from '../utils/math';

const BG_SRC = '/images/red-bg-footer.webp';

const FooterBgShader = ({ parallaxRef }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const motionScaleRef = useRef(reducedMotion ? 0 : 1);

  useEffect(() => {
    motionScaleRef.current = reducedMotion ? 0 : 1;
  }, [reducedMotion]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    const gl = createWebGLContext(canvas, { antialias: true, alpha: false });
    if (!gl) return undefined;

    const program = createFooterShaderProgram(gl);
    if (!program) return undefined;

    const quadBuffer = createQuadBuffer(gl);
    const aPositionLoc = gl.getAttribLocation(program, 'aPosition');

    const uniforms = {
      uTexture: gl.getUniformLocation(program, 'uTexture'),
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uImageResolution: gl.getUniformLocation(program, 'uImageResolution'),
      uMouse: gl.getUniformLocation(program, 'uMouse'),
      uMouseVel: gl.getUniformLocation(program, 'uMouseVel'),
      uHover: gl.getUniformLocation(program, 'uHover'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uParallaxY: gl.getUniformLocation(program, 'uParallaxY'),
      uMotionScale: gl.getUniformLocation(program, 'uMotionScale'),
    };

    const state = {
      texture: null,
      imgWidth: 1280,
      imgHeight: 720,
      loaded: false,
      loadingStarted: false,
      visible: false,
      disposed: false,
      rafId: 0,
      mouseX: 0.5,
      mouseY: 0.5,
      targetMouseX: 0.5,
      targetMouseY: 0.5,
      velX: 0,
      velY: 0,
      hover: 0,
      targetHover: 0,
    };

    const syncSize = () => syncCanvasResolution(canvas, container, gl);

    const renderFrame = (timeMs) => {
      if (state.disposed || !state.loaded || !state.texture || canvas.width <= 0) return;

      const prevX = state.mouseX;
      const prevY = state.mouseY;
      state.mouseX += (state.targetMouseX - state.mouseX) * 0.09;
      state.mouseY += (state.targetMouseY - state.mouseY) * 0.09;
      state.velX += (state.mouseX - prevX - state.velX) * 0.18;
      state.velY += (state.mouseY - prevY - state.velY) * 0.18;
      state.hover += (state.targetHover - state.hover) * 0.08;

      const parallaxY = parallaxRef?.current ?? 0;

      gl.useProgram(program);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, state.texture);
      gl.uniform1i(uniforms.uTexture, 0);

      gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
      gl.uniform2f(uniforms.uImageResolution, state.imgWidth, state.imgHeight);
      gl.uniform2f(uniforms.uMouse, state.mouseX, state.mouseY);
      gl.uniform2f(uniforms.uMouseVel, state.velX, state.velY);
      gl.uniform1f(uniforms.uHover, state.hover);
      gl.uniform1f(uniforms.uTime, timeMs * 0.001);
      gl.uniform1f(uniforms.uParallaxY, parallaxY);
      gl.uniform1f(uniforms.uMotionScale, motionScaleRef.current);

      drawFullscreenQuad(gl, quadBuffer, aPositionLoc);
    };

    const stopLoop = () => {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
    };

    const tick = (timeMs) => {
      state.rafId = 0;
      if (state.disposed || !state.visible) return;
      renderFrame(timeMs);
      state.rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (!state.disposed && state.visible && state.loaded && !state.rafId) {
        state.rafId = window.requestAnimationFrame(tick);
      }
    };

    const loadBackgroundTexture = () => {
      if (state.loadingStarted || state.disposed) return;
      state.loadingStarted = true;
      const img = new Image();
      img.onload = () => {
        if (state.disposed) return;
        state.imgWidth = img.naturalWidth || 1280;
        state.imgHeight = img.naturalHeight || 720;
        state.texture = createTexture2D(gl, img);
        state.loaded = true;
        syncSize();
        renderFrame(performance.now());
        startLoop();
      };
      img.src = BG_SRC;
    };

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      if (state.visible) renderFrame(performance.now());
    });
    resizeObserver.observe(container);

    const preloadObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          loadBackgroundTexture();
          preloadObserver.disconnect();
        }
      },
      { rootMargin: '800px 0px' }
    );
    preloadObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        state.visible = entry ? entry.isIntersecting : false;
        if (state.visible) {
          loadBackgroundTexture();
          renderFrame(performance.now());
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(container);

    // Listen on parent <footer> so text/links & driver image above don't block cursor interaction
    const footerEl = container.closest('footer') || container;
    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      state.targetMouseX = clamp01((e.clientX - rect.left) / rect.width);
      state.targetMouseY = clamp01((e.clientY - rect.top) / rect.height);
      state.targetHover = 1;
    };
    const handlePointerLeave = () => {
      state.targetHover = 0;
    };

    footerEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    footerEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    syncSize();

    return () => {
      state.disposed = true;
      stopLoop();
      resizeObserver.disconnect();
      preloadObserver.disconnect();
      intersectionObserver.disconnect();
      footerEl.removeEventListener('pointermove', handlePointerMove);
      footerEl.removeEventListener('pointerleave', handlePointerLeave);
      if (state.texture) gl.deleteTexture(state.texture);
      gl.deleteBuffer(quadBuffer);
      gl.deleteProgram(program);
    };
  }, [parallaxRef]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 bg-[url('/images/red-bg-footer.webp')] bg-cover bg-center"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default FooterBgShader;
