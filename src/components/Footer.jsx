import ScrambleText from './ScrambleText';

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

const Footer = () => {
  return (
    <footer className="relative w-full bg-black text-white overflow-hidden select-none">
      {/* Upper Black Section */}
      <div className="relative z-10 w-full px-[clamp(16px,1.5vw,28px)] pt-[clamp(28px,5vh,48px)]">
        {/* Top Row: Newsletter Copy + Email Form */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div>
            <h2 className="text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white">
              <ScrambleText text="STAY IN THE FAST LANE" />
            </h2>
            <p className="mt-2.5 text-[clamp(12px,1.05vw,14px)] font-medium tracking-[-0.02em] leading-snug text-white/90">
              <ScrambleText text="Get updates on new drops, latest gear and exclusive releases." />
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
            <input
              type="email"
              aria-label="Email address"
              placeholder="Enter your email address"
              className="h-[42px] w-full sm:w-[clamp(250px,22vw,340px)] bg-transparent border border-white/25 rounded-[3px] px-4 text-[clamp(12px,0.95vw,13px)] text-white placeholder:text-white/40 outline-none"
            />
            <button
              type="button"
              style={SUBSCRIBE_CLIP}
              className="h-[42px] px-7 sm:px-8 shrink-0 bg-[#F5E51B] text-black text-[clamp(11px,0.95vw,13px)] font-semibold italic uppercase tracking-[0.02em]"
            >
              SUBSCRIBE
            </button>
          </div>
        </div>

        {/* Middle Row: Explore & Information Links */}
        <div className="mt-[clamp(44px,7.5vh,78px)] flex justify-between items-start gap-8">
          <div>
            <h3 className="text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white mb-3">
              <ScrambleText text="EXPLORE" />
            </h3>
            <ul className="flex flex-col gap-0 text-[clamp(12px,1vw,13.5px)] font-medium tracking-[-0.015em] leading-[1.15] text-[#767676]">
              {EXPLORE_LINKS.map((item) => (
                <li key={item}>
                  <a href={`#${item.toLowerCase().replace(/\s+/g, '-')}`}>
                    <ScrambleText text={item} triggerOnHover />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="text-right">
            <h3 className="text-[clamp(12px,1.05vw,14px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white mb-3">
              <ScrambleText text="INFORMATION" />
            </h3>
            <ul className="flex flex-col items-end gap-0 text-[clamp(12px,1vw,13.5px)] font-medium tracking-[-0.015em] leading-[1.15] text-[#767676]">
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

        {/* Brand Display Wordmark */}
        <div className="mt-[clamp(24px,4vh,44px)] pb-[clamp(6px,1vh,12px)] w-full flex justify-center">
          <p className="font-['eurolt'] italic font-bold uppercase tracking-[-0.08em] leading-[0.82] text-white text-center whitespace-nowrap text-[clamp(2.4rem,10.8vw,11.5rem)]">
            SPEED FORMULA
          </p>
        </div>
      </div>

      {/* Lower Red Background Band */}
      <div className="relative w-full h-[clamp(180px,24vw,330px)] bg-[url('/images/red-bg-footer.png')] bg-cover bg-center flex flex-col justify-end px-[clamp(16px,1.5vw,28px)] pb-[clamp(14px,2.2vh,24px)]">
        {/* Bottom Legal, Credits & Social Row */}
        <div className="relative z-30 flex flex-col md:grid md:grid-cols-3 items-start md:items-center gap-2 text-[clamp(11px,0.95vw,13px)] font-semibold uppercase tracking-[-0.02em] leading-none text-white">
          <p className="md:justify-self-start">
            <ScrambleText text="Copyright. © 2026 SF. ALL RIGHTS RESERVED." />
          </p>

          <p className="flex flex-wrap items-center gap-1.5 md:justify-self-center">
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
              <ScrambleText text="@DEV_DIPU" triggerOnHover />
            </a>
          </p>

          <nav
            aria-label="Social links"
            className="flex items-center gap-1.5 md:justify-self-end"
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

      {/* Centered Driver Foreground Image */}
      <img
        src="/images/driver-footer.png"
        alt="Scuderia Ferrari racing driver"
        draggable="false"
        className="pointer-events-none select-none absolute bottom-0 left-1/2 -translate-x-1/2 z-20 h-[clamp(300px,44vw,580px)] w-auto max-w-none object-contain"
      />
    </footer>
  );
};

export default Footer;
