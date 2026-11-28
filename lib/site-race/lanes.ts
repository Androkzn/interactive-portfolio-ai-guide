// Who raced in a lane: one of the three frozen builds (RACE_PRESETS), or a visitor's site. A race
// names its lanes by preset since the three-lane race; older saved races and recordings name them
// only by URL, often on hosts the race no longer loads, so every host a build was ever raced from
// is listed here and those reports keep their labels.

import { LANE_PRESETS, OWN_HOST_PATTERN, RACE_PRESETS, SEAT_LANE } from "../../packages/contracts/src/site-race";
import type { LaneId, RaceLaneInfo, RacePresetId, RaceSeat } from "../../packages/contracts/src/site-race";

/** The story role a lane plays: the colour, the label and which matchups it is in follow from it. */
export type LaneKind = "original" | "optimized" | "next" | "visitor";

export const KIND_OF_PRESET: Record<RacePresetId, Exclude<LaneKind, "visitor">> = { astro: "original", "astro-optimized": "optimized", next: "next" };

/**
 * Hosts each build was served from, now and in races saved before the three-lane race. The
 * snapshot hosts come from RACE_PRESETS; the rest are past hosts (pastDemoUrls of the retired
 * optimization journey): the original Astro site's Pages project and its "demo" branch alias, and
 * the Next.js Pages project (production alias, demo alias, every immutable <hash>. deployment of
 * the old step-by-step journey) and its edge Worker. Those Next.js builds were earlier steps of the
 * rebuild, so they are labelled Next.js; the original's Pages host served the never-tuned site in
 * every race that loaded it.
 */
const PAST_HOSTS: Record<RacePresetId, { hosts: string[]; suffix?: string }> = {
  astro: { hosts: ["hrconcretepumps.pages.dev", "demo.hrconcretepumps.pages.dev"] },
  "astro-optimized": { hosts: [] },
  next: { hosts: ["hr-concrete-pumps-next.pages.dev", "demo.hr-concrete-pumps-next.pages.dev", "hr-concrete-pumps-next-edge.a-tekhtelev.workers.dev"], suffix: ".hr-concrete-pumps-next.pages.dev" },
};

const hostOf = (url: string) => { try { return new URL(url).host; } catch { return null; } };

/** The build a URL belongs to, by host (current snapshot or a past host); null for anyone else's site. */
export function buildForUrl(url: string | null | undefined): RacePresetId | null {
  const host = url ? hostOf(url) : null;
  if (!host) return null;
  for (const id of Object.keys(RACE_PRESETS) as RacePresetId[]) {
    const past = PAST_HOSTS[id];
    if (hostOf(RACE_PRESETS[id].url) === host || past.hosts.includes(host) || (past.suffix && host.endsWith(past.suffix))) return id;
  }
  return null;
}

/** The build a lane raced: its preset, else its URL's host. */
export const buildOfLane = (info: RaceLaneInfo | null | undefined): RacePresetId | null => (info ? info.preset ?? buildForUrl(info.url) : null);

/** One of this project's builds (not a visitor's site). Older logs do not say, so the host decides. */
export function isOwnLane(info: RaceLaneInfo | null | undefined): boolean {
  if (!info) return true;
  if (info.own !== undefined) return info.own;
  const host = hostOf(info.url);
  return info.preset !== null || buildForUrl(info.url) !== null || (!!host && OWN_HOST_PATTERN.test(host));
}

export type LaneIdentity = { kind: LaneKind; role: string; label: string; stack?: string };

/**
 * Who a lane is: from what it raced (so recordings label themselves), or, before a race, from the
 * preset the lane loads by default. An own host no build claims keeps its lane's default role.
 */
export function identityOf(info: RaceLaneInfo | null | undefined, id: LaneId): LaneIdentity {
  if (info && !isOwnLane(info)) return { kind: "visitor", role: "Your site", label: info.label || "Your site", stack: "Visitor's site · as served today" };
  const build = buildOfLane(info) ?? LANE_PRESETS[id];
  const preset = RACE_PRESETS[build];
  return { kind: KIND_OF_PRESET[build], role: preset.role, label: preset.label, stack: preset.stack };
}

/** The seat a lane's kind takes in the story: Next.js and a visitor's site both race as the challenger. */
export const SEAT_OF_KIND: Record<LaneKind, RaceSeat> = { original: "original", optimized: "optimized", next: "challenger", visitor: "challenger" };

/**
 * Which lane sits in which seat. Each seat goes to the lane whose build plays it; a seat no lane
 * claims, or claimed twice, falls back to its default lane, so a race always has a full seating.
 */
export function seatingOf(lanes: { id: LaneId; info: RaceLaneInfo | null }[]): Record<RaceSeat, LaneId> {
  const seats = { ...SEAT_LANE };
  for (const seat of Object.keys(seats) as RaceSeat[]) {
    const claimed = lanes.filter(({ id, info }) => SEAT_OF_KIND[identityOf(info, id).kind] === seat);
    if (claimed.length === 1) seats[seat] = claimed[0].id;
  }
  // A fallback must not seat one lane twice: then the default seating is the honest answer.
  return new Set(Object.values(seats)).size === 3 ? seats : { ...SEAT_LANE };
}
