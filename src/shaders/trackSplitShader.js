export const TRACK_VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;

  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

export const TRACK_FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform sampler2D uTexture;
  uniform sampler2D uMask;
  uniform vec2 uResolution;
  uniform vec2 uImageResolution;
  uniform vec2 uMouse;
  uniform float uTime;
  uniform float uRevealProgress;
  uniform float uWaterY;
  uniform float uGrayscaleAmount;
  uniform float uMonoContrast;
  uniform float uMonoBrightness;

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
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.08 + vec2(11.3, 7.1);
      a *= 0.5;
    }
    return v;
  }

  vec2 getCoverUv(vec2 uv, vec2 res, vec2 imgRes) {
    float screenRatio = res.x / max(res.y, 1.0);
    float imgRatio = imgRes.x / max(imgRes.y, 1.0);
    vec2 scale = vec2(1.0);

    if (screenRatio > imgRatio) {
      scale.y = imgRatio / screenRatio;
    } else {
      scale.x = screenRatio / imgRatio;
    }

    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec2 screenUv = vec2(vUv.x, 1.0 - vUv.y);
    float p = clamp(uRevealProgress, 0.0, 1.0);

    // Mask texture: 1.0 left of circuit boundary, 0.0 right of circuit boundary
    float leftMask = texture2D(uMask, screenUv).r;
    float rightSide = 1.0 - leftMask;

    // Multi-layered flowing liquid wave front rising from bottom to top with track completion
    float flowWave =
      sin(screenUv.x * 11.0 + uTime * 1.45) * 0.018 +
      sin(screenUv.x * 23.0 - uTime * 2.1 + 1.4) * 0.009;
    float fluidFbm = fbm(vec2(screenUv.x * 4.5 + uTime * 0.35, screenUv.y * 3.0 - uTime * 0.55));
    float organicRipple = (fluidFbm - 0.5) * 0.14 + flowWave;

    // Active wave amplitude tapers smoothly to 0 at p=0 and p=1 so idle & final states stay crisp
    float activeFlow = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.92, 1.0, p));
    float waveSurface = uWaterY + organicRipple * (0.35 + 0.65 * activeFlow);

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

    vec2 imgUv = getCoverUv(screenUv + refractOffset, uResolution, uImageResolution);
    vec4 colorSample = texture2D(uTexture, clamp(imgUv, 0.0, 1.0));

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

const compileShader = (gl, type, source) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

export const createTrackShaderProgram = (gl) => {
  const vert = compileShader(gl, gl.VERTEX_SHADER, TRACK_VERTEX_SHADER);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, TRACK_FRAGMENT_SHADER);
  if (!vert || !frag) return null;

  const program = gl.createProgram();
  if (!program) return null;

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Shader link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  return program;
};

export const createTextureFromSource = (gl, source) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return texture;
};

/**
 * Generates an offscreen 2D mask canvas where pixels to the left of the
 * rendered SVG circuit boundary are white (#fff) and pixels to the right are black (#000).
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

  const svgScale = Math.min(svgRect.width / 212, svgRect.height / 643);
  const offsetX =
    (svgRect.left - secRect.left + (svgRect.width - 212 * svgScale) * 0.5) * scaleXRatio;
  const offsetY =
    (svgRect.top - secRect.top + (svgRect.height - 643 * svgScale) * 0.5) * scaleYRatio;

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
  };
};
