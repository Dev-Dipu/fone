import { useCallback, useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';

const LETTERS_AND_SYMBOLS = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  '!', '@', '#', '$', '%', '^', '&', '*', '-', '_', '+', '=', ';',
  ':', '<', '>', ',',
];

const getRandomGlyph = () =>
  LETTERS_AND_SYMBOLS[Math.floor(Math.random() * LETTERS_AND_SYMBOLS.length)];

/**
 * Codrops LineTextHoverAnimations (V2) character-scramble text component.
 * Triggers on screen entry (IntersectionObserver) and optionally on hover,
 * without any background/underline wipe.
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
  const charRefs = useRef([]);
  const isVisibleRef = useRef(false);

  const lines = useMemo(() => String(text).split('\n'), [text]);

  // Flat list of original characters matching charRefs indices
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

  const resetChars = useCallback(() => {
    charRefs.current.forEach((el, idx) => {
      if (!el) return;
      gsap.killTweensOf(el);
      if (originalChars[idx] !== undefined) {
        el.textContent = originalChars[idx];
      }
      gsap.set(el, { opacity: 1 });
    });
  }, [originalChars]);

  const animate = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      resetChars();
      return;
    }

    const els = charRefs.current.filter(Boolean);
    if (!els.length) return;

    resetChars();

    // Scale stagger so short labels match V2's 0.06s cadence and long copy finishes crisply
    const stepDelay = Math.min(0.055, 0.7 / Math.max(els.length, 1));

    els.forEach((charEl, position) => {
      const initialChar = originalChars[position] ?? charEl.textContent;

      gsap.fromTo(
        charEl,
        { opacity: 0 },
        {
          duration: 0.03,
          repeat: 2,
          repeatRefresh: true,
          repeatDelay: 0.05,
          delay: (position + 1) * stepDelay,
          opacity: 1,
          onRepeat: () => {
            charEl.textContent = getRandomGlyph();
          },
          onStart: () => {
            charEl.textContent = getRandomGlyph();
          },
          onComplete: () => {
            gsap.set(charEl, {
              delay: 0.08,
              onComplete: () => {
                charEl.textContent = initialChar;
              },
            });
          },
        }
      );
    });
  }, [originalChars, resetChars]);

  // Trigger when entering a screen/viewport
  useEffect(() => {
    const node = containerRef.current;
    if (!node || !triggerOnView) return;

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

  // Re-animate when text prop changes while already visible (e.g. product switch)
  const prevTextRef = useRef(text);
  useEffect(() => {
    if (prevTextRef.current !== text) {
      prevTextRef.current = text;
      if (isVisibleRef.current) {
        animate();
      }
    }
  }, [text, animate]);

  // Reset charRefs array on render before populating
  charRefs.current = [];
  let charIndex = 0;

  return (
    <Tag
      ref={containerRef}
      className={className}
      onMouseEnter={triggerOnHover ? animate : undefined}
      {...rest}
    >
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
                    {Array.from(word).map((char) => {
                      const currentIdx = charIndex++;
                      return (
                        <span
                          key={`char-${currentIdx}`}
                          ref={(el) => {
                            charRefs.current[currentIdx] = el;
                          }}
                          className="inline"
                        >
                          {char}
                        </span>
                      );
                    })}
                  </span>
                )}
              </span>
            ))}
          </span>
        );
      })}
    </Tag>
  );
};

export default ScrambleText;
