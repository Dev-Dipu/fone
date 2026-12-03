import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Checks whether the user currently prefers reduced motion.
 */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION_QUERY).matches;

export { gsap, ScrollTrigger };
