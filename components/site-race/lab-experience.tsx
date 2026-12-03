"use client";

import { useState } from "react";
import type { RacePageId, RaceProfile } from "@/packages/contracts/src/site-race";
import { RaceCoachMark } from "./race-coach-mark";
import { SiteRace } from "./site-race";

/** The live race keeps its page and device selection as readers move through the case study. */
export function LabExperience() {
  const [page, setPage] = useState<RacePageId>("home");
  const [profile, setProfile] = useState<RaceProfile>("mobile");

  return (
    <>
      <SiteRace page={page} profile={profile} onPage={setPage} onProfile={setProfile} />
      <RaceCoachMark />
    </>
  );
}
