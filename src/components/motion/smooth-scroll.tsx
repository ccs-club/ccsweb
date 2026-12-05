"use client";

import Lenis from "lenis";
import { useEffect } from "react";

/* The page's Lenis instance lives outside React on purpose. Holding it in
   state or context would change a value above every page on mount, and an
   update that reaches a Suspense boundary still hydrating makes React throw
   the server HTML away and render that page a second time. */
let current: Lenis | null = null;
let pauses = 0;

/**
 * Stops smooth scrolling until the returned function is called, e.g. while a
 * modal dialog is open. Safe to call when smooth scrolling is off.
 */
export function pauseSmoothScroll(): () => void {
  pauses += 1;
  current?.stop();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    pauses -= 1;
    if (pauses === 0) current?.start();
  };
}

/**
 * Inertial page scrolling. Mount once in the root layout; it renders nothing.
 * It starts after hydration and never starts for visitors who ask for reduced
 * motion, so the server markup and the no-JavaScript page are plain native
 * scrolling.
 *
 * Nested scrollers that must keep native wheel handling (dialogs, the
 * horizontal tracks) carry `data-lenis-prevent`.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const start = () => {
      if (current || motionQuery.matches) return;
      current = new Lenis({
        autoRaf: true,
        lerp: 0.11,
        // Leave the sticky header's height clear above an anchor target.
        anchors: { offset: -88 },
        allowNestedScroll: true,
        stopInertiaOnNavigate: true,
      });
      if (pauses > 0) current.stop();
    };
    const stop = () => {
      current?.destroy();
      current = null;
    };
    const onMotionChange = () => (motionQuery.matches ? stop() : start());

    start();
    motionQuery.addEventListener("change", onMotionChange);
    return () => {
      motionQuery.removeEventListener("change", onMotionChange);
      stop();
    };
  }, []);

  return null;
}
