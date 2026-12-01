import { useEffect, useRef } from 'react';
import ScrambleText from './ScrambleText';

const NAV_ITEMS = ['HOME', 'PRODUCTS', 'RACING', 'ABOUT'];

const Hero = ({ playVideo = false }) => {
  const videoRef = useRef(null);
  const hasPlayedRef = useRef(false);

  useEffect(() => {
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
  }, [playVideo]);

  return (
    <section
      id="home"
      className="hero relative h-dvh w-full overflow-hidden bg-black flex flex-col justify-between px-[clamp(16px,1.5vw,28px)] pt-[clamp(22px,4.2vh,38px)] pb-[clamp(14px,2.2vh,26px)] select-none"
    >
      {/* Background Video (plays once muted without controls after loader completes) */}
      <video
        ref={videoRef}
        src="/video/herobgvideo.mp4"
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        aria-hidden="true"
        tabIndex={-1}
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center"
      />
      {/* Top Overlay Content */}
      <div className="relative z-10 w-full flex flex-col">
        {/* Upper Row: Headline Left + Nav/Social/Description Right */}
        <div className="w-full flex flex-col sm:flex-row justify-between items-stretch gap-5 sm:gap-4">
          <h1 className="font-['eurolt'] font-normal not-italic uppercase tracking-[-0.085em] leading-[0.88] text-[clamp(2.5rem,min(9.5vw,14.5vh),9.5rem)] pt-1.5 sm:pt-2">
            SPEED
            <br />
            FORMULA
          </h1>

          <div className="flex flex-col justify-between items-start sm:items-end text-left sm:text-right gap-3 sm:gap-0 shrink-0 sm:pb-1.5">
            <nav
              aria-label="Primary navigation"
              className="flex flex-wrap items-center justify-start sm:justify-end gap-1 text-[clamp(11px,1.18vw,14px)] font-semibold tracking-[-0.03em] leading-none uppercase"
            >
              {NAV_ITEMS.map((item, idx) => (
                <span key={item} className="inline-flex items-center gap-1">
                  {idx > 0 && <span className="text-white/90">/</span>}
                  <a
                    href={`#${item.toLowerCase()}`}
                    className="hover:opacity-70 transition-opacity"
                  >
                    <ScrambleText text={item} triggerOnHover />
                  </a>
                </span>
              ))}
            </nav>

            <div className="flex items-center text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase">
              <a
                href="https://www.instagram.com/vivekvisualss"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:opacity-70 transition-opacity"
              >
                <ScrambleText text="IG" triggerOnHover />
              </a>
              <span className="mr-1.5">,</span>
              <a
                href="https://www.instagram.com/developer_dipu_/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:opacity-70 transition-opacity"
              >
                <ScrambleText text="IG2" triggerOnHover />
              </a>
            </div>

            <p className="text-[clamp(11px,1.18vw,14px)] font-semibold tracking-[-0.025em] leading-[1.22] text-white/95 max-w-full sm:max-w-none">
              <ScrambleText
                text={'Performance Gear & Racing Essentials\nBuilt for those who live for speed.'}
              />
            </p>
          </div>
        </div>

        {/* Action Row: Shop All Gear Left + About Right */}
        <div className="w-full flex justify-between items-center mt-5 sm:mt-[6vh]">
          <a
            href="#shop-all-gear"
            className="text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase hover:opacity-70 transition-opacity"
          >
            <ScrambleText text="SHOP ALL GEAR" triggerOnHover />
          </a>
          <a
            href="#about"
            className="text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase hover:opacity-70 transition-opacity"
          >
            <ScrambleText text="ABOUT" triggerOnHover />
          </a>
        </div>
      </div>

      {/* Bottom Center Model Title */}
      <div className="relative z-10 w-full flex flex-col items-center text-center">
        <h2
          id="hero-sf16"
          className="font-['eurolt'] font-normal not-italic uppercase tracking-[-0.06em] leading-[0.82] text-[clamp(1.75rem,min(4.8vw,7.3vh),4.75rem)]"
        >
          <ScrambleText text="SF 16" />
        </h2>
        <p className="mt-2.5 sm:mt-3 text-[clamp(11px,1.16vw,13px)] font-semibold tracking-[-0.02em] leading-none uppercase text-white/95">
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
