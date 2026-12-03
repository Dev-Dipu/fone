import {
  FULLSCREEN_QUAD_VERTEX_SHADER,
  GLSL_NOISE_BASE,
  createShaderProgram,
} from './webglUtils';

const LOADER_MORPH_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uProgress;
  uniform float uTime;

  ${GLSL_NOISE_BASE}

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec2(10.7, 6.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float p = clamp(uProgress, 0.0, 1.0);

    // Base loader color matching #c30e19
    vec3 loaderRed = vec3(0.7647, 0.0549, 0.0980);

    // Organic descending liquid wave front
    float activeFlow = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.92, 1.0, p));
    float waveHarmonics =
      sin(uv.x * 8.5 + uTime * 1.55) * 0.022 +
      sin(uv.x * 19.0 - uTime * 2.25 + 1.2) * 0.010;
    float fluidFbm = fbm(vec2(uv.x * 3.8 + uTime * 0.28, uv.y * 2.6 - uTime * 0.45));
    float organicRipple = (fluidFbm - 0.5) * 0.16 + waveHarmonics;

    // Descends cleanly from above top (-0.22) down past bottom (1.22) in sync with falling SF 16
    float waveLevel = mix(-0.22, 1.22, p);
    float waveSurface = waveLevel + organicRipple * (0.25 + 0.75 * activeFlow);

    // 0.0 above wave (reveals Hero), 1.0 below wave (solid loader #c30e19)
    float curtainAlpha = smoothstep(waveSurface - 0.065, waveSurface + 0.045, uv.y);
    if (p <= 0.001) curtainAlpha = 1.0;
    if (p >= 0.998) curtainAlpha = 0.0;

    // Subtle luminous crimson meniscus along the descending liquid boundary
    float meniscus = exp(-pow((uv.y - waveSurface) * 20.0, 2.0)) * activeFlow;
    vec3 meniscusColor = vec3(1.0, 0.24, 0.12) * meniscus * 0.35;

    // Subtle internal heat-depth modulation near the wave edge
    vec3 col = loaderRed + meniscusColor + vec3(0.08, 0.01, 0.01) * (fluidFbm - 0.5) * activeFlow;

    // Premultiplied alpha output for seamless compositing over Hero video/DOM
    gl_FragColor = vec4(clamp(col, 0.0, 1.0) * curtainAlpha, curtainAlpha);
  }
`;

export const createLoaderMorphProgram = (gl) =>
  createShaderProgram(
    gl,
    FULLSCREEN_QUAD_VERTEX_SHADER,
    LOADER_MORPH_FRAGMENT_SHADER,
    'Loader morph'
  );
