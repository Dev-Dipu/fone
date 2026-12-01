import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import ShaderTransitionMedia from './ShaderTransitionMedia';
import ScrambleText from './ScrambleText';

const PRODUCTS = [
  {
    id: 'apex-helmet',
    name: 'SF Apex Pro Helmet',
    size: 'Size M',
    material: 'Carbon Fiber',
    weight: '1,200g',
    price: 12000,
    image: '/images/pzero.png',
    bgImage: '/images/pricesectionbg.png',
    leftSpec: {
      title: 'CARBON FIBRE SHELL',
      description:
        'Lightweight construction with a high-strength outer shell for enhanced impact protection.',
    },
    rightSpec: {
      title: 'AERODYNAMIC DESIGN',
      description:
        'Optimized airflow, streamlined profile and precision-engineered ventilation.',
    },
  },
  {
    id: 'apex-gloves',
    name: 'SF Apex Race Gloves',
    size: 'Size M',
    material: 'Aramid Grip',
    weight: '180g',
    price: 1200,
    image: '/images/pone.webp',
    bgImage: '/images/pricesectionbg_gloves.webp',
    leftSpec: {
      title: 'EXTERNAL SEAM STITCH',
      description:
        'Zero-pressure outer stitch construction engineered for uninterrupted steering wheel feedback.',
    },
    rightSpec: {
      title: 'SILICONE GRIP PALM',
      description:
        'High-friction palm mapping calibrated for wet and dry Grand Prix cockpit control.',
    },
  },
  {
    id: 'mono-helmet',
    name: 'SF Mono Carbon Helmet',
    size: 'Size M',
    material: 'Carbon Fiber',
    weight: '1,180g',
    price: 13500,
    image: '/images/ptwo.webp',
    bgImage: '/images/pricesectionbg_mono.webp',
    leftSpec: {
      title: 'AUTOCLAVE CARBON WEAVE',
      description:
        'Ultra-rigid monochrome carbon shell delivering maximum energy absorption at minimum mass.',
    },
    rightSpec: {
      title: 'OPTICAL VISOR LOCK',
      description:
        'Anti-fog panoramic shield with tear-off posts and high-speed central locking latch.',
    },
  },
  {
    id: 'pro-suit',
    name: 'SF Pro Race Suit',
    size: 'Size M',
    material: 'Nomex Aramid',
    weight: '1,450g',
    price: 8500,
    image: '/images/pthree.webp',
    bgImage: '/images/pricesectionbg_suit.webp',
    leftSpec: {
      title: 'FIREPROOF ARAMID WEAVE',
      description:
        'FIA-homologated multi-layer protection engineered for extreme cockpit thermal resistance.',
    },
    rightSpec: {
      title: 'ERGONOMIC RACE FIT',
      description:
        'Pre-curved sleeves and breathable stretch panels built for unrestricted steering agility.',
    },
  },
];

const PRODUCT_IMAGES = PRODUCTS.map((p) => p.image);
const BG_IMAGES = PRODUCTS.map((p) => p.bgImage);

const CHAMFER_LARGE = {
  clipPath:
    'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))',
};

