import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger } from '../animations/gsap';
import FooterBgShader from '../components/FooterBgShader';
import ScrambleText from '../components/ScrambleText';
import {
  CREATOR_CREDITS,
  FOOTER_EXPLORE_LINKS,
  FOOTER_INFO_LINKS,
  FOOTER_SOCIAL_LINKS,
} from '../data/navigation';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { clamp01, easeOutCubic } from '../utils/math';

const SUBSCRIBE_CLIP = {
  clipPath:
    'polygon(0 0, 100% 0, 100% 100%, 11px 100%, 0 calc(100% - 11px))',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Footer = () => {
  const footerRef = useRef(null);
  const wordmarkRef = useRef(null);
  const driverRef = useRef(null);
  const bgParallaxRef = useRef(0);
  const statusTimerRef = useRef(0);

  const [email, setEmail] = useState('');
  const [subscribeStatus, setSubscribeStatus] = useState('idle'); // 'idle' | 'subscribed' | 'invalid'

  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const footer = footerRef.current;
    const wordmark = wordmarkRef.current;
    const driver = driverRef.current;
    if (!footer || !wordmark || !driver) return undefined;

    const state = {
      targetProgress: reducedMotion ? 1 : 0,
      smoothedProgress: reducedMotion ? 1 : 0,
      rafId: 0,
      disposed: false,
    };

    const applyTransforms = (p) => {
      const eased = easeOutCubic(p);
      const wordmarkY = (1 - eased) * 90;
      const wordmarkOpacity = 0.08 + 0.92 * clamp01(p / 0.75);

      wordmark.style.transform = `translate3d(0, ${wordmarkY.toFixed(2)}px, 0)`;
      wordmark.style.opacity = `${wordmarkOpacity.toFixed(3)}`;

      // Foreground driver settles strictly at bottom-0 (0px) once footer reaches full scroll
      const driverY = (1 - eased) * 46;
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

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      ScrollTrigger.create({
        trigger: footer,
        start: 'top 96%',
        end: 'bottom bottom',
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          state.targetProgress = clamp01(self.progress);
          scheduleLerp();
        },
        onRefresh: (self) => {
          state.targetProgress = clamp01(self.progress);
          scheduleLerp();
        },
      });
    });

    mm.add('(prefers-reduced-motion: reduce)', () => {
      state.targetProgress = 1;
      state.smoothedProgress = 1;
      applyTransforms(1);
    });

    return () => {
      state.disposed = true;
      mm.revert();
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
    };
  }, [reducedMotion]);

  useEffect(
    () => () => {
      if (statusTimerRef.current) {
        window.clearTimeout(statusTimerRef.current);
      }
    },
    []
  );

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
    }

    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setSubscribeStatus('invalid');
    } else {
      setSubscribeStatus('subscribed');
      setEmail('');
    }

    statusTimerRef.current = window.setTimeout(() => {
      setSubscribeStatus('idle');
      statusTimerRef.current = 0;
    }, 2000);
  };

  const buttonLabel =
    subscribeStatus === 'subscribed'
      ? 'SUBSCRIBED'
      : subscribeStatus === 'invalid'
        ? 'INVALID EMAIL'
        : 'SUBSCRIBE';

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

          <form
            onSubmit={handleSubscribe}
            noValidate
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-label="Email address"
              aria-invalid={subscribeStatus === 'invalid'}
              placeholder="Enter your email address"
              className="h-[42px] w-full sm:w-[clamp(250px,22vw,340px)] bg-transparent border border-white/25 focus:border-white/70 rounded-[3px] px-4 text-[12px] lg:text-[clamp(12px,0.95vw,13px)] text-white placeholder:text-white/40 transition-colors"
            />
            <button
              type="submit"
              style={SUBSCRIBE_CLIP}
              aria-live="polite"
              className="h-[42px] px-7 sm:px-8 shrink-0 bg-[#F5E51B] hover:bg-[#ffef38] active:scale-[0.99] transition-all text-black text-[12px] lg:text-[clamp(11px,0.95vw,13px)] font-semibold italic uppercase tracking-[0.02em] cursor-pointer"
            >
              {buttonLabel}
            </button>
          </form>
        </div>

        {/* Middle Row (Desktop) / First Row (Mobile): Explore & Information Links */}
        <div className="order-1 lg:order-2 lg:mt-[clamp(44px,7.5vh,78px)] grid grid-cols-2 lg:flex lg:justify-between items-start gap-6 lg:gap-8">
          <div>
            <h3 className="text-[12px] lg:text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white mb-3">
              <ScrambleText text="EXPLORE" />
            </h3>
            <ul className="flex flex-col gap-0.5 lg:gap-0 text-[12px] lg:text-[clamp(12px,1vw,13.5px)] font-medium tracking-[-0.015em] leading-[1.2] lg:leading-[1.15] text-[#767676]">
              {FOOTER_EXPLORE_LINKS.map((item) => (
                <li key={item}>
                  <a
                    href={`#${item.toLowerCase().replace(/\s+/g, '-')}`}
                    className="hover:text-white transition-colors rounded-xs"
                  >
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
              {FOOTER_INFO_LINKS.map((item) => (
                <li key={item}>
                  <a
                    href={`#${item.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    className="hover:text-white transition-colors rounded-xs"
                  >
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
            className="font-['eurolt'] italic font-bold uppercase tracking-[-0.08em] leading-[0.82] text-white text-center whitespace-nowrap text-[clamp(4.6rem,24vw,7.5rem)] sm:text-[clamp(2.4rem,10.8vw,11.5rem)]"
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
            {CREATOR_CREDITS.map((credit, idx) => (
              <span key={credit.label} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span>,</span>}
                <a
                  href={credit.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-75 transition-opacity rounded-xs"
                >
                  <ScrambleText text={credit.label} triggerOnHover />
                </a>
              </span>
            ))}
          </p>

          <nav
            aria-label="Social links"
            className="order-1 md:order-3 flex items-center gap-1.5 md:justify-self-end"
          >
            {FOOTER_SOCIAL_LINKS.map((social, idx) => (
              <span key={social.label} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span aria-hidden="true" className="text-white/90">/</span>}
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:opacity-75 transition-opacity rounded-xs"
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
        src="/images/driver-footer.webp"
        alt="Racing driver in red racing suit and helmet"
        width={444}
        height={592}
        loading="lazy"
        decoding="async"
        draggable="false"
        className="pointer-events-none select-none absolute bottom-0 left-1/2 -translate-x-1/2 z-20 h-[370px] sm:h-[clamp(300px,44vw,580px)] w-auto max-w-none object-contain"
      />
    </footer>
  );
};

export default Footer;
