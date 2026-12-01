import { useEffect, useRef } from 'react';
import {
  createFooterShaderProgram,
  createFooterTexture,
} from '../shaders/footerBgShader';

const BG_SRC = '/images/red-bg-footer.png';

const FooterBgShader = ({ parallaxRef }) => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const gl =
      canvas.getContext('webgl2', { antialias: true, alpha: false }) ||
      canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return;

    const program = createFooterShaderProgram(gl);
    if (!program) return;

    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPositionLoc = gl.getAttribLocation(program, 'aPosition');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const motionScale = reducedMotion ? 0.0 : 1.0;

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

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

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
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(aPositionLoc);
      gl.vertexAttribPointer(aPositionLoc, 2, gl.FLOAT, false, 0, 0);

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
      gl.uniform1f(uniforms.uMotionScale, motionScale);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (timeMs) => {
      if (state.disposed) return;
      if (state.visible) {
        renderFrame(timeMs);
      }
      state.rafId = window.requestAnimationFrame(tick);
    };

    const img = new Image();
    img.onload = () => {
      if (state.disposed) return;
      state.imgWidth = img.naturalWidth || 1280;
      state.imgHeight = img.naturalHeight || 720;
      state.texture = createFooterTexture(gl, img);
      state.loaded = true;
      syncSize();
      renderFrame(performance.now());
      if (!state.rafId) {
        state.rafId = window.requestAnimationFrame(tick);
      }
    };
    img.src = BG_SRC;

    const resizeObserver = new ResizeObserver(() => {
      syncSize();
      if (state.visible) renderFrame(performance.now());
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        state.visible = entry ? entry.isIntersecting : false;
        if (state.visible) {
          renderFrame(performance.now());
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
      state.targetMouseX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      state.targetMouseY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      state.targetHover = 1;
    };
    const handlePointerLeave = () => {
      state.targetHover = 0;
    };

    footerEl.addEventListener('pointermove', handlePointerMove, { passive: true });
    footerEl.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    syncSize();
    state.rafId = window.requestAnimationFrame(tick);

    return () => {
      state.disposed = true;
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      resizeObserver.disconnect();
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
      className="pointer-events-none absolute inset-0 z-0 bg-[url('/images/red-bg-footer.png')] bg-cover bg-center"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
};

export default FooterBgShader;
