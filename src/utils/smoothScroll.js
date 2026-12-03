import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap, ScrollTrigger, prefersReducedMotion } from '../animations/gsap';

let lenisInstance = null;
let tickerCallback = null;
let loadHandler = null;
let savedHtmlOverflow = null;
const activeLocks = new Set();

const DEFAULT_OPTIONS = {
  lerp: 0.045,
  smoothWheel: true,
  wheelMultiplier: 0.9,
  syncTouch: true,
  syncTouchLerp: 0.05,
  anchors: true,
};

const applyLockState = () => {
  if (typeof document === 'undefined') return;
  const locked = activeLocks.size > 0;

  if (locked) {
    if (savedHtmlOverflow === null) {
      savedHtmlOverflow = document.documentElement.style.overflow;
    }
    document.documentElement.style.overflow = 'hidden';
    lenisInstance?.stop();
  } else {
    if (savedHtmlOverflow !== null) {
      document.documentElement.style.overflow = savedHtmlOverflow;
      savedHtmlOverflow = null;
    }
    lenisInstance?.start();
  }
};

/**
 * Locks page scrolling for a named reason (e.g. 'loader', 'coming-soon').
 * Uses a ref-counted set so overlapping overlays never unlock scroll prematurely.
 */
export const lockScroll = (reason = 'default') => {
  activeLocks.add(reason);
  applyLockState();
};

/**
 * Releases a named scroll lock and restores scrolling once no locks remain.
 */
export const unlockScroll = (reason = 'default') => {
  activeLocks.delete(reason);
  applyLockState();
};

/**
 * Initializes singleton Lenis smooth scrolling synced with GSAP ScrollTrigger.
 * Returns a cleanup function safe for React StrictMode remounts.
 */
export const initSmoothScroll = (options = {}) => {
  if (typeof window === 'undefined') return () => {};

  if (lenisInstance) {
    destroySmoothScroll();
  }

  const reduced = prefersReducedMotion();
  const instance = new Lenis({
    ...DEFAULT_OPTIONS,
    smoothWheel: !reduced,
    syncTouch: !reduced,
    ...options,
  });

  lenisInstance = instance;
  instance.on('scroll', ScrollTrigger.update);

  const onTick = (time) => {
    if (lenisInstance !== instance) return;
    instance.raf(time * 1000);
  };

  tickerCallback = onTick;
  gsap.ticker.add(onTick);
  gsap.ticker.lagSmoothing(0);

  loadHandler = () => ScrollTrigger.refresh();
  window.addEventListener('load', loadHandler);

  // Honor any overlay scroll lock registered prior to Lenis initialization
  if (activeLocks.size > 0) {
    instance.stop();
  }

  return () => {
    if (lenisInstance === instance) {
      destroySmoothScroll();
    }
  };
};

/**
 * Returns the active Lenis instance, if initialized.
 */
export const getSmoothScroll = () => lenisInstance;

/**
 * Scrolls to a numeric Y offset, selector, or DOM element via Lenis when active.
 */
export const scrollToTarget = (target, options = {}) => {
  if (typeof window === 'undefined') return;

  if (lenisInstance) {
    lenisInstance.scrollTo(target, {
      ...options,
      immediate: options.immediate || prefersReducedMotion(),
    });
    return;
  }

  if (typeof target === 'number') {
    window.scrollTo({
      top: target,
      behavior: options.immediate || prefersReducedMotion() ? 'instant' : 'smooth',
    });
  }
};

/**
 * Stops the GSAP ticker callback and destroys the active Lenis instance.
 */
export const destroySmoothScroll = () => {
  if (loadHandler) {
    window.removeEventListener('load', loadHandler);
    loadHandler = null;
  }

  if (tickerCallback) {
    gsap.ticker.remove(tickerCallback);
    tickerCallback = null;
  }

  if (lenisInstance) {
    lenisInstance.destroy();
    lenisInstance = null;
  }
};
