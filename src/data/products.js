export const PRODUCTS = [
  {
    id: 'apex-helmet',
    name: 'SF Apex Pro Helmet',
    size: 'Size M',
    material: 'Carbon Fiber',
    weight: '1,200g',
    price: 12000,
    image: '/images/pzero.webp',
    bgImage: '/images/pricesectionbg.webp',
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

export const PRODUCT_IMAGES = PRODUCTS.map((product) => product.image);
export const PRODUCT_BG_IMAGES = PRODUCTS.map((product) => product.bgImage);
