import { useEffect, useRef } from 'react';
import ScrambleText from '../components/ScrambleText';
import { HERO_NAV_ITEMS, HERO_SOCIAL_LINKS, SECTION_IDS } from '../data/navigation';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const Hero = ({ playVideo = false }) => {
  const videoRef = useRef(null);
  const hasPlayedRef = useRef(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    const video = videoRef.current;
    if (!video || !playVideo || hasPlayedRef.current) return;

    hasPlayedRef.current = true;
    video.muted = true;
    video.defaultMuted = true;
    video.currentTime = 0;

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  }, [playVideo, reducedMotion]);

  return (
    <section
      id={SECTION_IDS.HOME}
      className="hero relative h-dvh w-full overflow-hidden bg-black flex flex-col justify-between px-5 sm:px-[clamp(16px,1.5vw,28px)] pt-7 sm:pt-[clamp(22px,4.2vh,38px)] pb-6 sm:pb-[clamp(14px,2.2vh,26px)] select-none"
    >
      {/* Background Media: Static SF 16 frame for reduced motion, otherwise faststart drift video */}
      {reducedMotion ? (
        <img
          src="/images/herobg.webp"
          alt=""
          width={1280}
          height={832}
          decoding="async"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center"
        />
      ) : (
        <video
          ref={videoRef}
          src="/video/herobgvideo.mp4"
          poster="/images/herobg-poster.webp"
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          aria-hidden="true"
          tabIndex={-1}
          className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center"
        />
      )}

      {/* Top Overlay Content */}
      <div className="relative z-10 w-full flex flex-col">
        {/* Upper Row: Mobile (Nav -> Headline -> Description + IG) | Desktop (Headline Left + Nav/IG/Description Right) */}
        <div className="w-full grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-4 sm:flex sm:flex-row sm:justify-between sm:items-stretch sm:gap-4">
          <h1 className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto font-['eurolt'] font-normal not-italic uppercase tracking-[-0.085em] leading-[0.88] text-[clamp(2.75rem,13vw,4.5rem)] sm:text-[clamp(2.5rem,min(9.5vw,14.5vh),9.5rem)] pt-0 sm:pt-2">
            SPEED
            <br />
            FORMULA
          </h1>

          <div className="contents sm:flex sm:flex-col sm:justify-between sm:items-end sm:text-right sm:gap-0 sm:shrink-0 sm:pb-1.5">
            <nav
              aria-label="Primary navigation"
              className="col-span-2 row-start-1 sm:col-span-1 sm:row-start-auto flex flex-wrap items-center justify-start sm:justify-end gap-1 text-[11px] sm:text-[clamp(11px,1.18vw,14px)] font-semibold tracking-[-0.03em] leading-none uppercase"
            >
              {HERO_NAV_ITEMS.map((item, idx) => (
                <span key={item} className="inline-flex items-center gap-1">
                  {idx > 0 && <span aria-hidden="true" className="text-white/90">/</span>}
                  <a
                    href={`#${item.toLowerCase()}`}
                    className="hover:opacity-70 transition-opacity rounded-xs"
                  >
                    <ScrambleText text={item} triggerOnHover />
                  </a>
                </span>
              ))}
            </nav>

            <div className="col-start-2 row-start-3 justify-self-end self-center sm:col-start-auto sm:row-start-auto sm:justify-self-auto sm:self-auto flex items-center text-[11px] sm:text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase">
              {HERO_SOCIAL_LINKS.map((link, idx) => (
                <span key={link.label} className="inline-flex items-center">
                  {idx > 0 && <span aria-hidden="true" className="mr-1.5">,</span>}
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={link.ariaLabel}
                    className="hover:opacity-70 transition-opacity rounded-xs"
                  >
                    <ScrambleText text={link.label} triggerOnHover />
                  </a>
                </span>
              ))}
            </div>

            <p className="col-start-1 row-start-3 sm:col-start-auto sm:row-start-auto text-left sm:text-right text-[11px] sm:text-[clamp(11px,1.18vw,14px)] font-semibold tracking-[-0.025em] leading-[1.22] text-white/95 max-w-full sm:max-w-none">
              <ScrambleText
                text={'Performance Gear & Racing Essentials\nBuilt for those who live for speed.'}
              />
            </p>
          </div>
        </div>

        {/* Action Row: Shop All Gear Left + About Right */}
        <div className="w-full flex justify-between items-center mt-6 sm:mt-[6vh]">
          <a
            href="#shop-all-gear"
            className="text-[11px] sm:text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase hover:opacity-70 transition-opacity rounded-xs"
          >
            <ScrambleText text="SHOP ALL GEAR" triggerOnHover />
          </a>
          <a
            href={`#${SECTION_IDS.ABOUT}`}
            className="text-[11px] sm:text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase hover:opacity-70 transition-opacity rounded-xs"
          >
            <ScrambleText text="ABOUT" triggerOnHover />
          </a>
        </div>
      </div>

      {/* Bottom Center Model Title */}
      <div className="relative z-10 w-full flex flex-col items-center text-center">
        <h2
          id={SECTION_IDS.HERO_TITLE}
          className="font-['eurolt'] font-normal not-italic uppercase tracking-[-0.06em] leading-[0.82] text-[clamp(2.1rem,10vw,3rem)] sm:text-[clamp(1.75rem,min(4.8vw,7.3vh),4.75rem)]"
        >
          <ScrambleText text="SF 16" />
        </h2>
        <p className="mt-2 sm:mt-3 text-[11px] sm:text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase text-white/95">
          <ScrambleText text="ENGINEERED FOR PERFORMANCE." />
        </p>
      </div>

      {/* Bottom Transition Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-28 sm:h-36 bg-gradient-to-b from-transparent via-black/70 to-black"
      />
    </section>
  );
};

export default Hero;
