"use client";

import { useLayoutEffect, useRef } from "react";
import { loadingTimeline, positionAt, terminalSpeed, type LoadingDynamics } from "@/lib/site-race/loading-dynamics";

export function RaceMotion({ dynamics }: { dynamics: LoadingDynamics }) {
  const ref = useRef<HTMLSpanElement>(null);

  // Register before PauseOffscreen and SyncAnimations collect animations in their effects.
  useLayoutEffect(() => {
    const root = ref.current?.closest("[data-race-visual]");
    if (!root) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const targets = Array.from(root.querySelectorAll<HTMLElement>(
      "[data-race-car], [data-race-bar], [data-race-finish], [data-race-value], [data-race-marks], [data-race-winner]",
    ));
    const cars = targets.filter((target) => target.hasAttribute("data-race-car"));
    const cycle = 10;
    const launch = 1.6;
    const staged = 0.5 / cycle;
    const start = launch / cycle;
    const available = cycle - launch;
    const animations = new Map<HTMLElement, Animation>();
    const readouts = Array.from(root.querySelectorAll<HTMLElement>("[data-race-readout]"));
    const staticReadouts = new Map(readouts.map((node) => [node, node.textContent]));
    let readoutFrame = 0;
    const markWidths = new Map<HTMLElement, { value: string; priority: string }>();
    const bounds = root.getBoundingClientRect();
    let visible = bounds.bottom > -40 && bounds.top < window.innerHeight + 40
      && bounds.right > 0 && bounds.left < window.innerWidth;
    const cancel = () => {
      for (const animation of animations.values()) animation.cancel();
      animations.clear();
      for (const [marks, width] of markWidths) {
        if (width.value) marks.style.setProperty("width", width.value, width.priority);
        else marks.style.removeProperty("width");
      }
      markWidths.clear();
    };
    const tickReadouts = () => {
      readoutFrame = 0;
      if (!visible || document.hidden || reducedMotion.matches) return;
      for (const node of readouts) {
        const lane = node.dataset.raceReadout;
        if (lane !== "a" && lane !== "b" && lane !== "c") continue;
        const car = cars.find((target) => target.dataset.raceLane === lane);
        const clock = car && animations.get(car);
        if (typeof clock?.currentTime !== "number") continue;
        const elapsed = Math.max(0, (clock.currentTime % (cycle * 1000)) - launch * 1000);
        const lcp = dynamics.lanes[lane].lcpMs;
        const text = lcp === null && elapsed >= dynamics.capMs ? `>${dynamics.capMs / 1000}s`
          : `${(Math.min(elapsed, lcp ?? dynamics.capMs) / 1000).toFixed(3)}s`;
        if (node.textContent !== text) node.textContent = text;
      }
      readoutFrame = requestAnimationFrame(tickReadouts);
    };
    const syncReadouts = () => {
      if (!visible || document.hidden || reducedMotion.matches) {
        cancelAnimationFrame(readoutFrame);
        readoutFrame = 0;
        if (reducedMotion.matches) for (const [node, text] of staticReadouts) node.textContent = text;
      } else if (!readoutFrame) readoutFrame = requestAnimationFrame(tickReadouts);
    };
    const apply = (target: HTMLElement | undefined, frames: Keyframe[]) => {
      if (!target || typeof target.animate !== "function") return;
      const existing = animations.get(target);
      if (existing) {
        // Keep the shared clock and offscreen/manual pause state when geometry changes.
        (existing.effect as KeyframeEffect).setKeyframes(frames);
      } else {
        const animation = target.animate(frames, {
          duration: cycle * 1000, iterations: Infinity, easing: "linear", fill: "both",
        });
        if (!visible || root.hasAttribute("data-race-paused")) animation.pause();
        animations.set(target, animation);
      }
    };
    // Keep the last value when clipping a late pulse to the end of the loop.
    const uniqueOffsets = (frames: Keyframe[]) => frames.filter((frame, index) =>
      index === frames.length - 1 || Number(frame.offset) < Number(frames[index + 1].offset));
    const update = () => {
      // Cancelling restores the CSS final positions without overriding their responsive lengths.
      if (reducedMotion.matches) {
        cancel();
        syncReadouts();
        return;
      }

      for (const car of cars) {
        const kind = car.dataset.raceCar;
        if ((kind !== "original" && kind !== "measured") || typeof car.animate !== "function") continue;
        const lane = car.dataset.raceLane;
        if (lane !== "a" && lane !== "b" && lane !== "c") continue;
        const bar = lane ? targets.find((target) => target.hasAttribute("data-race-bar") && target.dataset.raceLane === lane) : undefined;
        const glow = lane ? targets.find((target) => target.dataset.raceFinish === lane) : undefined;
        const value = lane ? targets.find((target) => target.dataset.raceValue === lane) : undefined;
        const marks = lane ? targets.find((target) => target.dataset.raceMarks === lane) : undefined;
        const winner = lane ? targets.find((target) => target.dataset.raceWinner === lane) : undefined;

        // Resolve inherited variables/cqw through layout, not WAAPI's keyframe parser.
        const probe = document.createElement("span");
        probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;left:var(--end)";
        car.appendChild(probe);
        let finish: number;
        let offscreen: number;
        let finishLine: number;
        try {
          finish = Number.parseFloat(getComputedStyle(probe).left);
          probe.style.left = "calc(100cqw - var(--start) + 40px)";
          offscreen = Number.parseFloat(getComputedStyle(probe).left);
          probe.style.left = "var(--finish)";
          finishLine = Number.parseFloat(getComputedStyle(probe).left);
        } finally {
          probe.remove();
        }
        if (!Number.isFinite(finish) || !Number.isFinite(offscreen) || finish <= 0 || offscreen <= finish) continue;
        const carWidth = car.getBoundingClientRect().width;
        const entrance = -carWidth - 24;
        const finishDistance = finish;

        const carStyle = getComputedStyle(car);
        const milestones = dynamics.lanes[lane];
        const points = loadingTimeline(milestones);
        // An unfinished lane keeps rolling decoratively through the loading stage. This is
        // deliberately not a measured download percentage and never invents an LCP/finish.
        const last = points[points.length - 1];
        if (milestones.lcpMs === null && last.t < dynamics.capMs && last.progress < .8) {
          points.push({ t: dynamics.capMs, progress: .8, stage: last.stage });
        }
        const crossingTime = milestones.lcpMs == null ? Infinity : milestones.lcpMs / 1000;
        const velocity = terminalSpeed(points) * 1000 * finishDistance;
        const exitTime = velocity > 0 ? crossingTime + (offscreen - finishDistance) / velocity : Infinity;
        // Car and bar share the stage curve, including the unfinished lane's decorative roll.
        // Only a genuinely observed LCP triggers the finish and constant-speed exit.
        const distanceAt = (time: number) => Math.min(offscreen, time > crossingTime
          ? finishDistance + velocity * (time - crossingTime)
          : finishDistance * positionAt(points, time * 1000));
        const crossing = start + crossingTime / cycle;
        const crosses = crossingTime <= available;
        const measuredTimes = points.map((point) => point.t / 1000).filter((time) => time > 0 && time < available);
        const motionTimes = [...new Set([0, ...measuredTimes, Math.min(available, exitTime), available])].sort((a, b) => a - b);

        const carFrames: Keyframe[] = [
          { offset: 0, transform: `translateX(${entrance}px)`, opacity: 1, easing: "cubic-bezier(.22,1,.36,1)" },
          { offset: staged, transform: "translateX(0px)", opacity: 1, easing: "steps(1, end)" },
          ...motionTimes.map((time) => ({ offset: start + time / cycle, transform: `translateX(${distanceAt(time)}px)`, easing: "linear" })),
        ];
        apply(car, carFrames);

        // Equal-width stage bars, not a seconds axis or a claim about download percentage.
        const barFrames: Keyframe[] = [
          { offset: 0, transform: "scaleX(0)", easing: "steps(1, end)" },
          ...[0, ...measuredTimes, available].map((time) => ({
            offset: start + time / cycle, transform: `scaleX(${positionAt(points, time * 1000)})`,
          })),
        ];
        apply(bar, barFrames);

        if (marks) {
          const markLeft = Number.parseFloat(getComputedStyle(marks).left);
          const carLeft = Number.parseFloat(carStyle.left);
          const rearFraction = lane === "a" ? 0.18 : lane === "b" ? 0.2 : 0.14;
          const rearStart = carLeft + carWidth * rearFraction;
          const startLine = finishLine - finishDistance;
          const laneEnd = marks.parentElement?.clientWidth ?? finishLine;
          if ([markLeft, rearStart, finishLine, laneEnd].every(Number.isFinite)) {
            // Reach beyond the start line, but never past the finish or the tyre's actual travel.
            const extension = finishDistance * (lane === "a" ? 0.35 : lane === "b" ? 0.65 : 0.45);
            const origin = Math.max(markLeft, rearStart);
            const end = Math.max(origin, Math.min(
              startLine + extension, finishLine, laneEnd,
              rearStart + Math.min(offscreen, distanceAt(available)),
            ));
            const width = Math.max(0, end - markLeft);
            if (!markWidths.has(marks)) markWidths.set(marks, {
              value: marks.style.getPropertyValue("width"), priority: marks.style.getPropertyPriority("width"),
            });
            // Width changes only on geometry updates. Clip-path reveals the unscaled texture.
            const fixedWidth = `${width}px`;
            if (marks.style.width !== fixedWidth) marks.style.width = fixedWidth;
            const leftInset = origin - markLeft;
            const clipAt = (time: number) => {
              const exposed = Math.max(leftInset, Math.min(width, rearStart + distanceAt(time) - markLeft));
              return `inset(0 ${Math.max(0, width - exposed)}px 0 ${leftInset}px)`;
            };
            const timeAt = (distance: number) => {
              if (distance <= 0) return 0;
              for (let i = 1; i < motionTimes.length; i++) {
                const from = motionTimes[i - 1], to = motionTimes[i];
                const d0 = distanceAt(from), d1 = distanceAt(to);
                if (d1 >= distance && d1 > d0) return from + (to - from) * (distance - d0) / (d1 - d0);
              }
              return available;
            };
            const drawStart = timeAt(origin - rearStart);
            const drawEnd = timeAt(end - rearStart);
            const markFrames = new Map<number, Keyframe>();
            const addMarkFrame = (offset: number, frame: Keyframe) => {
              offset = Math.min(1, Math.max(0, offset));
              markFrames.set(offset, { ...markFrames.get(offset), ...frame, offset });
            };
            addMarkFrame(0, { clipPath: clipAt(0), opacity: 0.8, transform: "none" });
            addMarkFrame(start, { clipPath: clipAt(0) });
            for (const time of [drawStart, ...motionTimes, drawEnd]) {
              addMarkFrame(start + time / cycle, { clipPath: clipAt(time) });
            }
            addMarkFrame(0.94, { opacity: 0.8 });
            addMarkFrame(1, { clipPath: clipAt(drawEnd), opacity: 0, transform: "none" });
            apply(marks, [...markFrames.values()].sort((a, b) => Number(a.offset) - Number(b.offset)));
          }
        }

        if (!crosses) {
          const hidden: Keyframe[] = [{ offset: 0, opacity: 0 }, { offset: 1, opacity: 0 }];
          apply(glow, hidden);
          apply(value, hidden);
          apply(winner, hidden);
          continue;
        }
        apply(glow, uniqueOffsets([
          { offset: 0, opacity: 0 },
          { offset: crossing, opacity: 0 },
          { offset: Math.min(1, crossing + 0.08 / cycle), opacity: 0.65 },
          { offset: Math.min(1, crossing + 0.28 / cycle), opacity: 0.65 },
          { offset: Math.min(1, crossing + 0.65 / cycle), opacity: 0 },
          { offset: 1, opacity: 0 },
        ]));
        apply(value, uniqueOffsets([
          { offset: 0, opacity: 0 },
          { offset: crossing, opacity: 0 },
          { offset: Math.min(1, crossing + 0.02), opacity: 1 },
          { offset: 1, opacity: 1 },
        ]));
        apply(winner, uniqueOffsets([
          { offset: 0, opacity: 0, transform: "translate(-50%, -50%) scale(.7)" },
          { offset: Math.min(1, crossing + 0.65 / cycle), opacity: 0, transform: "translate(-50%, -50%) scale(.7)", easing: "cubic-bezier(.22,1,.36,1)" },
          { offset: Math.min(1, crossing + 0.95 / cycle), opacity: 1, transform: "translate(-50%, -50%) scale(1.04)", easing: "ease-out" },
          { offset: Math.min(1, crossing + 1.15 / cycle), opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
          { offset: Math.min(1, crossing + 4.6 / cycle), opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
          { offset: Math.min(1, crossing + 5 / cycle), opacity: 0, transform: "translate(-50%, -50%) scale(1)" },
          { offset: 1, opacity: 0, transform: "translate(-50%, -50%) scale(1)" },
        ]));
      }
      syncReadouts();
    };

    update();
    // Recreated animations must stay paused offscreen even when PauseOffscreen holds old objects.
    const visibilityObserver = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      if (!entry || entry.isIntersecting === visible) return;
      visible = entry.isIntersecting;
      for (const animation of animations.values()) {
        if (!visible) animation.pause();
        else if (!root.hasAttribute("data-race-paused")) animation.play();
      }
      syncReadouts();
    }, { rootMargin: "40px 0px" });
    visibilityObserver?.observe(root);
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    resizeObserver?.observe(root);
    for (const target of targets) {
      // Mark widths are outputs of this calculation; observing them would feed our writes back in.
      if (!target.hasAttribute("data-race-marks")) resizeObserver?.observe(target);
      if (target.parentElement) resizeObserver?.observe(target.parentElement);
    }
    window.addEventListener("resize", update);
    reducedMotion.addEventListener("change", update);
    document.addEventListener("visibilitychange", syncReadouts);
    return () => {
      visibilityObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", update);
      reducedMotion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", syncReadouts);
      cancelAnimationFrame(readoutFrame);
      for (const [node, text] of staticReadouts) node.textContent = text;
      cancel();
    };
  }, [dynamics]);

  return <span ref={ref} hidden />;
}
