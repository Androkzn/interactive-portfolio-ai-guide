// Saved races. The race Worker stores every finished race between the project's own builds in KV
// and serves it back as the same newline-delimited log the recordings use, so a saved report opens
// with the full race view: final screens, scorecard, rounds, waterfall. Races saved before the
// three-lane race have two lanes (the original and a Next.js build); they open the same way.
// The lab page never lists earlier races; a report opens only from its own link.

import type { RaceLogLine, RacePageId, RaceProfile } from "@/packages/contracts/src/site-race";
import { isOwnLane } from "./lanes";
import { lanesOf, type RaceState } from "./use-race";

export const SITE_RACE_API = process.env.NEXT_PUBLIC_SITE_RACE_API ?? "https://site-race-api.a-tekhtelev.workers.dev";
export const REPORT_ID = /^[0-9a-z]{9}-[0-9a-f]{8}$/;

export function parseRaceLog(text: string): RaceLogLine[] {
  return text.split("\n").filter(Boolean).map((line) => JSON.parse(line) as RaceLogLine);
}

export async function fetchReportLog(id: string, signal?: AbortSignal): Promise<RaceLogLine[]> {
  if (!REPORT_ID.test(id)) throw new Error("bad report id");
  const res = await fetch(`${SITE_RACE_API}/reports/${id}`, { signal });
  if (!res.ok) throw new Error(`report ${res.status}`);
  return parseRaceLog(await res.text());
}

/** What the race setup row selects: one page, one device. Every race between the builds runs all three. */
export type RaceSetup = { page: RacePageId; profile: RaceProfile };
export const setupKey = (setup: RaceSetup) => `${setup.page}|${setup.profile}`;

/** The setup a race between the project's builds belongs to (two lanes or three); null for a challenger race. */
export function setupOf(state: Pick<RaceState, "page" | "profile" | "lanes">): RaceSetup | null {
  if (!state.page) return null;
  const lanes = lanesOf(state);
  if (!lanes.every((id) => state.lanes[id].info) || !lanes.every((id) => isOwnLane(state.lanes[id].info))) return null;
  return { page: state.page, profile: state.profile };
}

/** A link to the race page with this report open. */
export function reportLink(id: string, href: string): string {
  const url = new URL(href);
  url.searchParams.set("report", id);
  url.hash = "race";
  return url.toString();
}
