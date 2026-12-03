"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./winner-corks.module.css";

const sides = ["left", "right"] as const;
type Side = typeof sides[number];
const burstOffset: Record<Side, number> = { left: 220, right: 310 };

function milliseconds(value: string) {
  const time = value.trim();
  return /^-?[\d.]+m?s$/.test(time)
    ? Number.parseFloat(time) * (time.endsWith("ms") ? 1 : 1000)
    : NaN;
}

/** Decorative corks share the winner's clock, but escape the track's clipping via a portal. */
export function WinnerCorks() {
  const marker = useRef<HTMLSpanElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);

  useEffect(() => { setHost(document.body); }, []);

  useEffect(() => {
    const root = marker.current?.closest<HTMLElement>("[data-race-visual]");
    const layer = overlay.current;
    if (!host || !root || !layer || typeof root.getAnimations !== "function") return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const flights = new Map<Side, Animation>();
    let winner: HTMLElement | null = null;
    let clock: Animation | undefined;
    let previous: number | null = null;
    let celebrationDelay = NaN;
    let frame = 0;
    let disposed = false;
    const bounds = root.getBoundingClientRect();
    let visible = bounds.bottom > 0 && bounds.top < window.innerHeight
      && bounds.right > 0 && bounds.left < window.innerWidth;

    const cancelFlights = () => {
      for (const flight of flights.values()) flight.cancel();
      flights.clear();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
      cancelFlights();
    };
    const active = () => !disposed && visible && !document.hidden && !reducedMotion.matches
      && !root.hasAttribute("data-race-paused");

    const launch = (side: Side, lateBy: number) => {
      const source = winner?.querySelector<HTMLElement>(`[data-champagne-cork-origin="${side}"]`);
      const cork = layer.querySelector<HTMLElement>(`[data-flying-cork="${side}"]`);
      if (!source || !cork) return;
      const rect = source.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const viewport = window.visualViewport;
      const leftEdge = viewport?.offsetLeft ?? 0;
      const topEdge = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      if (x < leftEdge || x > leftEdge + width || y < topEdge || y > topEdge + height) return;

      const left = side === "left";
      const rise = y - topEdge + 80;
      // Both remain on the rising branch until fully above the viewport. The right cork is slower
      // and tumbles more; horizontal travel is bounded so neither vanishes out of a side first.
      const duration = Math.min(1.8, (left ? 0.82 : 1.02) + rise / (left ? 1500 : 1700));
      const gravity = Math.min(left ? 540 : 710, rise * 1.3 / duration ** 2);
      const velocityY = (-rise - 0.5 * gravity * duration ** 2) / duration;
      const drift = Math.min(width * (left ? 0.19 : 0.25), 90 + rise * (left ? 0.18 : 0.24));
      const destinationX = Math.max(leftEdge + 20, Math.min(leftEdge + width - 20, x + (left ? -drift : drift)));
      const velocityX = (destinationX - x) / duration;
      const frames: Keyframe[] = Array.from({ length: 61 }, (_, index) => {
        const progress = index / 60;
        const time = progress * duration;
        const px = x + velocityX * time;
        const py = y + velocityY * time + 0.5 * gravity * time ** 2;
        const turn = (left ? -20 : 20) + (left ? -820 : 1140) * progress;
        const tumble = (left ? 460 : -650) * progress;
        return {
          offset: progress,
          opacity: 1,
          transform: `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%) rotate(${turn}deg) rotateY(${tumble}deg) rotateX(${progress * 240}deg) scale(${1 - progress * 0.2})`,
        };
      });
      cork.style.width = `${source.offsetWidth || 10}px`;
      cork.style.height = `${source.offsetHeight || 14}px`;
      flights.get(side)?.cancel();
      const flight = cork.animate(frames, { duration: duration * 1000, easing: "linear" });
      flight.currentTime = lateBy;
      flights.set(side, flight);
      flight.onfinish = () => {
        if (flights.get(side) === flight) flights.delete(side);
        flight.cancel();
      };
    };

    const tick = () => {
      frame = 0;
      if (!active()) { stop(); return; }
      const nextWinner = root.querySelector<HTMLElement>("[data-race-winner]");
      if (winner !== nextWinner || !clock || clock.playState === "idle") {
        winner = nextWinner;
        clock = winner?.getAnimations().find((animation) =>
          (animation.effect as KeyframeEffect | null)?.target === winner
          && animation.effect?.getTiming().iterations === Infinity);
        previous = null;
        cancelFlights();
        celebrationDelay = winner ? milliseconds(getComputedStyle(winner).getPropertyValue("--celebration-delay")) : NaN;
      }
      const timing = clock?.effect?.getTiming();
      const duration = timing?.duration;
      const current = clock?.currentTime;
      if (typeof duration === "number" && duration > 0 && typeof current === "number"
        && Number.isFinite(celebrationDelay) && clock?.playState === "running") {
        const time = current - (timing?.delay ?? 0);
        // SyncAnimations can rewind an existing Animation on re-entry; do not keep an old flight.
        if (previous !== null && time < previous) { cancelFlights(); previous = null; }
        if (previous !== null && time >= 0) {
          const cycle = Math.floor(time / duration);
          for (const side of sides) {
            const burst = celebrationDelay + burstOffset[side];
            if (burst < 0 || burst >= duration) continue;
            const event = cycle * duration + burst;
            // Skip stale bursts after a long frame, seek or tab suspension rather than pop late.
            if (previous < event && event <= time && time - event <= 120) launch(side, time - event);
          }
        }
        previous = time;
      } else {
        previous = null;
        cancelFlights();
      }
      frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!active()) stop();
      else if (!frame) frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false;
      wake();
    });
    observer.observe(root);
    const mutations = new MutationObserver(() => {
      if (winner) celebrationDelay = milliseconds(getComputedStyle(winner).getPropertyValue("--celebration-delay"));
      wake();
    });
    mutations.observe(root, { attributes: true, subtree: true, childList: true, attributeFilter: ["data-race-paused", "style"] });
    // Geometry changes cancel the old viewport trajectory; the next burst samples fresh origins.
    const resize = () => { cancelFlights(); wake(); };
    reducedMotion.addEventListener("change", wake);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    wake();

    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      mutations.disconnect();
      reducedMotion.removeEventListener("change", wake);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
    };
  }, [host]);

  return <>
    <span ref={marker} hidden />
    {host && createPortal(<div ref={overlay} className={styles.overlay} aria-hidden="true">
      {sides.map((side) => <i className={styles.cork} data-flying-cork={side} key={side} />)}
    </div>, host)}
  </>;
}
