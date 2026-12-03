/** Absolute milliseconds from navigation start; null means unobserved, never the time cap. */
export type LoadingMilestones = {
  ttfbMs: number | null;
  imageRequestedMs: number | null;
  imageLoadedMs: number | null;
  lcpMs: number | null;
  /** Kept as provenance; FCP is not a positional anchor. */
  fcpMs?: number | null;
};

export type LoadingPoint = {
  t: number;
  /** Schematic stage position, not a download or visual-completeness percentage. */
  progress: number;
  stage: "start" | "response" | "image-request" | "image-loaded" | "visible";
};

export type LoadingDynamics = {
  schema: 1;
  measuredOn: string;
  page: "model";
  profile: "mobile";
  races: number;
  measure: string;
  capMs: number;
  lanes: Record<"a" | "b" | "c", LoadingMilestones>;
  sources?: string[];
};

const anchors = [
  ["ttfbMs", 0.1, "response"],
  ["imageRequestedMs", 0.25, "image-request"],
  ["imageLoadedMs", 0.85, "image-loaded"],
  ["lcpMs", 1, "visible"],
] as const;

/**
 * Keep the measured clock and skip unknown anchors. Invalid order is rejected rather than
 * repaired by moving an event. Coincident events retain the furthest stage (including at t=0).
 * Only an observed LCP can produce a finish; no endpoint is invented for a censored load.
 */
export function loadingTimeline(m: LoadingMilestones): LoadingPoint[] {
  const points: LoadingPoint[] = [{ t: 0, progress: 0, stage: "start" }];
  for (const [key, progress, stage] of anchors) {
    const t = m[key];
    if (t === null) continue;
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0) {
      throw new RangeError(`${key} must be a finite, non-negative timestamp or null`);
    }
    const previous = points[points.length - 1];
    if (t < previous.t) throw new RangeError(`${key} precedes ${previous.stage}`);
    const point: LoadingPoint = { t, progress, stage };
    if (t === previous.t) points[points.length - 1] = point;
    else points.push(point);
  }
  return points;
}

/** Linear interpolation of a loadingTimeline; holds its last observed position indefinitely. */
export function positionAt(points: LoadingPoint[], tMs: number): number {
  if (!points.length || Number.isNaN(tMs) || tMs < points[0].t) return 0;
  for (let i = 1; i < points.length; i += 1) {
    const next = points[i];
    if (tMs < next.t) {
      const previous = points[i - 1];
      return previous.progress + (next.progress - previous.progress)
        * (tMs - previous.t) / (next.t - previous.t);
    }
  }
  return points[points.length - 1].progress;
}

/**
 * Last positive finite slope, in track fractions/ms. Use only for decorative exit after an
 * observed finish; it must not extrapolate the measured curve or finish a censored lane.
 */
export function terminalSpeed(points: LoadingPoint[]): number {
  for (let i = points.length - 1; i > 0; i -= 1) {
    const duration = points[i].t - points[i - 1].t;
    const slope = (points[i].progress - points[i - 1].progress) / duration;
    if (duration > 0 && Number.isFinite(slope) && slope > 0) return slope;
  }
  return 0;
}
