export const FULLSCREEN_QUAD_VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;

  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

export const GLSL_NOISE_BASE = `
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
`;

export const GLSL_COVER_UV = `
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
`;

/**
 * Obtains a WebGL2 or fallback WebGL1 context from a canvas element.
 */
export const createWebGLContext = (canvas, options = { antialias: true, alpha: false }) =>
  canvas.getContext('webgl2', options) || canvas.getContext('webgl', options);

const compileShader = (gl, type, source, label = 'Shader') => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(`${label} compile error:`, gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

/**
 * Compiles and links a WebGL shader program, cleaning up intermediate shader objects.
 */
export const createShaderProgram = (gl, vertexSource, fragmentSource, label = 'Shader') => {
  const vert = compileShader(gl, gl.VERTEX_SHADER, vertexSource, label);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource, label);
  if (!vert || !frag) {
    if (vert) gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    return null;
  }

  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);

  gl.deleteShader(vert);
  gl.deleteShader(frag);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error(`${label} link error:`, gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  return program;
};

/**
 * Allocates a static full-screen clip-space triangle-pair quad buffer.
 */
export const createQuadBuffer = (gl) => {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );
  return buffer;
};

/**
 * Binds and draws the full-screen quad buffer for the active program.
 */
export const drawFullscreenQuad = (gl, quadBuffer, aPositionLoc) => {
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.enableVertexAttribArray(aPositionLoc);
  gl.vertexAttribPointer(aPositionLoc, 2, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
};

/**
 * Uploads an Image or Canvas source into a CLAMP_TO_EDGE, LINEAR-filtered WebGL texture.
 */
export const createTexture2D = (gl, source) => {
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
 * Synchronizes a canvas backing store resolution (capped at 2x DPR) and WebGL viewport.
 */
export const syncCanvasResolution = (canvas, hostEl, gl) => {
  const rect = hostEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const nextWidth = Math.max(1, Math.round(rect.width * dpr));
  const nextHeight = Math.max(1, Math.round(rect.height * dpr));

  const changed = canvas.width !== nextWidth || canvas.height !== nextHeight;
  if (changed) {
    canvas.width = nextWidth;
    canvas.height = nextHeight;
    if (gl) {
      gl.viewport(0, 0, nextWidth, nextHeight);
    }
  } else if (gl) {
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  return { width: nextWidth, height: nextHeight, rect, changed };
};
