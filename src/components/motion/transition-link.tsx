"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ComponentProps } from "react";

/* Longest the old page stays frozen while the next one loads. Prefetched
   pages arrive well within it; a slow one just finishes without the fade. */
const MAX_WAIT_MS = 600;

let finishPending: (() => void) | undefined;

function finish() {
  finishPending?.();
  finishPending = undefined;
}

/**
 * Lets the transition started by `TransitionLink` capture the new page. Mount
 * once in the root layout.
 */
export function PageTransitionListener() {
  const pathname = usePathname();
  useEffect(() => {
    // The new route has committed; let the browser snapshot it next frame.
    requestAnimationFrame(finish);
  }, [pathname]);
  return null;
}

/**
 * A `next/link` that crossfades to another page with the browser's View
 * Transitions API. It is started from the click rather than from a
 * `<ViewTransition>` in the server-rendered tree, which would hold back
 * streamed content on every first load. Same-page links (hashes), reduced
 * motion and browsers without the API navigate normally.
 */
export default function TransitionLink({
  onNavigate,
  href,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <Link
      {...props}
      href={href}
      onNavigate={(event) => {
        let cancelled = false;
        onNavigate?.({
          preventDefault() {
            cancelled = true;
            event.preventDefault();
          },
        });
        if (cancelled) return;

        const target = new URL(href, window.location.href);
        if (
          !document.startViewTransition ||
          target.pathname === pathname ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          return;
        }

        event.preventDefault();
        finish();
        document.startViewTransition(
          () =>
            new Promise<void>((resolve) => {
              finishPending = resolve;
              window.setTimeout(resolve, MAX_WAIT_MS);
              router.push(href);
            }),
        );
      }}
    />
  );
}
