import {
  FINISH_FLAG_CHECKERS_D,
  START_LABEL_D,
  TRACK_PATH_D,
  TRACK_SVG_VIEWBOX,
} from '../data/trackCircuit';

const CircuitTrackSvg = ({ svgRef, pathRef, dotRef, flagRef }) => (
  <svg
    ref={svgRef}
    width={TRACK_SVG_VIEWBOX.width}
    height={TRACK_SVG_VIEWBOX.height}
    viewBox={`0 0 ${TRACK_SVG_VIEWBOX.width} ${TRACK_SVG_VIEWBOX.height}`}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    preserveAspectRatio="xMidYMid meet"
    aria-hidden="true"
    className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[6.7%] h-[83%] w-auto z-10 overflow-visible"
  >
    <defs>
      <filter id="trackGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.5" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    {/* Faint reference guide track before line completes */}
    <path
      d={TRACK_PATH_D}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="rgba(255, 235, 23, 0.16)"
    />

    {/* Active Progressive Yellow Circuit Path */}
    <path
      ref={pathRef}
      d={TRACK_PATH_D}
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      stroke="#FFEB17"
    />

    {/* Glowing Lead Tracer Dot */}
    <circle
      ref={dotRef}
      cx="58.0324"
      cy="631.944"
      r="5.5"
      fill="#FFEB17"
      filter="url(#trackGlow)"
      style={{ opacity: 0 }}
    />

    {/* START Label */}
    <path d={START_LABEL_D} fill="#FFEB17" />

    {/* Finish Flag Group */}
    <g ref={flagRef} style={{ opacity: 0.3 }}>
      <path d="M135.75 1.5V11.1141H151.774V1.5H135.75Z" fill="#FFEB17" />
      <path
        d="M135.75 20.7283V11.1141M135.75 11.1141V1.5H151.774V11.1141H135.75Z"
        strokeWidth="3"
        stroke="#FFEB17"
      />
      <path
        d={FINISH_FLAG_CHECKERS_D}
        fill="#FFEB17"
        strokeWidth="3"
        stroke="#FFEB17"
      />
    </g>
  </svg>
);

export default CircuitTrackSvg;
