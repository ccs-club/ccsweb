"use client";

import { useEffect, useRef } from "react";

const DURATION_MS = 1600;

/** Exponential ease-out: fast at first, settling into the final value. */
function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Renders a figure such as "38" or "120+" and counts up to it the first time
 * it scrolls into view. The server renders the final value, and the count only
 * runs for figures that start off screen, so nothing flashes and readers
 * without JavaScript or with reduced motion see the real number.
 */
export default function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ref.current;
    const match = /^(\D*)(\d+)(.*)$/.exec(value);
    if (!element || !match) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    const [, prefix, digits, suffix] = match;
    const target = Number(digits);
    // A year counts from a few decades back rather than from zero.
    const from = target >= 1000 ? target - 25 : 0;
    const render = (current: number) => {
      element.textContent = `${prefix}${current}${suffix}`;
    };
    render(from);

    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const progress = Math.min(1, (now - start) / DURATION_MS);
          render(Math.round(from + (target - from) * easeOutExpo(progress)));
          if (progress < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      render(target);
    };
  }, [value]);

  return (
    <span ref={ref} className="count-up">
      {value}
    </span>
  );
}