const ProductSection = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [quantity, setQuantity] = useState(1);
  const [addedId, setAddedId] = useState(null);

  const leftSpecRef = useRef(null);
  const rightSpecRef = useRef(null);
  const cardMetaRef = useRef(null);
  const hasMountedRef = useRef(false);

  const activeProduct = PRODUCTS[selectedIndex];
  const secondaryProducts = PRODUCTS.map((item, idx) => ({ item, idx })).filter(
    ({ idx }) => idx !== selectedIndex
  );

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const targets = [leftSpecRef.current, rightSpecRef.current, cardMetaRef.current].filter(Boolean);
    if (!targets.length) return;

    const tween = gsap.fromTo(
      targets,
      { opacity: 0.2, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        stagger: 0.03,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    );

    return () => tween.kill();
  }, [selectedIndex]);

  const handleSelectProduct = (idx, thumbPos) => {
    if (idx === selectedIndex) return;
    // Sweep left or right naturally based on thumbnail slot clicked
    setDirection(thumbPos === 0 ? -1 : 1);
    setSelectedIndex(idx);
    setQuantity(1);
    setAddedId(null);
  };

  const handleAddToCart = (id) => {
    setAddedId(id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === id ? null : prev));
    }, 1500);
  };

  return (
    <section
      id="products"
      aria-label="Featured racing gear"
      className="relative w-full min-h-dvh overflow-hidden bg-black flex items-center px-5 md:px-[clamp(16px,1.5vw,28px)] pt-14 pb-6 md:py-10 select-none"
    >
      {/* WebGL Shader Backdrop with Speed-Warp Transition & Scroll Parallax */}
      <ShaderTransitionMedia
        src={activeProduct.bgImage}
        preloadSrcs={BG_IMAGES}
        direction={direction}
        parallaxSpeed={0.08}
        displacementStrength={0.14}
        chromaticStrength={0.015}
        duration={1.0}
        className="absolute inset-0 w-full h-full z-0"
      />

      {/* Top Seam Blend */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 sm:h-28 bg-gradient-to-b from-black via-black/45 to-transparent"
      />

      {/* Bottom Readability Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-64 md:h-40 bg-gradient-to-t from-black via-black/80 to-transparent"
      />

      <div className="relative z-20 w-full grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-center gap-5 md:gap-6">
        {/* Left Feature Callout */}
        <div
          ref={leftSpecRef}
          className="order-2 md:order-1 mt-10 md:mt-0 text-left max-w-[290px] md:max-w-[300px] justify-self-start md:-mt-16"
        >
          <h3 className="text-[11px] md:text-[clamp(11px,1.1vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-tight text-white">
            <ScrambleText text={activeProduct.leftSpec.title} />
          </h3>
          <p className="mt-1 text-[11px] md:text-[clamp(11px,1.05vw,13px)] font-medium tracking-[-0.015em] leading-[1.3] text-white/90">
            <ScrambleText text={activeProduct.leftSpec.description} />
          </p>
        </div>

        {/* Center Featured Card + Image-Only Thumbnail Selector */}
        <div className="order-1 md:order-2 w-[245px] sm:w-[270px] md:w-[clamp(165px,min(21.5vw,38vh),310px)] mx-auto flex flex-col items-center">
          {/* Main Featured Product Card */}
          <div className="w-full bg-white text-black shadow-2xl">
            <div className="w-full aspect-[272/288] overflow-hidden bg-[#ececec]">
              <ShaderTransitionMedia
                src={activeProduct.image}
                preloadSrcs={PRODUCT_IMAGES}
                direction={direction}
                parallaxSpeed={0}
                displacementStrength={0.09}
                chromaticStrength={0.008}
                duration={0.85}
                className="w-full h-full"
              />
            </div>

            <div
              ref={cardMetaRef}
              className="px-2.5 py-2 sm:px-3.5 sm:py-3 flex flex-col gap-0.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] md:text-[clamp(10px,1.05vw,13px)] font-medium tracking-[-0.02em] text-neutral-900 truncate">
                  <ScrambleText text={activeProduct.name} />
                </span>
                <span className="text-[11px] md:text-[clamp(9.5px,0.98vw,12px)] font-medium tracking-[-0.02em] text-neutral-900 shrink-0">
                  <ScrambleText text={activeProduct.size} />
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] md:text-[clamp(9.5px,0.98vw,12px)] font-normal tracking-[-0.01em] text-neutral-500">
                  <ScrambleText text={activeProduct.material} />
                </span>
                <span className="text-[11px] md:text-[clamp(9.5px,0.98vw,12px)] font-normal tracking-[-0.01em] text-neutral-500">
                  <ScrambleText text={activeProduct.weight} />
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="inline-flex items-center bg-neutral-100 h-6 px-1.5 gap-2 text-neutral-700 text-[11px] font-medium">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-1 hover:text-black cursor-pointer transition-colors"
                  >
                    &minus;
                  </button>
                  <span className="tabular-nums min-w-[1ch] text-center text-neutral-900">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="px-1 hover:text-black cursor-pointer transition-colors"
                  >
                    +
                  </button>
                </div>

                <span className="text-[14px] sm:text-[15px] font-medium tracking-[-0.02em] text-neutral-900 tabular-nums">
                  ${(activeProduct.price * quantity).toLocaleString('en-US')}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Add To Cart Button */}
          <button
            type="button"
            onClick={() => handleAddToCart(activeProduct.id)}
            style={CHAMFER_LARGE}
            className="w-full mt-2 bg-[#FFE250] hover:bg-[#ffea75] active:scale-[0.99] transition-all text-black italic font-semibold uppercase tracking-[-0.02em] text-[11px] sm:text-[12px] py-2 sm:py-2.5 cursor-pointer"
          >
            {addedId === activeProduct.id ? 'ADDED TO CART' : 'ADD TO CART'}
          </button>

          {/* 3 Secondary Image-Only Product Selectors */}
          <div className="w-full mt-3.5 sm:mt-4 grid grid-cols-3 gap-2">
            {secondaryProducts.map(({ item, idx }, thumbPos) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Select ${item.name}`}
                onClick={() => handleSelectProduct(idx, thumbPos)}
                className="group relative w-full aspect-[81/86] overflow-hidden bg-[#ececec] ring-1 ring-white/20 hover:ring-[#FFE250] transition-all duration-300 shadow-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE250]"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover block transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        </div>

        {/* Right Feature Callout */}
        <div
          ref={rightSpecRef}
          className="order-3 text-right max-w-[290px] md:max-w-[300px] justify-self-end md:-mt-16"
        >
          <h3 className="text-[11px] md:text-[clamp(11px,1.1vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-tight text-white">
            <ScrambleText text={activeProduct.rightSpec.title} />
          </h3>
          <p className="mt-1 text-[11px] md:text-[clamp(11px,1.05vw,13px)] font-medium tracking-[-0.015em] leading-[1.3] text-white/90">
            <ScrambleText text={activeProduct.rightSpec.description} />
          </p>
        </div>
      </div>
      {/* Bottom Transition Gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-24 sm:h-36 bg-gradient-to-t from-black via-black/75 to-transparent"
          />
    </section>
  );
};

export default ProductSection;
