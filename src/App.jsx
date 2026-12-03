import { useCallback, useEffect, useState } from 'react';
import { ScrollTrigger } from './animations/gsap';
import ComingSoonPage from './components/ComingSoonPage';
import CustomScrollbar from './components/CustomScrollbar';
import Loader from './components/Loader';
import Footer from './sections/Footer';
import GallerySection from './sections/GallerySection';
import Hero from './sections/Hero';
import ProductSection from './sections/ProductSection';
import TrackShaderSection from './sections/TrackShaderSection';
import { getSmoothScroll, initSmoothScroll, scrollToTarget } from './utils/smoothScroll';

const App = () => {
  const [heroVideoReady, setHeroVideoReady] = useState(false);
  const [loaderActive, setLoaderActive] = useState(true);
  const [comingSoon, setComingSoon] = useState(false);

  const handleMorphStart = useCallback(() => {
    setHeroVideoReady(true);
  }, []);

  const handleLoaderComplete = useCallback(() => {
    setLoaderActive(false);
  }, []);

  const handleBackHome = useCallback(() => {
    setComingSoon(false);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.requestAnimationFrame(() => {
      scrollToTarget(0, { immediate: true });
      window.scrollTo(0, 0);
      ScrollTrigger.refresh();
    });
  }, []);

  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo(0, 0);

    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    const cleanupSmoothScroll = initSmoothScroll();
    getSmoothScroll()?.scrollTo(0, { immediate: true });

    const handleBeforeUnload = () => {
      window.scrollTo(0, 0);
    };

    // Intercept anchor clicks whose target section does not exist and route them to ComingSoonPage
    const handleDocumentClick = (e) => {
      const anchor = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!anchor) return;

      const href = anchor.getAttribute('href') || '';
      if (!href.startsWith('#')) return;

      const targetId = href.slice(1);
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) {
        e.preventDefault();
        e.stopPropagation();
        window.history.pushState({ comingSoon: true }, '', `#${targetId || 'coming-soon'}`);
        setComingSoon(true);
      }
    };

    const handlePopState = () => {
      const hashId = window.location.hash ? window.location.hash.slice(1) : '';
      if (hashId && !document.getElementById(hashId)) {
        setComingSoon(true);
      } else {
        setComingSoon(false);
        window.requestAnimationFrame(() => ScrollTrigger.refresh());
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('popstate', handlePopState);
      cleanupSmoothScroll();
    };
  }, []);

  const overlayActive = loaderActive || comingSoon;

  return (
    <main className="main min-h-screen w-full bg-black text-white font-['inter']">
      <Loader onMorphStart={handleMorphStart} onComplete={handleLoaderComplete} />
      {comingSoon && <ComingSoonPage onBackHome={handleBackHome} />}

      <div inert={overlayActive}>
        <CustomScrollbar />
        <Hero playVideo={heroVideoReady} />
        <GallerySection />
        <ProductSection />
        <TrackShaderSection />
        <Footer />
      </div>
    </main>
  );
};

export default App;
