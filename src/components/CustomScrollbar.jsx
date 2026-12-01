import { useEffect, useRef } from 'react';
import { getSmoothScroll, scrollToTarget } from '../utils/smoothScroll';

const MIN_THUMB_HEIGHT = 36;

const CustomScrollbar = () => {
  const trackRef = useRef(null);
  const thumbRef = useRef(null);
  const metricsRef = useRef({
    maxScroll: 0,
    trackHeight: 0,
    thumbHeight: MIN_THUMB_HEIGHT,
  });
  const dragRef = useRef({
    active: false,
    startY: 0,
    startScrollTop: 0,
  });

  useEffect(() => {
    let rafId = 0;

    const updateThumb = () => {
      rafId = 0;
      const track = trackRef.current;
      const thumb = thumbRef.current;
      if (!track || !thumb) return;

      const doc = document.documentElement;
      const scrollHeight = doc.scrollHeight;
      const clientHeight = window.innerHeight;
      const maxScroll = scrollHeight - clientHeight;
      const trackHeight = track.clientHeight;

      if (maxScroll <= 1 || trackHeight <= 0) {
        metricsRef.current = { maxScroll: 0, trackHeight, thumbHeight: 0 };
        track.style.pointerEvents = 'none';
        thumb.style.opacity = '0';
        return;
      }

      const thumbHeight = Math.max((clientHeight / scrollHeight) * trackHeight, MIN_THUMB_HEIGHT);
      const maxThumbTravel = Math.max(trackHeight - thumbHeight, 0);
      const scrollRatio = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
      const thumbTop = scrollRatio * maxThumbTravel;

      metricsRef.current = { maxScroll, trackHeight, thumbHeight };
      track.style.pointerEvents = 'auto';
      thumb.style.opacity = '1';
      thumb.style.height = `${thumbHeight}px`;
      thumb.style.transform = `translate3d(0, ${thumbTop}px, 0)`;
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateThumb);
      }
    };

    scheduleUpdate();

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(document.documentElement);

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  const handleTrackPointerDown = (e) => {
    if (e.target !== trackRef.current) return;
    const track = trackRef.current;
    const { maxScroll, trackHeight, thumbHeight } = metricsRef.current;
    if (!track || maxScroll <= 0) return;

    const rect = track.getBoundingClientRect();
    const clickOffset = e.clientY - rect.top - thumbHeight / 2;
    const maxThumbTravel = Math.max(trackHeight - thumbHeight, 1);
    const ratio = Math.min(Math.max(clickOffset / maxThumbTravel, 0), 1);

    scrollToTarget(ratio * maxScroll);
  };

  const handleThumbPointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const thumb = thumbRef.current;
    if (!thumb) return;

    const lenis = getSmoothScroll();
    dragRef.current = {
      active: true,
      startY: e.clientY,
      startScrollTop: lenis ? lenis.scroll : window.scrollY,
    };
    thumb.setPointerCapture(e.pointerId);
  };

  const handleThumbPointerMove = (e) => {
    if (!dragRef.current.active) return;
    const { maxScroll, trackHeight, thumbHeight } = metricsRef.current;
    const maxThumbTravel = Math.max(trackHeight - thumbHeight, 1);
    const deltaY = e.clientY - dragRef.current.startY;
    const nextScrollTop = dragRef.current.startScrollTop + (deltaY / maxThumbTravel) * maxScroll;

    scrollToTarget(Math.min(Math.max(nextScrollTop, 0), maxScroll), {
      immediate: true,
    });
  };

  const handleThumbPointerEnd = (e) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    const thumb = thumbRef.current;
    if (thumb && thumb.hasPointerCapture(e.pointerId)) {
      thumb.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={trackRef}
      aria-hidden="true"
      onPointerDown={handleTrackPointerDown}
      className="fixed top-2 bottom-2 right-1 z-50 w-3 flex justify-end bg-transparent select-none touch-none"
    >
      <div
        ref={thumbRef}
        onPointerDown={handleThumbPointerDown}
        onPointerMove={handleThumbPointerMove}
        onPointerUp={handleThumbPointerEnd}
        onPointerCancel={handleThumbPointerEnd}
        style={{ opacity: 0 }}
        className="w-[5px] rounded-[4px] bg-white/90 hover:bg-white active:bg-white cursor-pointer transition-opacity duration-150 will-change-transform"
      />
    </div>
  );
};

export default CustomScrollbar;
