export const FOOTER_VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;

  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

export const FOOTER_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTexture;
  uniform vec2 uResolution;
  uniform vec2 uImageResolution;
  uniform vec2 uMouse;
  uniform vec2 uMouseVel;
  uniform float uHover;
  uniform float uTime;
  uniform float uParallaxY;
  uniform float uMotionScale;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.86, -0.51, 0.51, 0.86);
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(8.4, 5.1);
      a *= 0.5;
    }
    return v;
  }

  vec2 getCoverUv(vec2 uv, vec2 res, vec2 imgRes, float zoom, float offsetY) {
    float screenRatio = res.x / max(res.y, 1.0);
    float imgRatio = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = vec2(1.0);

    if (screenRatio > imgRatio) {
      scale.y = imgRatio / screenRatio;
    } else {
      scale.x = screenRatio / imgRatio;
    }

    vec2 centered = (uv - 0.5) * scale / max(zoom, 1.0) + 0.5;
    centered.y += offsetY;
    return clamp(centered, 0.0, 1.0);
  }

  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    float t = uTime * uMotionScale;

    // 1. Subtle pit-lane heat haze & smooth horizontal smoke convection (alive at idle)
    float flowA = fbm(vec2(uv.x * 1.9 - t * 0.09, uv.y * 2.6 + t * 0.03));
    float flowB = fbm(vec2(uv.x * 3.4 - t * 0.14 + flowA * 0.8, uv.y * 4.2 - t * 0.05));

    // Gentle rising heat refraction concentrated subtly near lower horizon & behind driver
    float centerColumn = exp(-pow((uv.x - 0.5) * 3.0, 2.0));
    float heatWeight = mix(0.45, 1.0, uv.y) * (0.65 + 0.35 * centerColumn);
    vec2 heatDrift = vec2(
      (flowA - 0.5) * 0.016 + (flowB - 0.5) * 0.008,
      (flowB - 0.5) * 0.011
    ) * heatWeight;

    // 2. Meaningful subtle cursor interaction: gentle 2.5D depth shift + soft fluid displacement
    vec2 centeredMouse = (uMouse - 0.5) * uHover;
    vec2 depthShift = -centeredMouse * 0.018;

    vec2 mDiff = vec2((uv.x - uMouse.x) * aspect, uv.y - uMouse.y);
    float mDist = length(mDiff);
    float pointerMask = exp(-mDist * mDist * 3.6) * uHover;
    vec2 fluidPull = uMouseVel * pointerMask * 0.65 - normalize(mDiff + vec2(0.0001)) * pointerMask * 0.008;

    // 3. Dual-layer parallax sampling of red-bg-footer so atmospheric smoke glides organically
    vec2 primaryUv = uv + heatDrift + depthShift + fluidPull;
    vec2 secondaryUv = uv + heatDrift * 1.65 + depthShift * 1.4 + fluidPull * 0.6;

    // Barely-perceptible optical edge chromatic shift only inside cursor movement
    float microChroma = 0.0018 * pointerMask * clamp(length(uMouseVel) * 35.0 + 0.35, 0.0, 1.0);
    vec2 imgUvR = getCoverUv(primaryUv + vec2(microChroma, 0.0), uResolution, uImageResolution, 1.11, uParallaxY);
    vec2 imgUvG = getCoverUv(primaryUv, uResolution, uImageResolution, 1.11, uParallaxY);
    vec2 imgUvB = getCoverUv(primaryUv - vec2(microChroma, 0.0), uResolution, uImageResolution, 1.11, uParallaxY);

    vec3 baseLayer = vec3(
      texture2D(uTexture, imgUvR).r,
      texture2D(uTexture, imgUvG).g,
      texture2D(uTexture, imgUvB).b
    );

    vec2 smokeUv = getCoverUv(secondaryUv, uResolution, uImageResolution, 1.14, uParallaxY * 1.15);
    vec3 mistLayer = texture2D(uTexture, smokeUv).rgb;

    // Softly weave mist highlights into the main photo for quiet depth without muddying details
    float mistFactor = smoothstep(0.32, 0.78, flowB) * 0.28;
    vec3 col = mix(baseLayer, max(baseLayer, mistLayer * 1.04), mistFactor);

    // 4. Calm breathing rim-light aura behind the centered driver + soft cursor studio light
    float driverDist = length(vec2((uv.x - 0.5) * aspect * 0.75, uv.y - 0.56));
    float breath = 0.5 + 0.5 * sin(t * 0.95);
    float driverBacklight = exp(-driverDist * driverDist * 2.6) * (0.08 + 0.07 * breath);
    col += vec3(0.75, 0.10, 0.02) * driverBacklight * (0.7 + 0.6 * flowA);

    // Soft studio crimson-amber fill light following cursor smoothly
    col += vec3(0.18, 0.04, 0.01) * pointerMask * (0.65 + 0.35 * flowB);

    // 5. Gentle top transition from #000 upper footer & subtle side contrast vignette for footer links
    float topFade = smoothstep(0.0, 0.16, uv.y);
    float sideFade = smoothstep(0.0, 0.14, uv.x) * smoothstep(1.0, 0.86, uv.x);
    col *= mix(0.55, 1.0, topFade);
    col *= mix(0.84, 1.0, sideFade);

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

const compileShader = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Footer shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

export const createFooterShaderProgram = (gl) => {
  const vert = compileShader(gl, gl.VERTEX_SHADER, FOOTER_VERTEX_SHADER);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FOOTER_FRAGMENT_SHADER);
  if (!vert || !frag) return null;

  const program = gl.createProgram();
  if (!program) return null;

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Footer shader link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  return program;
};

export const createFooterTexture = (gl, image) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  return texture;
};
