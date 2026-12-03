import { REDUCED_MOTION_QUERY } from '../animations/gsap';
import { useMediaQuery } from './useMediaQuery';

/**
 * Returns true when the user's system prefers reduced motion.
 */
export const usePrefersReducedMotion = () => useMediaQuery(REDUCED_MOTION_QUERY, false);
