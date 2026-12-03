"use client";

import { useEffect, useRef } from "react";

/**
 * Starts the parent element's CSS and Web Animations on a shared clock when it comes into view.
 * This keeps the start lights, cars, finish lighting and result bars aligned across repaints.
 * A manually paused race stays paused. Renders nothing visible.
 */
export function SyncAnimations() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const root = ref.current?.parentElement;
    if (!root || typeof root.getAnimations !== "function") return;
    const restart = () => {
      if (root.hasAttribute("data-race-paused")) return;
      const now = document.timeline?.currentTime;
      if (now === null || now === undefined) return;
      for (const animation of root.getAnimations({ subtree: true })) animation.startTime = now;
    };
    restart();
    const observer = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) restart(); }, { threshold: 0.35 });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
