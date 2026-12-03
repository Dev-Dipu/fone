/**
 * Clamps a numeric value to the inclusive range [min, max].
 */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * Clamps a numeric value to [0, 1].
 */
export const clamp01 = (value) => clamp(value, 0, 1);

/**
 * GLSL-equivalent Hermite smoothstep interpolation between edge0 and edge1.
 */
export const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/**
 * Cubic ease-out curve for clamped [0, 1] progress.
 */
export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
