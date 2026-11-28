"use client";

import { useState } from "react";
import type { RacePageId, RaceProfile } from "@/packages/contracts/src/site-race";
import { RaceCoachMark } from "./race-coach-mark";
import { RaceResults } from "./results";
import { SiteRace } from "./site-race";

/**
 * The measured results and the live race share one selection — page and device. Every race runs
 * all three builds at once, so there is nothing else to pick. The home page is the default.
 */
export function LabExperience() {
  const [page, setPage] = useState<RacePageId>("home");
  const [profile, setProfile] = useState<RaceProfile>("mobile");

  return (
    <>
      <RaceResults />
      <RaceCoachMark />
      <SiteRace page={page} profile={profile} onPage={setPage} onProfile={setProfile} />
    </>
  );
}
