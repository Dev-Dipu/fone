import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const POLYGON_SAMPLES = 48;
const MOBILE_OR_TOUCH_QUERY = '(hover: none), (pointer: coarse), (max-width: 639px)';

const DoubleHoverImage = ({
  src,
  hoverSrc,
  alt,
  className = '',
  parallaxSpeed = 0.09,
  grayscale = true,
  bottomGrayscale = false,
  children,
}) => {
  const revealSrc = hoverSrc || src;
  const containerRef = useRef(null);
  const bottomRef = useRef(null);
  const topRef = useRef(null);
  const bottomImgRef = useRef(null);
  const topImgRef = useRef(null);

  const [isMobileOrTouch, setIsMobileOrTouch] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_OR_TOUCH_QUERY).matches : false
  );

  const holeRef = useRef({
    x: 0,
    y: 0,
    radius: 0,
    turn: 0,
  });

  const enterTimelineRef = useRef(null);
  const leaveTimelineRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_OR_TOUCH_QUERY);
    const updateMode = () => setIsMobileOrTouch(mq.matches);
    updateMode();
    mq.addEventListener('change', updateMode);
    return () => mq.removeEventListener('change', updateMode);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    const bottomEl = bottomRef.current;
    const topEl = topRef.current;
    const bottomImg = bottomImgRef.current;
    const topImg = topImgRef.current;
    if (!container || !bottomEl || !bottomImg) return;

    if (isMobileOrTouch) {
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

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const updateParallax = () => {
      rafId = 0;
      if (reducedMotion) return;

      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const totalTravel = (vh + rect.height) * 0.5;
      if (totalTravel <= 0) return;

      const normalized = Math.min(
        Math.max((rect.top + rect.height * 0.5 - vh * 0.5) / totalTravel, -1),
        1
      );
      // Cap displacement under 11% of box height so the 124% inner image never exposes edges
      const offsetY = normalized * rect.height * Math.min(Math.abs(parallaxSpeed), 0.11);
      const transformValue = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`;

      if (topImg) topImg.style.transform = transformValue;
      bottomImg.style.transform = transformValue;
    };

    const scheduleParallax = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();

    const resizeObserver = new ResizeObserver(scheduleParallax);
    resizeObserver.observe(container);
    window.addEventListener('scroll', scheduleParallax, { passive: true });
    window.addEventListener('resize', scheduleParallax, { passive: true });

    const enterTl = enterTimelineRef;
    const leaveTl = leaveTimelineRef;

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', scheduleParallax);
      window.removeEventListener('resize', scheduleParallax);
      enterTl.current?.kill();
      leaveTl.current?.kill();
    };
  }, [parallaxSpeed, isMobileOrTouch]);

  const getPoint = (ev) => {
    const container = containerRef.current;
    if (!container) return { x: 0, y: 0 };
    const rect = container.getBoundingClientRect();
    if (ev && typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    }
    return {
      x: rect.width / 2,
      y: rect.height / 2,
    };
  };

  const applyClipPath = () => {
    const container = containerRef.current;
    const topEl = topRef.current;
    if (!container || !topEl) return;

    const width = container.offsetWidth;
    const height = container.offsetHeight;
    const { x, y, radius, turn } = holeRef.current;

    const points = Array.from({ length: POLYGON_SAMPLES }, (_, i) => {
      const angle = (i / POLYGON_SAMPLES) * Math.PI * 2;
      const r =
        radius *
        (1 + 0.08 * Math.sin(3 * angle + turn) + 0.05 * Math.sin(5 * angle - turn));
      return `${x + Math.cos(angle) * r}px ${y + Math.sin(angle) * r}px`;
    });

    topEl.style.clipPath = `polygon(evenodd, 0px 0px, ${width}px 0px, ${width}px ${height}px, 0px ${height}px, 0px 0px, ${points.join(', ')}, ${points[0]})`;
  };

  const handleEnter = (ev) => {
    if (isMobileOrTouch) return;
    const container = containerRef.current;
    const bottomEl = bottomRef.current;
    const topEl = topRef.current;
    if (!container || !bottomEl || !topEl) return;

    leaveTimelineRef.current?.kill();

    const point = getPoint(ev);
    const hole = holeRef.current;

    if (hole.radius === 0) {
      hole.x = point.x;
      hole.y = point.y;
      gsap.set(bottomEl, { transformOrigin: `${point.x}px ${point.y}px` });
    }

    const width = container.offsetWidth;
    const height = container.offsetHeight;
    const radius =
      1.2 *
      Math.max(
        ...[
          [0, 0],
          [width, 0],
          [width, height],
          [0, height],
        ].map(([cx, cy]) => Math.hypot(cx - point.x, cy - point.y))
      );

    enterTimelineRef.current = gsap
      .timeline({
        defaults: {
          duration: 0.9,
          ease: 'power3.inOut',
        },
      })
      .set(bottomEl, { willChange: 'transform, filter' })
      .set(topEl, { willChange: 'clip-path' })
      .to(
        hole,
        {
          x: point.x,
          y: point.y,
          radius,
          turn: Math.PI,
          onUpdate: applyClipPath,
        },
        0
      )
      .to(
        bottomEl,
        {
          scale: 1.15,
          filter: 'brightness(100%) contrast(100%)',
        },
        0
      );
  };

  const handleLeave = (ev) => {
    if (isMobileOrTouch) return;
    const bottomEl = bottomRef.current;
    const topEl = topRef.current;
    if (!bottomEl || !topEl) return;

    enterTimelineRef.current?.kill();

    const point = getPoint(ev);
    const hole = holeRef.current;

    leaveTimelineRef.current = gsap
      .timeline({
        defaults: {
          duration: 0.7,
          ease: 'power3.inOut',
        },
      })
      .set(bottomEl, { willChange: 'transform, filter' })
      .set(topEl, { willChange: 'clip-path' })
      .to(
        hole,
        {
          x: point.x,
          y: point.y,
          radius: 0,
          turn: 0,
          onUpdate: applyClipPath,
        },
        0
      )
      .to(
        bottomEl,
        {
          scale: 1.3,
          filter: 'brightness(140%) contrast(80%)',
        },
        0
      )
      .set(topEl, { clipPath: 'none' })
      .set([bottomEl, topEl], { willChange: 'auto' });
  };

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      role="img"
      aria-label={alt}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      onFocus={() => handleEnter(null)}
      onBlur={() => handleLeave(null)}
      className={`double relative isolate overflow-clip bg-black cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${className}`}
    >
      {/* Bottom Color Layer (revealed through organic Fx13 cutout) */}
      <div
        ref={bottomRef}
        className="absolute inset-0 z-0 overflow-hidden"
      >
        <img
          ref={bottomImgRef}
          src={revealSrc}
          alt=""
          aria-hidden="true"
          style={
            bottomGrayscale
              ? { filter: 'grayscale(100%) contrast(1.06) brightness(0.95)' }
              : undefined
          }
          className="absolute left-0 -top-[12%] w-full h-[124%] object-cover pointer-events-none select-none will-change-transform"
        />
      </div>

      {/* Top Layer (clipped away with evenodd polygon on hover; hidden on mobile/touch so revealSrc/GIF plays directly) */}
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
          alt={alt}
          className="absolute left-0 -top-[12%] w-full h-[124%] object-cover pointer-events-none select-none will-change-transform scale-101"
        />
      </div>

      {children}
    </div>
  );
};

export default DoubleHoverImage;
