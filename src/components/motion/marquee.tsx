import type { CSSProperties, ReactNode } from "react";

/**
 * An endless, slowly drifting row. The content is rendered twice so the loop
 * has no seam; the copy is hidden from assistive technology and from the tab
 * order. CSS pauses it on hover and focus and stops it for reduced motion.
 */
export default function Marquee({
  children,
  reverse = false,
  seconds = 60,
  className = "",
}: {
  children: ReactNode;
  reverse?: boolean;
  /** Time for one full loop. */
  seconds?: number;
  className?: string;
}) {
  return (
    <div
      className={`marquee ${reverse ? "marquee-reverse" : ""} ${className}`}
      style={{ "--marquee-duration": `${seconds}s` } as CSSProperties}
    >
      <div className="marquee-track">
        <div className="marquee-group">{children}</div>
        <div className="marquee-group" aria-hidden="true" inert>
          {children}
        </div>
      </div>
    </div>
  );
}
