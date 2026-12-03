import { gsap } from './gsap';

const POLYGON_SAMPLES = 48;

const buildOrganicCutoutClipPath = (width, height, hole) => {
  const { x, y, radius, turn } = hole;
  const points = new Array(POLYGON_SAMPLES);

  for (let i = 0; i < POLYGON_SAMPLES; i++) {
    const angle = (i / POLYGON_SAMPLES) * Math.PI * 2;
    const modulatedRadius =
      radius * (1 + 0.08 * Math.sin(3 * angle + turn) + 0.05 * Math.sin(5 * angle - turn));
    const px = x + Math.cos(angle) * modulatedRadius;
    const py = y + Math.sin(angle) * modulatedRadius;
    points[i] = `${px}px ${py}px`;
  }

  return `polygon(evenodd, 0px 0px, ${width}px 0px, ${width}px ${height}px, 0px ${height}px, 0px 0px, ${points.join(', ')}, ${points[0]})`;
};

/**
 * Manages the organic polygon clip-path hover reveal animation for DoubleHoverImage.
 */
export const createHoverCutoutController = ({ container, bottomEl, topEl }) => {
  const hole = { x: 0, y: 0, radius: 0, turn: 0 };
  let enterTl = null;
  let leaveTl = null;

  const applyClipPath = () => {
    const width = container.offsetWidth;
    const height = container.offsetHeight;
    topEl.style.clipPath = buildOrganicCutoutClipPath(width, height, hole);
  };

  const getPoint = (ev) => {
    const rect = container.getBoundingClientRect();
    if (ev && typeof ev.clientX === 'number' && typeof ev.clientY === 'number') {
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    }
    return { x: rect.width / 2, y: rect.height / 2 };
  };

  const enter = (ev) => {
    leaveTl?.kill();
    enterTl?.kill();

    const point = getPoint(ev);
    if (hole.radius === 0) {
      hole.x = point.x;
      hole.y = point.y;
      gsap.set(bottomEl, { transformOrigin: `${point.x}px ${point.y}px` });
    }

    const width = container.offsetWidth;
    const height = container.offsetHeight;
    const maxCornerDist = Math.max(
      Math.hypot(point.x, point.y),
      Math.hypot(width - point.x, point.y),
      Math.hypot(width - point.x, height - point.y),
      Math.hypot(point.x, height - point.y)
    );
    const targetRadius = 1.2 * maxCornerDist;

    enterTl = gsap
      .timeline({
        defaults: { duration: 0.9, ease: 'power3.inOut' },
      })
      .set(bottomEl, { willChange: 'transform, filter' })
      .set(topEl, { willChange: 'clip-path' })
      .to(
        hole,
        {
          x: point.x,
          y: point.y,
          radius: targetRadius,
          turn: Math.PI,
          onUpdate: applyClipPath,
        },
        0
      )
      .to(
        bottomEl,
        {
          scale: 1.15,
          filter: 'brightness(100%) contrast(100%)',
        },
        0
      )
      .set([bottomEl, topEl], { willChange: 'auto' });
  };

  const leave = (ev) => {
    enterTl?.kill();
    leaveTl?.kill();

    const point = getPoint(ev);

    leaveTl = gsap
      .timeline({
        defaults: { duration: 0.7, ease: 'power3.inOut' },
      })
      .set(bottomEl, { willChange: 'transform, filter' })
      .set(topEl, { willChange: 'clip-path' })
      .to(
        hole,
        {
          x: point.x,
          y: point.y,
          radius: 0,
          turn: 0,
          onUpdate: applyClipPath,
        },
        0
      )
      .to(
        bottomEl,
        {
          scale: 1.3,
          filter: 'brightness(140%) contrast(80%)',
        },
        0
      )
      .set(topEl, { clipPath: 'none' })
      .set([bottomEl, topEl], { willChange: 'auto' });
  };

  const reset = () => {
    enterTl?.kill();
    leaveTl?.kill();
    hole.radius = 0;
    hole.turn = 0;
    topEl.style.clipPath = 'none';
    gsap.set([bottomEl, topEl], { willChange: 'auto' });
  };

  return { enter, leave, reset };
};
