import { useEffect, useRef } from 'react';
import { gsap } from '../animations/gsap';
import { createHoverCutoutController } from '../animations/hoverCutout';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const MOBILE_OR_TOUCH_QUERY = '(hover: none), (pointer: coarse), (max-width: 639px)';
const VIDEO_EXT_PATTERN = /\.(mp4|webm|ogg)(\?.*)?$/i;

const DoubleHoverImage = ({
  src,
  hoverSrc,
  alt,
  width,
  height,
  className = '',
  parallaxSpeed = 0.09,
  grayscale = true,
  bottomGrayscale = false,
  loading = 'lazy',
  children,
}) => {
  const revealSrc = hoverSrc || src;
  const isVideoReveal = VIDEO_EXT_PATTERN.test(revealSrc);

  const containerRef = useRef(null);
  const bottomRef = useRef(null);
  const topRef = useRef(null);
  const bottomMediaRef = useRef(null);
  const topImgRef = useRef(null);
  const hoverControllerRef = useRef(null);

  const isMobileOrTouch = useMediaQuery(MOBILE_OR_TOUCH_QUERY, false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const bottomEl = bottomRef.current;
    const topEl = topRef.current;
    const bottomMedia = bottomMediaRef.current;
    const topImg = topImgRef.current;
    if (!container || !bottomEl || !bottomMedia) return undefined;

    if (isMobileOrTouch || reducedMotion) {
      gsap.set(bottomEl, {
        scale: 1,
        filter: 'brightness(100%) contrast(100%)',
      });
    } else {
      gsap.set(bottomEl, {
        scale: 1.3,
        filter: 'brightness(140%) contrast(80%)',
      });
    }

    const controller =
      !isMobileOrTouch && !reducedMotion && topEl
        ? createHoverCutoutController({ container, bottomEl, topEl })
        : null;
    hoverControllerRef.current = controller;

    const parallaxTargets = [topImg, bottomMedia].filter(Boolean);
    const maxOffset = () => container.offsetHeight * Math.min(Math.abs(parallaxSpeed), 0.11);

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      if (parallaxSpeed === 0 || !parallaxTargets.length) return;

      gsap.fromTo(
        parallaxTargets,
        { y: maxOffset },
        {
          y: () => -maxOffset(),
          ease: 'none',
          scrollTrigger: {
            trigger: container,
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
            invalidateOnRefresh: true,
          },
        }
      );
    });

    // Manage video reveal playback efficiently on mobile or reduced-motion
    let videoObserver = null;
    if (isVideoReveal && bottomMedia instanceof HTMLVideoElement) {
      if (reducedMotion) {
        bottomMedia.pause();
      } else if (isMobileOrTouch) {
        videoObserver = new IntersectionObserver(
          ([entry]) => {
            if (entry?.isIntersecting) {
              bottomMedia.play().catch(() => {});
            } else {
              bottomMedia.pause();
            }
          },
          { threshold: 0.05 }
        );
        videoObserver.observe(container);
      } else {
        bottomMedia.pause();
      }
    }

    return () => {
      videoObserver?.disconnect();
      controller?.reset();
      hoverControllerRef.current = null;
      mm.revert();
    };
  }, [parallaxSpeed, isMobileOrTouch, reducedMotion, isVideoReveal]);

  const handleEnter = (ev) => {
    if (isMobileOrTouch || reducedMotion) return;
    hoverControllerRef.current?.enter(ev);
    if (isVideoReveal && bottomMediaRef.current instanceof HTMLVideoElement) {
      bottomMediaRef.current.play().catch(() => {});
    }
  };

  const handleLeave = (ev) => {
    if (isMobileOrTouch || reducedMotion) return;
    hoverControllerRef.current?.leave(ev);
    const media = bottomMediaRef.current;
    if (isVideoReveal && media instanceof HTMLVideoElement && !media.paused) {
      media.pause();
    }
  };

  const bottomFilterStyle = bottomGrayscale
    ? { filter: 'grayscale(100%) contrast(1.06) brightness(0.95)' }
    : undefined;

  return (
    <div
      ref={containerRef}
      tabIndex={isMobileOrTouch || reducedMotion ? undefined : 0}
      role="img"
      aria-label={alt}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={() => handleEnter(null)}
      onBlur={() => handleLeave(null)}
      className={`double relative isolate overflow-clip bg-black ${
        isMobileOrTouch || reducedMotion ? '' : 'cursor-pointer'
      } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${className}`}
    >
      {/* Bottom Color / Video Reveal Layer */}
      <div ref={bottomRef} className="absolute inset-0 z-0 overflow-hidden">
        {isVideoReveal ? (
          <video
            ref={bottomMediaRef}
            src={revealSrc}
            poster={src}
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            aria-hidden="true"
            tabIndex={-1}
            style={bottomFilterStyle}
            className="absolute left-0 -top-[12%] w-full h-[124%] object-cover pointer-events-none select-none"
          />
        ) : (
          <img
            ref={bottomMediaRef}
            src={revealSrc}
            alt=""
            width={width}
            height={height}
            loading={loading}
            decoding="async"
            aria-hidden="true"
            style={bottomFilterStyle}
            className="absolute left-0 -top-[12%] w-full h-[124%] object-cover pointer-events-none select-none"
          />
        )}
      </div>

      {/* Top Monochrome Layer (clipped away with organic cutout on hover) */}
      <div
        ref={topRef}
        style={
          grayscale ? { filter: 'grayscale(100%) contrast(1.06) brightness(0.95)' } : undefined
        }
        className={`absolute inset-0 z-10 overflow-hidden ${isMobileOrTouch ? 'hidden' : ''}`}
      >
        <img
          ref={topImgRef}
          src={src}
          alt=""
          width={width}
          height={height}
          loading={loading}
          decoding="async"
          aria-hidden="true"
          className="absolute left-0 -top-[12%] w-full h-[124%] object-cover pointer-events-none select-none scale-101"
        />
      </div>

      {children}
    </div>
  );
};

export default DoubleHoverImage;
