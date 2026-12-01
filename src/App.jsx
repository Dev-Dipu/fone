import { useEffect } from 'react';
import Loader from './components/Loader';
import Hero from './components/Hero';
import GallerySection from './components/GallerySection';
import ProductSection from './components/ProductSection';
import TrackShaderSection from './components/TrackShaderSection';
import Footer from './components/Footer';
import CustomScrollbar from './components/CustomScrollbar';
import { initSmoothScroll } from './utils/smoothScroll';

const App = () => {
  useEffect(() => {
    return initSmoothScroll();
  }, []);

  return (
    <main className="main min-h-screen w-full bg-black text-white font-['inter']">
      <Loader />
      <CustomScrollbar />
      <Hero />
      <GallerySection />
      <ProductSection />
      <TrackShaderSection />
      <Footer />
    </main>
  );
};

export default App;
