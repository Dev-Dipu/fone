import DoubleHoverImage from './DoubleHoverImage';

const GallerySection = () => {
  return (
    <section
      id="racing"
      aria-label="Racing heritage showcase"
      className="relative w-full  mt-3"
    >
      <div className="relative w-full grid grid-cols-1 sm:grid-cols-2 gap-4">

        <DoubleHoverImage
          src="/images/gleft.png"
          alt="Scuderia Ferrari SF shield emblem on red chassis"
          className="w-full aspect-[634/357]"
          parallaxSpeed={0.08}
        />

        <DoubleHoverImage
          src="/images/gright.png"
          alt="Driver wearing red Leclerc racing suit from behind"
          className="w-full aspect-[634/357]"
          parallaxSpeed={0.11}
        />

        <div className="relative w-full sm:col-span-2 aspect-[1280/680] overflow-hidden bg-black">
          <img
            src="/images/loop-vid.gif"
            alt="Ferrari Formula 1 racing loop"
            className="w-full h-full object-cover block select-none pointer-events-none"
          />

          {/* Bottom Transition Gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 sm:h-36 bg-gradient-to-t from-black via-black/75 to-transparent"
          />
        </div>
      </div>
    </section>
  );
};

export default GallerySection;
