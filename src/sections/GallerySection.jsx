import DoubleHoverImage from '../components/DoubleHoverImage';
import { SECTION_IDS } from '../data/navigation';

const GallerySection = () => (
  <section
    id={SECTION_IDS.RACING}
    aria-label="Racing heritage showcase"
    className="relative w-full mt-2 sm:mt-3"
  >
    <div className="relative w-full grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4">
      <DoubleHoverImage
        src="/images/gleft.webp"
        alt="Scuderia Ferrari SF shield emblem on red chassis"
        width={634}
        height={357}
        className="w-full aspect-[16/10] sm:aspect-[634/357]"
        parallaxSpeed={0.08}
      />

      <DoubleHoverImage
        src="/images/gright.webp"
        alt="Driver wearing red Leclerc racing suit from behind"
        width={634}
        height={357}
        className="w-full aspect-[16/10] sm:aspect-[634/357]"
        parallaxSpeed={0.11}
      />

      <DoubleHoverImage
        src="/images/gbottom.webp"
        hoverSrc="/video/loop-vid.mp4"
        alt="Classic number 12 Niki Lauda Ferrari Formula 1 car"
        width={1280}
        height={680}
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

export default GallerySection;
