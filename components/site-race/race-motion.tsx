"use client";

import { useLayoutEffect, useRef } from "react";

export function RaceMotion() {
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
    const accelerationEasing = "cubic-bezier(.333333,0,.666667,.333333)";
    const animations = new Map<HTMLElement, Animation>();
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
        return;
      }

      for (const car of cars) {
        const kind = car.dataset.raceCar;
        if ((kind !== "original" && kind !== "measured") || typeof car.animate !== "function") continue;
        const lane = car.dataset.raceLane;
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
        const lcpMs = Number.parseFloat(carStyle.getPropertyValue("--lcp-ms"));
        // The original is censored: 10s is only a pacing bound, never a claimed finish time.
        const crossingTime = kind === "original" ? 10
          : Number.isFinite(lcpMs) && lcpMs > 0 ? lcpMs / 1000 : 10;
        const accelerationTime = Math.min(0.15, crossingTime * 0.25);
        const velocity = finishDistance / (crossingTime - 0.5 * accelerationTime);
        const accelerationDistance = 0.5 * velocity * accelerationTime;
        const accelerationEnd = start + accelerationTime / cycle;
        const exitTime = crossingTime + (offscreen - finishDistance) / velocity;
        const distanceAt = (time: number) => time <= accelerationTime
          ? 0.5 * velocity / accelerationTime * time * time
          : velocity * (time - 0.5 * accelerationTime);
        const crossing = start + crossingTime / cycle;
        const crosses = kind === "measured" && crossingTime <= available;

        // Accelerate only from rest. There is no transform keyframe or speed change at the line.
        const carFrames: Keyframe[] = [
          { offset: 0, transform: `translateX(${entrance}px)`, opacity: 1, easing: "cubic-bezier(.22,1,.36,1)" },
          { offset: staged, transform: "translateX(0px)", opacity: 1, easing: "steps(1, end)" },
          { offset: start, transform: "translateX(0px)", easing: accelerationEasing },
          { offset: accelerationEnd, transform: `translateX(${accelerationDistance}px)` },
        ];
        if (kind === "original") {
          // Continue driving below the bound; fade only in the last 300ms, without slowing down.
          carFrames.push(
            { offset: 0.97, opacity: 1 },
            { offset: 1, transform: `translateX(${distanceAt(available)}px)`, opacity: 0 },
          );
        } else {
          const endTime = Math.min(available, exitTime);
          const end = Math.min(1, start + endTime / cycle);
          const transform = `translateX(${Math.min(offscreen, distanceAt(endTime))}px)`;
          const opacity = exitTime <= available ? 0 : 1;
          carFrames.push({ offset: end, transform, opacity });
          if (end < 1) carFrames.push({ offset: 1, transform, opacity });
        }
        apply(car, carFrames);

        // The bar's fixed width remains real LCP; its reveal is exactly car distance / finish.
        const barFrames: Keyframe[] = [
          { offset: 0, transform: "scaleX(0)" },
          { offset: start, transform: "scaleX(0)", easing: accelerationEasing },
          { offset: accelerationEnd, transform: `scaleX(${accelerationDistance / finishDistance})` },
        ];
        if (crosses) {
          barFrames.push({ offset: Math.min(1, crossing), transform: "scaleX(1)" });
          if (crossing < 1) barFrames.push({ offset: 1, transform: "scaleX(1)" });
        } else {
          barFrames.push({ offset: 1, transform: `scaleX(${Math.min(1, distanceAt(available) / finishDistance)})` });
        }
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
            const timeAt = (distance: number) => distance <= accelerationDistance
              ? Math.sqrt(2 * Math.max(0, distance) * accelerationTime / velocity)
              : 0.5 * accelerationTime + distance / velocity;
            const drawStart = Math.min(available, timeAt(origin - rearStart));
            const drawEnd = Math.min(available, timeAt(end - rearStart));
            const markFrames = new Map<number, Keyframe>();
            const addMarkFrame = (offset: number, frame: Keyframe) => {
              offset = Math.min(1, Math.max(0, offset));
              markFrames.set(offset, { ...markFrames.get(offset), ...frame, offset });
            };
            addMarkFrame(0, { clipPath: clipAt(0), opacity: 0.8, transform: "none" });
            addMarkFrame(start, { clipPath: clipAt(0) });
            // A cropped acceleration interval is still quadratic, including a delayed tyre contact.
            const acceleratedEnd = Math.min(accelerationTime, drawEnd);
            const sum = drawStart + acceleratedEnd;
            const easing = drawStart < acceleratedEnd
              ? `cubic-bezier(.333333,${2 * drawStart / (3 * sum)},.666667,${(3 * drawStart + acceleratedEnd) / (3 * sum)})`
              : "linear";
            addMarkFrame(start + drawStart / cycle, { clipPath: clipAt(drawStart), easing });
            if (drawStart < accelerationTime && drawEnd > accelerationTime) {
              addMarkFrame(accelerationEnd, { clipPath: clipAt(accelerationTime) });
            }
            addMarkFrame(start + drawEnd / cycle, { clipPath: clipAt(drawEnd) });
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
    return () => {
      visibilityObserver?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener("resize", update);
      reducedMotion.removeEventListener("change", update);
      cancel();
    };
  }, []);

  return <span ref={ref} hidden />;
}
