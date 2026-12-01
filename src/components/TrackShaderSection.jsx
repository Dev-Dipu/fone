import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  createTextureFromSource,
  createTrackShaderProgram,
  drawTrackSplitMask,
} from '../shaders/trackSplitShader';
import ScrambleText from './ScrambleText';

gsap.registerPlugin(ScrollTrigger);

const IMAGE_SRC = '/images/ogcolorbg.png';
const IMAGE_SIZE = { width: 1280, height: 750 };
const TOTAL_LAP_MS = (2 * 60 + 47) * 1000 + 125; // 2:47.125

const formatLapTime = (ms) => {
  const clamped = Math.max(0, Math.min(TOTAL_LAP_MS, Math.round(ms)));
  const minutes = Math.floor(clamped / 60000);
  const seconds = Math.floor((clamped % 60000) / 1000);
  const millis = clamped % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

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

  const shaderParamsRef = useRef({
    targetProgress: clamp01(initialProgress),
    smoothedProgress: clamp01(initialProgress),
    grayscaleAmount,
    monoContrast,
    monoBrightness,
    mouseX: 0.5,
    mouseY: 0.5,
    targetMouseX: 0.5,
    targetMouseY: 0.5,
    startNormY: 0.88,
    endNormY: 0.09,
    pathLength: 0,
  });

  useEffect(() => {
    shaderParamsRef.current.grayscaleAmount = grayscaleAmount;
    shaderParamsRef.current.monoContrast = monoContrast;
    shaderParamsRef.current.monoBrightness = monoBrightness;
  }, [grayscaleAmount, monoContrast, monoBrightness]);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const svg = svgRef.current;
    const path = pathRef.current;
    if (!section || !canvas || !svg || !path) return;

    const totalLen = path.getTotalLength();
    shaderParamsRef.current.pathLength = totalLen;
    path.style.strokeDasharray = `${totalLen}`;

    const gl =
      canvas.getContext('webgl2', { antialias: true, alpha: false }) ||
      canvas.getContext('webgl', { antialias: true, alpha: false });

    const program = gl ? createTrackShaderProgram(gl) : null;
    let quadBuffer = null;
    let uniforms = null;
    let aPositionLoc = -1;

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
        uTexture: gl.getUniformLocation(program, 'uTexture'),
        uMask: gl.getUniformLocation(program, 'uMask'),
        uResolution: gl.getUniformLocation(program, 'uResolution'),
        uImageResolution: gl.getUniformLocation(program, 'uImageResolution'),
        uMouse: gl.getUniformLocation(program, 'uMouse'),
        uTime: gl.getUniformLocation(program, 'uTime'),
        uRevealProgress: gl.getUniformLocation(program, 'uRevealProgress'),
        uWaterY: gl.getUniformLocation(program, 'uWaterY'),
        uGrayscaleAmount: gl.getUniformLocation(program, 'uGrayscaleAmount'),
        uMonoContrast: gl.getUniformLocation(program, 'uMonoContrast'),
        uMonoBrightness: gl.getUniformLocation(program, 'uMonoBrightness'),
      };
    }

    const maskCanvas = document.createElement('canvas');
    let imageTexture = null;
    let maskTexture = null;
    let imageLoaded = false;
    let isVisible = true;
    let disposed = false;
    let rafId = 0;

    const imgResolution = { ...IMAGE_SIZE };

    const updateMaskTexture = () => {
      if (disposed || canvas.width <= 0 || canvas.height <= 0) return;
      maskCanvas.width = canvas.width;
      maskCanvas.height = canvas.height;
      const bounds = drawTrackSplitMask(maskCanvas, section, svg, path);
      if (bounds) {
        shaderParamsRef.current.startNormY = bounds.startNormY;
        shaderParamsRef.current.endNormY = bounds.endNormY;
      }

      if (!gl || !program) return;
      if (!maskTexture) {
        maskTexture = createTextureFromSource(gl, maskCanvas);
      } else {
        gl.bindTexture(gl.TEXTURE_2D, maskTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, maskCanvas);
      }
    };

    const syncCanvasSize = () => {
      const rect = section.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextWidth = Math.max(1, Math.round(rect.width * dpr));
      const nextHeight = Math.max(1, Math.round(rect.height * dpr));

      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }

      if (gl) {
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      updateMaskTexture();
    };

    const computeWaterLevelY = (p, tipSvgY) => {
      const { startNormY, endNormY } = shaderParamsRef.current;
      if (p <= 0.001) return 1.08;
      if (p >= 0.998) return -0.15;

      // Map SVG y -> normalized screen Y inside section
      const secRect = section.getBoundingClientRect();
      const svgRect = svg.getBoundingClientRect();
      const svgScale = Math.min(svgRect.width / 212, svgRect.height / 643);
      const offsetY = svgRect.top - secRect.top + (svgRect.height - 643 * svgScale) * 0.5;
      const tipScreenNormY =
        secRect.height > 0 ? (offsetY + tipSvgY * svgScale) / secRect.height : startNormY;

      if (p < 0.06) {
        const t = p / 0.06;
        return 1.08 + (startNormY - 1.08) * t;
      }
      if (p > 0.94) {
        const t = (p - 0.94) / 0.06;
        return endNormY + (-0.15 - endNormY) * t;
      }
      return tipScreenNormY;
    };

    const syncDomVisuals = (p) => {
      const len = shaderParamsRef.current.pathLength;
      path.style.strokeDashoffset = `${len * (1 - p)}`;

      const pt = path.getPointAtLength(clamp01(p) * len);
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
      if (disposed) return;

      const params = shaderParamsRef.current;
      const diff = params.targetProgress - params.smoothedProgress;
      params.smoothedProgress =
        Math.abs(diff) < 0.0003 ? params.targetProgress : params.smoothedProgress + diff * 0.22;

      params.mouseX += (params.targetMouseX - params.mouseX) * 0.08;
      params.mouseY += (params.targetMouseY - params.mouseY) * 0.08;

      const tipSvgY = syncDomVisuals(params.smoothedProgress);
      const waterY = computeWaterLevelY(params.smoothedProgress, tipSvgY);

      if (!gl || !program || !imageLoaded || !imageTexture || !maskTexture) return;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.enableVertexAttribArray(aPositionLoc);
      gl.vertexAttribPointer(aPositionLoc, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imageTexture);
      gl.uniform1i(uniforms.uTexture, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, maskTexture);
      gl.uniform1i(uniforms.uMask, 1);

      gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
      gl.uniform2f(uniforms.uImageResolution, imgResolution.width, imgResolution.height);
      gl.uniform2f(uniforms.uMouse, params.mouseX, params.mouseY);
      gl.uniform1f(uniforms.uTime, timeMs * 0.001);
      gl.uniform1f(uniforms.uRevealProgress, params.smoothedProgress);
      gl.uniform1f(uniforms.uWaterY, waterY);
      gl.uniform1f(uniforms.uGrayscaleAmount, params.grayscaleAmount);
      gl.uniform1f(uniforms.uMonoContrast, params.monoContrast);
      gl.uniform1f(uniforms.uMonoBrightness, params.monoBrightness);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const tick = (timeMs) => {
      if (disposed) return;
      if (isVisible) {
        renderFrame(timeMs);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const img = new Image();
    img.onload = () => {
      if (disposed) return;
      imgResolution.width = img.naturalWidth || IMAGE_SIZE.width;
      imgResolution.height = img.naturalHeight || IMAGE_SIZE.height;
      if (gl && program) {
        imageTexture = createTextureFromSource(gl, img);
      }
      imageLoaded = true;
      syncCanvasSize();
      ScrollTrigger.refresh();
      renderFrame(performance.now());
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    img.src = IMAGE_SRC;

    const resizeObserver = new ResizeObserver(() => {
      syncCanvasSize();
      renderFrame(performance.now());
    });
    resizeObserver.observe(section);
    resizeObserver.observe(svg);

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry ? entry.isIntersecting : true;
        if (isVisible) {
          renderFrame(performance.now());
        }
      },
      { threshold: 0.01 }
    );
    intersectionObserver.observe(section);

    const handlePointerMove = (e) => {
      const rect = section.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      shaderParamsRef.current.targetMouseX = (e.clientX - rect.left) / rect.width;
      shaderParamsRef.current.targetMouseY = (e.clientY - rect.top) / rect.height;
    };
    section.addEventListener('pointermove', handlePointerMove, { passive: true });

    const gsapCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: '+=240%',
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          // Complete track & water-flow by 85% of pinned scroll so animation finishes cleanly before unpinning
          const mappedProgress = clamp01(self.progress / 0.85);
          shaderParamsRef.current.targetProgress = Math.max(
            clamp01(initialProgress),
            mappedProgress
          );
        },
      });
    }, sectionRef);

    syncCanvasSize();
    syncDomVisuals(shaderParamsRef.current.smoothedProgress);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      gsapCtx.revert();
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      section.removeEventListener('pointermove', handlePointerMove);
      if (gl) {
        if (imageTexture) gl.deleteTexture(imageTexture);
        if (maskTexture) gl.deleteTexture(maskTexture);
        if (quadBuffer) gl.deleteBuffer(quadBuffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [initialProgress]);

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-label="Precision lap circuit showcase"
      className="relative w-full h-dvh min-h-[560px] overflow-hidden bg-[#111] bg-[url('/images/ogcolorbg.png')] bg-cover bg-center select-none"
    >
      {/* WebGL Water-Flow Shader Split Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full block pointer-events-none z-0"
      />

      {/* Circuit Track SVG Overlay */}
      <svg
        ref={svgRef}
        width="212"
        height="643"
        viewBox="0 0 212 643"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[6.7%] h-[83%] w-auto z-10 overflow-visible"
      >
        <defs>
          <filter id="trackGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Faint reference guide track before line completes */}
        <path
          d="M58.0324 631.944L63.5382 612.368L61.7029 592.18L77.6088 568.933L114.926 542.627L123.491 527.944L120.432 513.874L106.974 505.309L83.1147 502.25L29.8912 512.039L1.75 504.697L18.2676 490.627L54.9735 468.603L69.0441 452.697C72.3069 446.988 73.1226 440.462 71.4912 433.121L63.5382 407.427L66.5971 392.744L83.7265 383.568L122.268 373.168L147.35 357.262L165.703 337.074L209.75 302.815L194.456 299.144L152.856 313.827L139.397 310.768L146.738 291.803L158.974 277.121L157.138 260.603L141.844 244.697L126.55 240.415L122.879 226.956L132.668 215.944L125.938 203.097L108.197 199.427L100.244 213.497L87.3971 209.215L78.8324 193.309L47.6324 159.662L28.0559 143.756L20.1029 130.909L32.95 122.956L64.7618 127.85L91.6794 119.897C101.06 116.635 106.974 110.721 109.421 102.156L116.762 75.2385L113.091 59.3326L122.268 40.3679L135.726 20.1797"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="rgba(255, 235, 23, 0.16)"
        />

        {/* Active Progressive Yellow Circuit Path */}
        <path
          ref={pathRef}
          d="M58.0324 631.944L63.5382 612.368L61.7029 592.18L77.6088 568.933L114.926 542.627L123.491 527.944L120.432 513.874L106.974 505.309L83.1147 502.25L29.8912 512.039L1.75 504.697L18.2676 490.627L54.9735 468.603L69.0441 452.697C72.3069 446.988 73.1226 440.462 71.4912 433.121L63.5382 407.427L66.5971 392.744L83.7265 383.568L122.268 373.168L147.35 357.262L165.703 337.074L209.75 302.815L194.456 299.144L152.856 313.827L139.397 310.768L146.738 291.803L158.974 277.121L157.138 260.603L141.844 244.697L126.55 240.415L122.879 226.956L132.668 215.944L125.938 203.097L108.197 199.427L100.244 213.497L87.3971 209.215L78.8324 193.309L47.6324 159.662L28.0559 143.756L20.1029 130.909L32.95 122.956L64.7618 127.85L91.6794 119.897C101.06 116.635 106.974 110.721 109.421 102.156L116.762 75.2385L113.091 59.3326L122.268 40.3679L135.726 20.1797"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          stroke="#FFEB17"
        />

        {/* Glowing Lead Tracer Dot */}
        <circle
          ref={dotRef}
          cx="58.0324"
          cy="631.944"
          r="5.5"
          fill="#FFEB17"
          filter="url(#trackGlow)"
          style={{ opacity: 0 }}
        />

        {/* START Label */}
        <path
          d="M71.3622 633.553C71.3338 633.241 71.2074 632.998 70.983 632.825C70.7614 632.648 70.4446 632.56 70.0327 632.56C69.7599 632.56 69.5327 632.596 69.3509 632.667C69.169 632.738 69.0327 632.836 68.9418 632.961C68.8509 633.083 68.804 633.224 68.8011 633.383C68.7955 633.513 68.821 633.629 68.8778 633.728C68.9375 633.827 69.0227 633.915 69.1335 633.992C69.2472 634.066 69.3835 634.131 69.5426 634.188C69.7017 634.245 69.8807 634.295 70.0795 634.337L70.8295 634.508C71.2614 634.602 71.642 634.727 71.9716 634.883C72.304 635.039 72.5824 635.225 72.8068 635.441C73.0341 635.657 73.206 635.906 73.3224 636.187C73.4389 636.468 73.4986 636.783 73.5014 637.133C73.4986 637.684 73.3594 638.157 73.0838 638.552C72.8082 638.947 72.4119 639.249 71.8949 639.46C71.3807 639.67 70.7599 639.775 70.0327 639.775C69.3026 639.775 68.6662 639.665 68.1236 639.447C67.581 639.228 67.1591 638.896 66.858 638.45C66.5568 638.004 66.402 637.44 66.3935 636.758H68.4134C68.4304 637.039 68.5057 637.273 68.6392 637.461C68.7727 637.648 68.956 637.79 69.1889 637.887C69.4247 637.984 69.6974 638.032 70.0071 638.032C70.2912 638.032 70.5327 637.994 70.7315 637.917C70.9332 637.84 71.0881 637.734 71.196 637.597C71.304 637.461 71.3594 637.305 71.3622 637.129C71.3594 636.964 71.3082 636.823 71.2088 636.707C71.1094 636.587 70.956 636.485 70.7486 636.4C70.544 636.312 70.2827 636.231 69.9645 636.157L69.0526 635.944C68.2969 635.771 67.7017 635.491 67.267 635.104C66.8324 634.715 66.6165 634.19 66.6193 633.528C66.6165 632.988 66.7614 632.515 67.054 632.109C67.3466 631.702 67.7514 631.386 68.2685 631.158C68.7855 630.931 69.375 630.817 70.0369 630.817C70.7131 630.817 71.2997 630.933 71.7969 631.163C72.2969 631.39 72.6847 631.71 72.9602 632.121C73.2358 632.533 73.3764 633.011 73.3821 633.553H71.3622ZM75.2812 632.65V630.937H82.6577V632.65H80.0114V639.664H77.9318V632.65H75.2812ZM85.4858 639.664H83.2188L86.1634 630.937H88.9716L91.9162 639.664H89.6491L87.5994 633.136H87.5312L85.4858 639.664ZM85.1832 636.229H89.9219V637.832H85.1832V636.229ZM93.8558 639.664V630.937H97.4609C98.1143 630.937 98.6783 631.055 99.1527 631.29C99.63 631.523 99.9979 631.859 100.256 632.296C100.515 632.731 100.644 633.246 100.644 633.843C100.644 634.448 100.512 634.962 100.248 635.386C99.9837 635.806 99.6087 636.127 99.1229 636.349C98.6371 636.567 98.0618 636.677 97.397 636.677H95.1172V635.015H97.005C97.3232 635.015 97.5888 634.974 97.8018 634.891C98.0178 634.806 98.1811 634.678 98.2919 634.508C98.4027 634.335 98.4581 634.113 98.4581 633.843C98.4581 633.573 98.4027 633.35 98.2919 633.174C98.1811 632.995 98.0178 632.862 97.8018 632.773C97.5859 632.683 97.3203 632.637 97.005 632.637H95.9652V639.664H93.8558ZM98.7692 635.675L100.942 639.664H98.6413L96.5107 635.675H98.7692ZM102.516 632.65V630.937H109.892V632.65H107.246V639.664H105.166V632.65H102.516Z"
          fill="#FFEB17"
        />

        {/* Finish Flag Group */}
        <g ref={flagRef} style={{ opacity: 0.3 }}>
          <path d="M135.75 1.5V11.1141H151.774V1.5H135.75Z" fill="#FFEB17" />
          <path
            d="M135.75 20.7283V11.1141M135.75 11.1141V1.5H151.774V11.1141H135.75Z"
            strokeWidth="3"
            stroke="#FFEB17"
          />
          <path
            d="M135.75 1.5H139.756V4.70471H135.75V1.5ZM143.762 1.5H147.768V4.70471H143.762V1.5ZM139.756 4.70471H143.762V7.90942H139.756V4.70471ZM147.768 4.70471H151.774V7.90942H147.768V4.70471ZM135.75 7.90942H139.756V11.1141H135.75V7.90942ZM143.762 7.90942H147.768V11.1141H143.762V7.90942Z"
            fill="#FFEB17"
            strokeWidth="3"
            stroke="#FFEB17"
          />
        </g>
      </svg>

      {/* Top-Left Telemetry & Statement */}
      <div className="relative z-20 pt-[clamp(22px,7.8%,56px)] pl-[clamp(16px,3.2vw,48px)] max-w-[56%] sm:max-w-none">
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
        className="absolute top-[58%] sm:top-[60.5%] right-[clamp(16px,3.2vw,48px)] z-20 text-right max-w-[52%] sm:max-w-none"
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
