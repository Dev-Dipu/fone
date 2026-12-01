import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ScrambleText from './ScrambleText';
import FooterBgShader from './FooterBgShader';

gsap.registerPlugin(ScrollTrigger);

const EXPLORE_LINKS = [
  'Shop All',
  'Helmets',
  'Racing Apparel',
  'Gloves',
  'Accessories',
];

const INFO_LINKS = [
  'About Us',
  'Contact',
  'Shipping & Returns',
  'FAQs',
  'Privacy Policy',
];

const SOCIAL_LINKS = [
  { label: 'IG', href: 'https://www.instagram.com/developer_dipu_/' },
  { label: 'WP', href: 'https://www.instagram.com/developer_dipu_/' },
  { label: 'TWITTER', href: 'https://www.instagram.com/vivekvisualss' },
  { label: 'REDDIT', href: 'https://www.instagram.com/vivekvisualss' },
];

const SUBSCRIBE_CLIP = {
  clipPath:
    'polygon(0 0, 100% 0, 100% 100%, 11px 100%, 0 calc(100% - 11px))',
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);

const Footer = () => {
  const footerRef = useRef(null);
  const wordmarkRef = useRef(null);
  const driverRef = useRef(null);
  const bgParallaxRef = useRef(0);

  useEffect(() => {
    const footer = footerRef.current;
    const wordmark = wordmarkRef.current;
    const driver = driverRef.current;
    if (!footer || !wordmark || !driver) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const state = {
      targetProgress: reducedMotion ? 1 : 0,
      smoothedProgress: reducedMotion ? 1 : 0,
      rafId: 0,
      disposed: false,
    };

    const applyTransforms = (p) => {
      const wordmarkEase = easeOutCubic(p);
      const wordmarkY = (1 - wordmarkEase) * 90;
      const wordmarkOpacity = 0.08 + 0.92 * clamp01(p / 0.75);

      wordmark.style.transform = `translate3d(0, ${wordmarkY.toFixed(2)}px, 0)`;
      wordmark.style.opacity = `${wordmarkOpacity.toFixed(3)}`;

      // Foreground driver settles exactly at bottom-0 (0px) once footer reaches full scroll
      const driverY = (1 - easeOutCubic(p)) * 46;
      driver.style.transform = `translate3d(0, ${driverY.toFixed(2)}px, 0)`;

      // Background shader depth parallax settles cleanly at 0
      bgParallaxRef.current = (1 - p) * -0.035;
    };

    const stepLerp = () => {
      state.rafId = 0;
      if (state.disposed) return;

      const diff = state.targetProgress - state.smoothedProgress;
      if (Math.abs(diff) < 0.0005) {
        state.smoothedProgress = state.targetProgress;
        applyTransforms(state.smoothedProgress);
        return;
      }

      state.smoothedProgress += diff * 0.135;
      applyTransforms(state.smoothedProgress);
      state.rafId = window.requestAnimationFrame(stepLerp);
    };

    const scheduleLerp = () => {
      if (!state.rafId && !state.disposed) {
        state.rafId = window.requestAnimationFrame(stepLerp);
      }
    };

    applyTransforms(state.smoothedProgress);

    const updateProgressFromRect = () => {
      if (reducedMotion || state.disposed) return;
      const vh = window.innerHeight || 1;
      const rect = footer.getBoundingClientRect();
      const startTop = vh * 0.96;
      const totalTravel = Math.max(1, startTop - (vh - rect.height));
      const raw = clamp01((startTop - rect.top) / totalTravel);
      const atBottom = rect.bottom <= vh + 1.5;
      state.targetProgress = atBottom ? 1 : raw;
      scheduleLerp();
    };

    const gsapCtx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: footer,
        start: 'top 96%',
        end: 'bottom bottom',
        invalidateOnRefresh: true,
        onUpdate: updateProgressFromRect,
        onRefresh: updateProgressFromRect,
      });
    }, footerRef);

    window.addEventListener('scroll', updateProgressFromRect, { passive: true });
    window.addEventListener('resize', updateProgressFromRect, { passive: true });
    updateProgressFromRect();

    return () => {
      state.disposed = true;
      window.removeEventListener('scroll', updateProgressFromRect);
      window.removeEventListener('resize', updateProgressFromRect);
      gsapCtx.revert();
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
    };
  }, []);

  return (
    <footer
      ref={footerRef}
      className="relative w-full bg-black text-white overflow-hidden select-none"
    >
      {/* Upper Black Section */}
      <div className="relative z-10 w-full flex flex-col px-5 sm:px-[clamp(16px,1.5vw,28px)] pt-8 sm:pt-[clamp(28px,5vh,48px)]">
        {/* Top Row (Desktop) / Second Row (Mobile): Newsletter Copy + Email Form */}
        <div className="order-2 lg:order-1 mt-9 lg:mt-0 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 lg:gap-6">
          <div>
            <h2 className="text-[12px] lg:text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white">
              <ScrambleText text="STAY IN THE FAST LANE" />
            </h2>
            <p className="mt-2.5 text-[11.5px] sm:text-[12px] lg:text-[clamp(12px,1.05vw,14px)] font-medium tracking-[-0.02em] leading-snug text-white/90">
              <ScrambleText text="Get updates on new drops," />{' '}
              <br className="lg:hidden" />
              <ScrambleText text="latest gear and exclusive releases." />
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            <input
              type="email"
              aria-label="Email address"
              placeholder="Enter your email address"
              className="h-[42px] w-full sm:w-[clamp(250px,22vw,340px)] bg-transparent border border-white/25 rounded-[3px] px-4 text-[12px] lg:text-[clamp(12px,0.95vw,13px)] text-white placeholder:text-white/40 outline-none"
            />
            <button
              type="button"
              style={SUBSCRIBE_CLIP}
              className="h-[42px] px-7 sm:px-8 shrink-0 bg-[#F5E51B] text-black text-[12px] lg:text-[clamp(11px,0.95vw,13px)] font-semibold italic uppercase tracking-[0.02em]"
            >
              SUBSCRIBE
            </button>
          </div>
        </div>

        {/* Middle Row (Desktop) / First Row (Mobile): Explore & Information Links */}
        <div className="order-1 lg:order-2 lg:mt-[clamp(44px,7.5vh,78px)] grid grid-cols-2 lg:flex lg:justify-between items-start gap-6 lg:gap-8">
          <div>
            <h3 className="text-[12px] lg:text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white mb-3">
              <ScrambleText text="EXPLORE" />
            </h3>
            <ul className="flex flex-col gap-0.5 lg:gap-0 text-[12px] lg:text-[clamp(12px,1vw,13.5px)] font-medium tracking-[-0.015em] leading-[1.2] lg:leading-[1.15] text-[#767676]">
              {EXPLORE_LINKS.map((item) => (
                <li key={item}>
                  <a href={`#${item.toLowerCase().replace(/\s+/g, '-')}`}>
                    <ScrambleText text={item} triggerOnHover />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="text-left lg:text-right">
            <h3 className="text-[12px] lg:text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white mb-3">
              <ScrambleText text="INFORMATION" />
            </h3>
            <ul className="flex flex-col items-start lg:items-end gap-0.5 lg:gap-0 text-[12px] lg:text-[clamp(12px,1vw,13.5px)] font-medium tracking-[-0.015em] leading-[1.2] lg:leading-[1.15] text-[#767676]">
              {INFO_LINKS.map((item) => (
                <li key={item}>
                  <a href={`#${item.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
                    <ScrambleText text={item} triggerOnHover />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Brand Display Wordmark (overflow-hidden mask for scroll lerp rise; full-bleed overflow on mobile) */}
        <div className="order-3 mt-16 sm:mt-[clamp(24px,4vh,44px)] pb-0 sm:pb-[clamp(6px,1vh,12px)] -mx-5 w-[calc(100%+2.5rem)] sm:mx-0 sm:w-full flex justify-center overflow-hidden">
          <p
            ref={wordmarkRef}
            className="font-['eurolt'] italic font-bold uppercase tracking-[-0.08em] leading-[0.82] text-white text-center whitespace-nowrap text-[clamp(4.6rem,24vw,7.5rem)] sm:text-[clamp(2.4rem,10.8vw,11.5rem)] will-change-transform"
          >
            SPEED FORMULA
          </p>
        </div>
      </div>

      {/* Lower Red Background Band with Interactive WebGL Ember Shader */}
      <div className="relative w-full h-[230px] sm:h-[clamp(180px,24vw,330px)] overflow-hidden flex flex-col justify-end px-5 sm:px-[clamp(16px,1.5vw,28px)] pb-5 sm:pb-[clamp(14px,2.2vh,24px)]">
        <FooterBgShader parallaxRef={bgParallaxRef} />

        {/* Bottom Legal, Credits & Social Row */}
        <div className="relative z-30 flex flex-col md:grid md:grid-cols-3 items-center md:items-center text-center md:text-left gap-1.5 md:gap-2 text-[11px] md:text-[clamp(11px,0.95vw,13px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white">
          <p className="order-2 md:order-1 md:justify-self-start">
            <ScrambleText text="Copyright. © 2026 SF. ALL RIGHTS RESERVED." />
          </p>

          <p className="order-3 md:order-2 flex flex-wrap justify-center items-center gap-1.5 md:justify-self-center">
            <span>BUILD BY</span>
            <span aria-hidden="true">|</span>
            <a
              href="https://www.instagram.com/vivekvisualss"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-75 transition-opacity"
            >
              <ScrambleText text="@VIVEKVISUALSS" triggerOnHover />
            </a>
            <span>,</span>
            <a
              href="https://www.instagram.com/developer_dipu_/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-75 transition-opacity"
            >
              <ScrambleText text="@DEVELOPER_DIPU_" triggerOnHover />
            </a>
          </p>

          <nav
            aria-label="Social links"
            className="order-1 md:order-3 flex items-center gap-1.5 md:justify-self-end"
          >
            {SOCIAL_LINKS.map((social, idx) => (
              <span key={social.label} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span className="text-white/90">/</span>}
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-75 transition-opacity"
                >
                  <ScrambleText text={social.label} triggerOnHover />
                </a>
              </span>
            ))}
          </nav>
        </div>
      </div>

      {/* Centered Driver Foreground Image (parallax settles strictly at bottom-0) */}
      <img
        ref={driverRef}
        src="/images/driver-footer.png"
        alt="Scuderia Ferrari racing driver"
        draggable="false"
        className="pointer-events-none select-none absolute bottom-0 left-1/2 -translate-x-1/2 z-20 h-[370px] sm:h-[clamp(300px,44vw,580px)] w-auto max-w-none object-contain will-change-transform"
      />
    </footer>
  );
};

export default Footer;
