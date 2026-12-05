"use client";

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";

let observer: IntersectionObserver | undefined;

function sharedObserver(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.reveal = "in";
        observer?.unobserve(entry.target);
      }
    },
    // Start a little before the element is fully on screen so the motion has
    // finished by the time the reader's eye gets there.
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  return observer;
}

/**
 * Fades and lifts its content in the first time it scrolls into view.
 *
 * Content is only hidden after hydration and only when it starts below the
 * fold, so the server markup, visitors without JavaScript and anyone who asks
 * for reduced motion always see everything. `index` staggers siblings.
 */
export default function Reveal({
  as: Tag = "div",
  index = 0,
  className,
  style,
  children,
  ...rest
}: {
  as?: ElementType;
  index?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
} & Partial<Record<`aria-${string}` | "id" | "role", string>>) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (element.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    element.dataset.reveal = "pending";
    const io = sharedObserver();
    io.observe(element);
    return () => io.unobserve(element);
  }, []);

  return (
    <Tag
      ref={ref}
      className={className}
      style={{ ...style, "--i": index } as CSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}
