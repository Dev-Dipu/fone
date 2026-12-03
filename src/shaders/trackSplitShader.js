import { TRACK_SVG_VIEWBOX } from '../data/trackCircuit';
import {
  FULLSCREEN_QUAD_VERTEX_SHADER,
  GLSL_COVER_UV,
  GLSL_NOISE_BASE,
  createShaderProgram,
} from './webglUtils';

const TRACK_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTexture;
  uniform sampler2D uMask;
  uniform vec2 uResolution;
  uniform vec2 uImageResolution;
  uniform float uTime;
  uniform float uRevealProgress;
  uniform float uWaterY;
  uniform float uGrayscaleAmount;
  uniform float uMonoContrast;
  uniform float uMonoBrightness;
  uniform float uMotionScale;

  ${GLSL_NOISE_BASE}

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  ${GLSL_COVER_UV}

  void main() {
    vec2 screenUv = vec2(vUv.x, 1.0 - vUv.y);
    float p = clamp(uRevealProgress, 0.0, 1.0);
    float t = uTime * uMotionScale;

    // Mask texture: 1.0 left of circuit boundary, 0.0 right of circuit boundary
    float leftMask = texture2D(uMask, screenUv).r;
    float rightSide = 1.0 - leftMask;

    // Multi-layered flowing liquid wave front rising from bottom to top with track completion
    float flowWave =
      sin(screenUv.x * 11.0 + t * 1.45) * 0.018 +
      sin(screenUv.x * 23.0 - t * 2.1 + 1.4) * 0.009;
    float fluidFbm = fbm(vec2(screenUv.x * 4.5 + t * 0.35, screenUv.y * 3.0 - t * 0.55));
    float organicRipple = (fluidFbm - 0.5) * 0.14 + flowWave;

    // Active wave amplitude tapers smoothly to 0 at p=0, p=1, or under reduced motion
    float activeFlow = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.92, 1.0, p)) * uMotionScale;
    float waveSurface = uWaterY + organicRipple * (0.35 + 0.65 * activeFlow) * uMotionScale;

    // 1.0 below the rising water surface, 0.0 above it
    float waterFlood = smoothstep(waveSurface - 0.045, waveSurface + 0.035, screenUv.y);
    if (p <= 0.001) waterFlood = 0.0;
    if (p >= 0.998) waterFlood = 1.0;

    // Subtle water-refraction ripple & chromatic dispersion along the flowing wavefront
    float meniscus = exp(-pow((screenUv.y - waveSurface) * 22.0, 2.0)) * activeFlow * rightSide;
    vec2 refractOffset = vec2(
      (fluidFbm - 0.5) * 0.016,
      (flowWave * 0.8)
    ) * meniscus;

    vec2 imgUv = getCoverUv(screenUv + refractOffset, uResolution, uImageResolution, 1.0, 0.0);
    vec4 colorSample = texture2D(uTexture, imgUv);

    // Chromatic shimmer right along the liquid color wavefront
    float chromaOffset = meniscus * 0.006;
    if (chromaOffset > 0.0002) {
      float rChan = texture2D(uTexture, clamp(imgUv + vec2(chromaOffset, 0.0), 0.0, 1.0)).r;
      float bChan = texture2D(uTexture, clamp(imgUv - vec2(chromaOffset, 0.0), 0.0, 1.0)).b;
      colorSample.r = rChan;
      colorSample.b = bChan;
    }

    float luma = dot(colorSample.rgb, vec3(0.299, 0.587, 0.114));
    float monoLuma = clamp((luma * uMonoBrightness - 0.5) * uMonoContrast + 0.5, 0.0, 1.0);
    vec3 monoColor = vec3(monoLuma);

    // Right side smoothly transitions from full grayscale -> vibrant color as water floods up
    float colorReveal = rightSide * waterFlood;
    float finalColorAmount = mix(1.0 - uGrayscaleAmount, 1.0, colorReveal);
    vec3 finalRgb = mix(monoColor, colorSample.rgb, finalColorAmount);

    // Delicate luminous caustic sheen along the advancing water boundary
    finalRgb += vec3(0.24, 0.22, 0.10) * meniscus * 0.32;

    gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), 1.0);
  }
`;

export const createTrackShaderProgram = (gl) =>
  createShaderProgram(gl, FULLSCREEN_QUAD_VERTEX_SHADER, TRACK_FRAGMENT_SHADER, 'Track');

/**
 * Generates an offscreen 2D mask canvas where pixels to the left of the
 * rendered SVG circuit boundary are white (#fff) and pixels to the right are black (#000).
 * Also returns normalized section-space geometry metrics for fast water-level mapping.
 */
export const drawTrackSplitMask = (maskCanvas, sectionEl, svgEl, pathEl) => {
  if (!maskCanvas || !sectionEl || !svgEl || !pathEl) return null;

  const width = maskCanvas.width;
  const height = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d');
  if (!ctx || width <= 0 || height <= 0) return null;

  const secRect = sectionEl.getBoundingClientRect();
  const svgRect = svgEl.getBoundingClientRect();
  if (secRect.width <= 0 || secRect.height <= 0) return null;

  const scaleXRatio = width / secRect.width;
  const scaleYRatio = height / secRect.height;

  const { width: vbW, height: vbH } = TRACK_SVG_VIEWBOX;
  const svgScale = Math.min(svgRect.width / vbW, svgRect.height / vbH);
  const svgOffsetTopPx = svgRect.top - secRect.top + (svgRect.height - vbH * svgScale) * 0.5;
  const offsetX =
    (svgRect.left - secRect.left + (svgRect.width - vbW * svgScale) * 0.5) * scaleXRatio;
  const offsetY = svgOffsetTopPx * scaleYRatio;

  const mapX = (svgX) => offsetX + svgX * svgScale * scaleXRatio;
  const mapY = (svgY) => offsetY + svgY * svgScale * scaleYRatio;

  const totalLen = pathEl.getTotalLength();
  const samples = 360;
  const endPoint = pathEl.getPointAtLength(totalLen);
  const startPoint = pathEl.getPointAtLength(0);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(mapX(endPoint.x), 0);

  for (let i = samples; i >= 0; i--) {
    const pt = pathEl.getPointAtLength((totalLen * i) / samples);
    ctx.lineTo(mapX(pt.x), mapY(pt.y));
  }

  ctx.lineTo(mapX(startPoint.x), height);
  ctx.lineTo(0, height);
  ctx.closePath();

  ctx.fillStyle = '#ffffff';
  ctx.fill();

  return {
    startNormY: mapY(startPoint.y) / height,
    endNormY: mapY(endPoint.y) / height,
    svgScale,
    svgOffsetTopPx,
    sectionHeightPx: secRect.height,
  };
};
