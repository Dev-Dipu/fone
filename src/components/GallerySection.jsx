import DoubleHoverImage from './DoubleHoverImage';

const GallerySection = () => {
  return (
    <section
      id="racing"
      aria-label="Racing heritage showcase"
      className="relative w-full mt-2 sm:mt-3"
    >
      <div className="relative w-full grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">

        <DoubleHoverImage
          src="/images/gleft.png"
          alt="Scuderia Ferrari SF shield emblem on red chassis"
          className="w-full aspect-[16/10] sm:aspect-[634/357]"
          parallaxSpeed={0.08}
        />

        <DoubleHoverImage
          src="/images/gright.png"
          alt="Driver wearing red Leclerc racing suit from behind"
          className="w-full aspect-[16/10] sm:aspect-[634/357]"
          parallaxSpeed={0.11}
        />

        <DoubleHoverImage
          src="/images/gbottom.png"
          hoverSrc="/images/loop-vid.gif"
          alt="Classic number 12 Niki Lauda Ferrari Formula 1 car"
          className="w-full sm:col-span-2 aspect-[16/10] sm:aspect-[1280/680]"
          parallaxSpeed={0.09}
          bottomGrayscale
        >
          {/* Bottom Transition Gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 sm:h-36 bg-gradient-to-t from-black via-black/75 to-transparent"
          />
        </DoubleHoverImage>
      </div>
    </section>
  );
};

export default GallerySection;
