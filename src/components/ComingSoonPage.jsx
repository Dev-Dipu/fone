import { useEffect, useRef } from 'react';
import { gsap } from '../animations/gsap';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { lockScroll, unlockScroll } from '../utils/smoothScroll';
import ScrambleText from './ScrambleText';

const BUTTON_CLIP = {
  clipPath:
    'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
};

const ComingSoonPage = ({ onBackHome }) => {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const backButtonRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    lockScroll('coming-soon');
    backButtonRef.current?.focus({ preventScroll: true });

    const container = containerRef.current;
    const content = contentRef.current;
    let ctx = null;

    if (container && content && !reducedMotion) {
      ctx = gsap.context(() => {
        gsap.fromTo(
          container,
          { opacity: 0 },
          { opacity: 1, duration: 0.35, ease: 'power2.out' }
        );
        gsap.fromTo(
          content,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.5, delay: 0.08, ease: 'power3.out' }
        );
      }, containerRef);
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onBackHome?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      ctx?.revert();
      unlockScroll('coming-soon');
      previousFocus?.focus?.({ preventScroll: true });
    };
  }, [onBackHome, reducedMotion]);

  return (
    <section
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Page coming soon"
      className="fixed inset-0 z-[90] h-dvh w-full overflow-hidden bg-black text-white select-none flex items-center justify-center px-6"
    >
      {/* Full-bleed Track Background */}
      <img
        src="/images/ogcolorbg.webp"
        alt=""
        width={1280}
        height={750}
        decoding="async"
        draggable="false"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[36%_center] sm:object-center"
      />

      {/* Subtle readability vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,0,0,0.42)_0%,rgba(0,0,0,0.18)_55%,rgba(0,0,0,0.35)_100%)]"
      />

      {/* Centered Message + Angled Yellow CTA */}
      <div
        ref={contentRef}
        className="relative z-10 flex flex-col items-center text-center max-w-[280px] sm:max-w-[460px]"
      >
        <p className="font-['inter'] text-[13px] sm:text-[clamp(13px,1.15vw,17px)] font-semibold tracking-[-0.02em] leading-[1.3] sm:leading-[1.35] text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)]">
          <ScrambleText text="We're working on bringing this page to life." />{' '}
          <br className="hidden sm:inline" />
          <ScrambleText text="Check back soon for something worth the wait." />
        </p>

        <button
          ref={backButtonRef}
          type="button"
          onClick={onBackHome}
          style={BUTTON_CLIP}
          className="mt-4 sm:mt-5 w-[220px] sm:w-auto inline-flex items-center justify-center bg-[#F5E51B] hover:bg-[#ffef38] active:scale-[0.985] text-black font-['inter'] font-extrabold italic uppercase tracking-[0.01em] text-[11px] sm:text-[clamp(10px,0.9vw,12px)] px-6 sm:px-11 py-2.5 sm:py-3 cursor-pointer transition-all duration-150 shadow-[0_8px_24px_rgba(0,0,0,0.45)] focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
        >
          <ScrambleText text="BACK TO HOME" triggerOnHover />
        </button>
      </div>
    </section>
  );
};

export default ComingSoonPage;
