"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/**
 * Holds the CSS animations inside the parent element still while it is off screen, and lets them run
 * on from the same frame as it scrolls back into view. Off screen, even a transform or opacity loop
 * leaves the compositor and is ticked on the main thread, and a colour, shadow or SVG loop is
 * recomputed there on every frame; paused, they cost nothing. Renders nothing visible.
 *
 * It also marks the parent `data-live` as soon as it is hydrated. A block whose CSS holds its
 * animations paused until then (`:not([data-live])`) costs nothing before its code has run, which
 * matters for blocks that hydrate only when they come near the screen.
 */
export function PauseOffscreen() {
  const ref = useRef<HTMLSpanElement>(null);
  // A layout effect, so the animations are running again before any passive effect lists them
  // (SyncAnimations sets their start time) and before the observer below decides what to hold.
  useLayoutEffect(() => {
    ref.current?.parentElement?.setAttribute("data-live", "");
  }, []);
  useEffect(() => {
    const root = ref.current?.parentElement;
    if (!root || typeof root.getAnimations !== "function" || typeof IntersectionObserver === "undefined") return;
    const held = new Set<Animation>();
    const observer = new IntersectionObserver((entries) => {
      if (entries[entries.length - 1]?.isIntersecting) {
        if (root.hasAttribute("data-race-paused")) return;
        // Nothing held (the block was on screen from the start): nothing to resume, so don't make the
        // browser bring every style up to date just to list the animations.
        if (held.size === 0) return;
        // Only animations that still exist: a style change (reduced motion, say) may have cancelled one.
        for (const animation of root.getAnimations({ subtree: true })) if (held.has(animation)) animation.play();
        held.clear();
        return;
      }
      for (const animation of root.getAnimations({ subtree: true })) {
        if (animation.playState !== "running") continue;
        animation.pause();
        held.add(animation);
      }
    }, { rootMargin: "40px 0px" });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
