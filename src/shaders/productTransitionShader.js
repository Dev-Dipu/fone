import {
  FULLSCREEN_QUAD_VERTEX_SHADER,
  GLSL_COVER_UV,
  GLSL_NOISE_BASE,
  createShaderProgram,
} from './webglUtils';

const PRODUCT_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTexFrom;
  uniform sampler2D uTexTo;
  uniform vec2 uResolution;
  uniform vec2 uFromResolution;
  uniform vec2 uToResolution;
  uniform float uProgress;
  uniform float uDirection;
  uniform float uParallaxY;
  uniform float uOverscan;
  uniform float uDisplacementStrength;
  uniform float uChromaticStrength;
  uniform float uTime;

  ${GLSL_NOISE_BASE}

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  ${GLSL_COVER_UV}

  vec4 sampleChromatic(sampler2D tex, vec2 uv, vec2 res, vec2 imgRes, float zoom, float offsetY, float chromaShift) {
    vec2 baseUv = getCoverUv(uv, res, imgRes, zoom, offsetY);
    if (abs(chromaShift) < 0.0001) {
      return texture2D(tex, baseUv);
    }
    vec2 rUv = getCoverUv(uv + vec2(chromaShift, 0.0), res, imgRes, zoom, offsetY);
    vec2 bUv = getCoverUv(uv - vec2(chromaShift, 0.0), res, imgRes, zoom, offsetY);
    float r = texture2D(tex, rUv).r;
    float g = texture2D(tex, baseUv).g;
    float b = texture2D(tex, bUv).b;
    return vec4(r, g, b, 1.0);
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float p = clamp(uProgress, 0.0, 1.0);

    // Smooth velocity bell curve peaks mid-transition
    float impulse = sin(p * 3.14159265);
    float dir = uDirection >= 0.0 ? 1.0 : -1.0;

    // Horizontal speed-streak noise field for F1 velocity warp
    float streakNoise = fbm(vec2(uv.x * 2.5 - uTime * 0.25, uv.y * 9.5));
    float detailNoise = fbm(vec2(uv.x * 5.0, uv.y * 16.0));
    float field = mix(streakNoise, detailNoise, 0.4);

    // Sweeping organic curtain from left/right depending on product selection direction
    float sweepCoord = dir > 0.0 ? uv.x : (1.0 - uv.x);
    float edgeMask = smoothstep(p * 1.45 - 0.45, p * 1.45 + 0.05, sweepCoord + (field - 0.5) * 0.34);
    float wipe = 1.0 - edgeMask;

    // Outgoing texture accelerates outward; incoming texture glides & settles in
    float dispOut = p * uDisplacementStrength * (0.45 + field * 0.9) * dir;
    float dispIn = (1.0 - p) * uDisplacementStrength * (0.45 + field * 0.9) * dir;

    vec2 uvOut = uv + vec2(dispOut, (field - 0.5) * impulse * 0.035);
    vec2 uvIn = uv - vec2(dispIn, (field - 0.5) * impulse * 0.035);

    float zoomOut = uOverscan + p * 0.06;
    float zoomIn = uOverscan + (1.0 - p) * 0.07;

    float chroma = impulse * uChromaticStrength * dir;

    vec4 colFrom = sampleChromatic(uTexFrom, uvOut, uResolution, uFromResolution, zoomOut, uParallaxY, chroma);
    vec4 colTo = sampleChromatic(uTexTo, uvIn, uResolution, uToResolution, zoomIn, uParallaxY, -chroma);

    // Subtle energy streak glow along the live transition wavefront
    float waveBand = exp(-pow((wipe - 0.5) * 4.5, 2.0)) * impulse;
    vec3 mixed = mix(colFrom.rgb, colTo.rgb, smoothstep(0.0, 1.0, wipe));
    mixed += vec3(0.18, 0.02, 0.02) * waveBand * (uDisplacementStrength * 4.0);

    gl_FragColor = vec4(clamp(mixed, 0.0, 1.0), 1.0);
  }
`;

export const createProductTransitionProgram = (gl) =>
  createShaderProgram(gl, FULLSCREEN_QUAD_VERTEX_SHADER, PRODUCT_FRAGMENT_SHADER, 'Product');
