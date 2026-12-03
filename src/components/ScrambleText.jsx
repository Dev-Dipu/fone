import { useCallback, useEffect, useMemo, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../animations/gsap';

const LETTERS_AND_SYMBOLS = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  '!', '@', '#', '$', '%', '^', '&', '*', '-', '_', '+', '=', ';',
  ':', '<', '>', ',',
];

const getRandomGlyph = () =>
  LETTERS_AND_SYMBOLS[Math.floor(Math.random() * LETTERS_AND_SYMBOLS.length)];

/**
 * Character-scramble typography reveal triggered on viewport entry and/or hover.
 * Uses a screen-reader-only text layer so assistive tech always reads intact copy.
 */
const ScrambleText = ({
  text,
  as: Tag = 'span',
  className = '',
  triggerOnView = true,
  triggerOnHover = false,
  threshold = 0.15,
  ...rest
}) => {
  const containerRef = useRef(null);
  const gsapCtxRef = useRef(null);
  const isVisibleRef = useRef(false);

  const normalizedText = String(text);
  const accessibleText = useMemo(() => normalizedText.replace(/\n+/g, ' '), [normalizedText]);
  const lines = useMemo(() => normalizedText.split('\n'), [normalizedText]);

  const originalChars = useMemo(() => {
    const chars = [];
    lines.forEach((line) => {
      line.split(' ').forEach((word) => {
        if (!word) return;
        Array.from(word).forEach((ch) => chars.push(ch));
      });
    });
    return chars;
  }, [lines]);

  const getCharElements = useCallback(() => {
    const container = containerRef.current;
    if (!container) return [];
    return Array.from(container.querySelectorAll('[data-scramble-char]'));
  }, []);

  const resetChars = useCallback(() => {
    gsapCtxRef.current?.revert();
    gsapCtxRef.current = null;
    const els = getCharElements();
    els.forEach((el, idx) => {
      if (originalChars[idx] !== undefined) {
        el.textContent = originalChars[idx];
      }
      el.style.opacity = '1';
    });
  }, [getCharElements, originalChars]);

  const animate = useCallback(() => {
    if (prefersReducedMotion()) {
      resetChars();
      return;
    }

    const els = getCharElements();
    if (!els.length) return;

    resetChars();

    // Scale stagger so short labels keep a brisk 0.055s cadence and long copy finishes crisply
    const stepDelay = Math.min(0.055, 0.7 / Math.max(els.length, 1));

    gsapCtxRef.current = gsap.context(() => {
      const tl = gsap.timeline();

      els.forEach((charEl, position) => {
        const initialChar = originalChars[position] ?? charEl.textContent;
        const startAt = (position + 1) * stepDelay;

        tl.fromTo(
          charEl,
          { opacity: 0 },
          {
            duration: 0.03,
            repeat: 2,
            repeatRefresh: true,
            repeatDelay: 0.05,
            opacity: 1,
            onStart: () => {
              charEl.textContent = getRandomGlyph();
            },
            onRepeat: () => {
              charEl.textContent = getRandomGlyph();
            },
          },
          startAt
        );

        tl.call(
          () => {
            charEl.textContent = initialChar;
          },
          null,
          startAt + 0.27
        );
      });
    }, containerRef);
  }, [getCharElements, originalChars, resetChars]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || !triggerOnView) {
      return () => resetChars();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !isVisibleRef.current) {
            isVisibleRef.current = true;
            animate();
          } else if (!entry.isIntersecting) {
            isVisibleRef.current = false;
          }
        });
      },
      { threshold }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      resetChars();
    };
  }, [animate, resetChars, threshold, triggerOnView]);

  const prevTextRef = useRef(normalizedText);
  useEffect(() => {
    if (prevTextRef.current !== normalizedText) {
      prevTextRef.current = normalizedText;
      if (isVisibleRef.current) {
        animate();
      }
    }
  }, [normalizedText, animate]);

  return (
    <Tag
      ref={containerRef}
      className={className}
      onMouseEnter={triggerOnHover ? animate : undefined}
      {...rest}
    >
      <span className="sr-only">{accessibleText}</span>
      <span aria-hidden="true">
        {lines.map((line, lineIdx) => {
          const words = line.split(' ');
          return (
            <span key={`line-${lineIdx}`}>
              {lineIdx > 0 && <br />}
              {words.map((word, wordIdx) => (
                <span key={`word-${lineIdx}-${wordIdx}`}>
                  {wordIdx > 0 && ' '}
                  {word && (
                    <span className="inline-block whitespace-nowrap">
                      {Array.from(word).map((char, charIdx) => (
                        <span
                          key={`char-${lineIdx}-${wordIdx}-${charIdx}`}
                          data-scramble-char
                          className="inline"
                        >
                          {char}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
              ))}
            </span>
          );
        })}
      </span>
    </Tag>
  );
};

export default ScrambleText;
