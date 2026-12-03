"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Check, Crown, Flag, Gauge, Monitor, Pause, Play, Smartphone, Swords, Timer, X } from "lucide-react";
import { trackPortfolioEvent } from "@/lib/portfolio-analytics";
import type { LaneId, MarkName, RaceCaps, RaceLink, RacePageId, RaceProfile } from "@/packages/contracts/src/site-race";
import { CHALLENGER_LANE, LANE_PRESETS, RACE_PAGES, RACE_PRESETS } from "@/packages/contracts/src/site-race";
import { frameAt, idleRace, lanesOf, pendingLanes, resultOf, useRace, verdictFinal, type LaneState, type RaceRequest, type RaceState } from "@/lib/site-race/use-race";
import { REPORT_ID, setupKey, setupOf, SITE_RACE_API } from "@/lib/site-race/reports";
import { formatValue, kb, ms, weightCensored, type Round, type Side, type Verdict } from "@/lib/site-race/scoring";
import { laneOf, leaderOf, type Duel, type RaceResult } from "@/lib/site-race/standings";
import { RaceScorecard, UnderTheHood, useVisualProgress } from "./race-insights";
import { capSeconds, FullPageLine, PatienceWhy } from "./patience";
import { finishTime, isCapped, laneClock, laneIdentity, stoppedLoading, toneClass, useClock, usePrefersReducedMotion, type LaneIdentity } from "./race-shared";
import { takeChallengeInputCue } from "./challenge-input-cue";
import styles from "./site-race.module.css";

const MARKS: { name: MarkName; label: string }[] = [
  { name: "ttfb", label: "TTFB" },
  { name: "fcp", label: "FCP" },
  { name: "lcp", label: "LCP" },
  // DOMContentLoaded is not shown: async scripts (Next.js) do not delay it while module
  // scripts (Astro) do, so it would compare two different things. The load event does not have that bias.
  { name: "load", label: "Loaded" },
];
const PHASE_LABEL: Record<LaneState["phase"], string> = {
  queued: "On the grid",
  launching: "Starting Chrome on Cloudflare…",
  warming: "Warm-up visit at full speed",
  loading: "Home · loading",
  settling: "Loaded · waiting for 5 s of quiet (TTI)",
  inspecting: "Inspecting HTML, headers and SEO",
  revisiting: "Repeat visit · home again, cache on",
  navigating: "Tapping through the site",
  done: "Done",
  failed: "Did not finish",
};
/** The fine print, with the caps the race shown ran under (the current ones before any race). */
const fairnessNote = (caps: RaceCaps) => `Before the clock starts, every site is visited once at full speed in a discarded session (every page of the visit), so every CDN cache is warmed identically; that load also weighs each first page in full. Each site gets its own Chrome, and the timed loads then start together with a cold browser (no cache, no open connections). The home page is watched until it is fully loaded and has been quiet for 5 s. One still loading at ${capSeconds(caps.firstPageMs)}, a visitor's patience, is stopped there; one that loaded in time may take those 5 s to show it is quiet. Its rounds are scored the moment every home page is done. Then each lane, in the same order: the home page again with the cache on (${capSeconds(caps.repeatMs)} at most), then two taps through the site (${capSeconds(caps.tapMs)} each); their rounds fill in as they finish. Before each step the previous page may finish downloading, so every step measures itself.`;
/**
 * The race's plan as the visitor sees it: one step per stage of the visit. A step is done when
 * every lane has moved past it, so the bar always shows the slowest lane's progress. The first
 * page's scores arrive after the second step; the last step is the visit's rounds coming in.
 * Challenger races (a visitor's site) stop after the first page.
 */
type ProgressStep = { id: string; label: string; phases: LaneState["phase"][]; doing: string };
const PROGRESS_STEPS: ProgressStep[] = [
  { id: "start", label: "Start & warm-up", phases: ["queued", "launching", "warming"], doing: "Starting the browsers" },
  { id: "home", label: "Home page, cold", phases: ["loading", "settling", "inspecting"], doing: "Timing the first visit: no cache, no open connections" },
  { id: "repeat", label: "Return visit", phases: ["revisiting"], doing: "Return visit: the same page again, cache on" },
  { id: "taps", label: "Taps through the site", phases: ["navigating"], doing: "Tapping through the site: the catalogue, then a model page" },
  { id: "score", label: "Final score", phases: ["done", "failed"], doing: "Scoring the visit" },
];
/** Index of the step a lane is on. */
const stepOf = (lane: LaneState, steps: ProgressStep[]) => Math.max(0, steps.findIndex((step) => step.phases.includes(lane.phase)));

/**
 * Where a lane is before its clock starts: its Chrome starting, its warm-up visit (a race from before
 * the Worker said so shows Chrome starting until the warm-up is over), or ready and waiting for the
 * others. Null once it races.
 */
type Prep = "chrome" | "warming" | "ready";
function prepOf(lane: LaneState): Prep | null {
  if (lane.phase === "queued") return "chrome";
  if (lane.phase === "launching" || lane.phase === "warming") return lane.warmedUp ? "ready" : lane.phase === "warming" ? "warming" : "chrome";
  return null;
}
const PREP_STEPS: { id: Prep; label: string }[] = [
  { id: "chrome", label: "Start Chrome" },
  { id: "warming", label: "Warm-up visit" },
  { id: "ready", label: "Ready to race" },
];
const COUNT_WORD = ["no", "one", "two", "three"];
/**
 * What the start step is doing right now: one line, with the lanes that are ready. Every lane's Chrome
 * starts at once, so "starting" holds until the first lane moves on; a race that does not report the
 * warm-up (older streams, the recordings) then counts its lanes as they get ready.
 */
function prepLine(preps: (Prep | null)[]): string {
  const ready = preps.filter((prep) => prep === "ready").length;
  const n = preps.length;
  if (preps.every((prep) => prep === "chrome")) return `Starting ${COUNT_WORD[n] ?? n} Chromes on Cloudflare`;
  if (ready < n) return `Warm-up visits at full speed · ${ready} of ${n} ready`;
  return `All ${COUNT_WORD[n] ?? n} ready · the timed loads start together`;
}
/** `revealed` when the whole scoreboard shows at once (a reopened race, reduced motion). */
const REVEAL_ALL = Number.POSITIVE_INFINITY;
const clockText = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;
/** Pages with a recorded race to fall back on when the live browsers are unavailable. */
const RECORDED_PAGES: RacePageId[] = ["model", "home"];
const recordingFor = (page: RacePageId, profile: RaceProfile) => `/lab/site-race/recorded-${profile}-${RECORDED_PAGES.includes(page) ? page : "model"}.ndjson`;
const when = (iso: string) => new Date(iso).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
/** Once the arena moves on from a race opened by link, a reload should not bring that race back. */
function dropReportParam() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has("report")) return;
  url.searchParams.delete("report");
  window.history.replaceState(null, "", url);
}

export type SiteRaceProps = {
  page: RacePageId;
  profile: RaceProfile;
  onPage: (page: RacePageId) => void;
  onProfile: (profile: RaceProfile) => void;
};

type RaceMode = "controlled" | "external";
type RaceAnalyticsResult = "finished" | "failed" | "stopped";
type RaceAttempt = {
  mode: RaceMode;
  page: RacePageId;
  profile: RaceProfile;
  source: "live" | "replay";
  startedAt: number;
  result: RaceAnalyticsResult | null;
};

function recordRaceResult(attempt: RaceAttempt | null, result: RaceAnalyticsResult) {
  if (!attempt || attempt.result) return;
  attempt.result = result;
  trackPortfolioEvent("race_result", {
    race_mode: attempt.mode,
    race_page: attempt.page,
    race_profile: attempt.profile,
    race_source: attempt.source,
    result,
    duration_ms: Math.round(performance.now() - attempt.startedAt),
  });
}

/** What a race between the builds loads: every seat's preset, by name (the Worker resolves it). */
const DEFAULT_LANES = { a: LANE_PRESETS.a, b: LANE_PRESETS.b, c: LANE_PRESETS.c };
/** Short names for the head-to-heads (placeholders until the page's copy names them). */
const MATCHUP_TEXT: Record<Duel["id"], { kicker: string; title: string }> = {
  challenge: { kicker: "Live B vs C", title: "Challenger vs optimized Astro" },
  caseStudy: { kicker: "The case study", title: "Astro, original → optimized" },
  pair: { kicker: "Head to head", title: "This race" },
  outer: { kicker: "For reference", title: "Original vs challenger" },
};

/** Visitor races replace the original baseline with the optimized Next.js build. */
function matchupKicker(duel: Duel, identity: (id: LaneId) => LaneIdentity): string {
  const kinds = [identity(duel.left).kind, identity(duel.right).kind];
  if (kinds.includes("visitor")) return "Your comparison";
  if (kinds.includes("next") && kinds.includes("optimized")) return "Optimized builds";
  return MATCHUP_TEXT[duel.id].kicker;
}

type ChallengeCheck = { input: string } & (
  | { status: "ready"; url: string }
  | { status: "invalid" | "unavailable"; message: string }
);

export function SiteRace({ page, profile, onPage, onProfile }: SiteRaceProps) {
  const { state, runLive, runReplay, openReport, show, stop } = useRace();
  const reduced = usePrefersReducedMotion();
  const [challenge, setChallenge] = useState("");
  const [challengeCheck, setChallengeCheck] = useState<ChallengeCheck | null>(null);
  const [challengeCheckAttempt, setChallengeCheckAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const challengeInputRef = useRef<HTMLInputElement>(null);
  const challengeCueRequested = useRef(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const focusRaceOnStart = useRef(false);
  const stateRef = useRef(state);
  const raceAttempt = useRef<RaceAttempt | null>(null);
  /** The scoreboard reveals round by round only for a race that is being watched as it happens. */
  const animateReveal = useRef(false);
  /** A race the visitor started offers its scoreboard with a floating pill (never scrolls by itself). */
  const [offerScores, setOfferScores] = useState(false);
  const [boardSeen, setBoardSeen] = useState(false);
  /** Which head-to-head the rounds show: the challenge first, the story's open question. */
  const [matchup, setMatchup] = useState<Duel["id"]>("challenge");

  const racing = state.status === "connecting" || state.status === "racing";
  const challengeInput = challenge.trim();
  const currentChallengeCheck = challengeCheck?.input === challengeInput ? challengeCheck : null;
  const readyChallenge = currentChallengeCheck?.status === "ready" ? currentChallengeCheck.url : null;
  const challengeFeedback = !challengeInput ? ""
    : !currentChallengeCheck ? "Checking the website…"
    : currentChallengeCheck.status === "ready" ? "Ready to compare."
    : currentChallengeCheck.message;
  const now = useClock(racing || replaying);
  const pending = pendingLanes(state);
  const final = verdictFinal(state);
  // The results open together, once the whole visit is scored (or the race was stopped): a scoreboard
  // with rounds still to come read as broken while the lanes were still racing.
  const resultsOpen = state.status === "finished" || state.status === "failed" || final;
  const lanes = lanesOf(state);
  const visitorRace = lanes.some((id) => state.lanes[id].info?.own === false);
  const result: RaceResult | null = useMemo(
    () => resultOf(state),
    // resultOf reads only the lanes (their metrics and what they raced) and which are still on their visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.lanes, pending.a, pending.b, pending.c],
  );
  const duel = result ? result.duels.find((item) => item.id === matchup) ?? result.duels[0] : null;
  const verdict: Verdict | null = duel?.verdict ?? null;
  const firstRounds = verdict?.rounds.filter((round) => round.part === "first-page").length ?? 0;
  const firstRoundsRef = useRef(firstRounds);
  firstRoundsRef.current = firstRounds;
  // The lane that glows: alone in first place across every head-to-head of the race.
  const winnerLane = leaderOf(result);
  const identity = (id: LaneId): LaneIdentity => {
    const who = laneIdentity(state.lanes[id], id);
    return visitorRace && who.kind === "next"
      ? { ...who, role: "Optimized", label: "Next.js optimized", stack: "Next.js 16 · optimized build" }
      : who;
  };
  /** "Next.js 4–2" for a decided head-to-head, "a draw" otherwise. */
  const duelLine = (d: Duel) => {
    const v = d.verdict;
    if (v.winner === "tie") return `a draw (${v.roundsWon.a}–${v.roundsWon.b})`;
    const w = v.winner, l: Side = w === "a" ? "b" : "a";
    return `${identity(laneOf(d, w)).label} ${v.roundsWon[w]}–${v.roundsWon[l]}`;
  };
  // One line under the progress: who is through and who we are still waiting for, then the winner.
  const raceStatus = (() => {
    if (state.source === "report" && state.recordedAt) return `Saved race from ${when(state.recordedAt)}`;
    if (state.source === "replay" && state.recordedAt) return `Recorded race from ${when(state.recordedAt)}`;
    if (state.status === "finished" && result) {
      if (result.duels.length === 1) return `Race complete · ${duelLine(result.duels[0]).replace(/^a draw/, "A draw")}`;
      return `Race complete · ${result.duels.map((d) => `${matchupKicker(d, identity)}: ${duelLine(d)}`).join(" · ")}`;
    }
    if (racing) {
      const done = lanes.filter((id) => state.lanes[id].complete);
      const waiting = lanes.filter((id) => !state.lanes[id].complete);
      if (done.length === lanes.length) return "All finished · scoring…";
      if (done.length > 0) return `${done.map((id) => identity(id).label).join(" and ")} finished · waiting for ${waiting.map((id) => identity(id).label).join(" and ")}…`;
    }
    return null;
  })();
  // How loud the line is: the finish moments are the news of the race, the rest is fine print.
  const statusKind = notice || state.status === "failed" ? "note"
    : state.status === "finished" && verdict && state.source === "live" ? "complete"
    : racing && lanes.some((id) => state.lanes[id].complete) ? "waiting"
    : "note";
  const progress = useVisualProgress(state);

  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    if (!challengeInput) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ url: challengeInput });
    const unavailable = "The website check is unavailable right now. Try again.";
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${SITE_RACE_API}/validate?${query}`, { signal: controller.signal, cache: "no-store" });
        const result = await response.json() as { ok?: boolean; url?: string; message?: string } | null;
        if (controller.signal.aborted) return;

        if (response.ok && result?.ok === true && typeof result.url === "string" && result.url) {
          setChallengeCheck({ input: challengeInput, status: "ready", url: result.url });
        } else if (result?.ok === false && typeof result.message === "string" && result.message) {
          const status = response.status === 429 || response.status >= 500 ? "unavailable" : "invalid";
          setChallengeCheck({ input: challengeInput, status, message: result.message });
        } else {
          setChallengeCheck({ input: challengeInput, status: "unavailable", message: unavailable });
        }
      } catch {
        if (!controller.signal.aborted) setChallengeCheck({ input: challengeInput, status: "unavailable", message: unavailable });
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [challengeInput, challengeCheckAttempt]);

  useEffect(() => {
    const input = challengeInputRef.current;
    if (!input) return;
    challengeCueRequested.current ||= takeChallengeInputCue();
    if (!challengeCueRequested.current || window.location.hash !== "#challenge-your-website") return;

    let animation: Animation | undefined;
    let observer: IntersectionObserver | undefined;
    const highlight = () => {
      observer?.disconnect();
      challengeCueRequested.current = false;
      const color = getComputedStyle(input).getPropertyValue("--challenger").trim();
      const ring = `0 0 0 3px ${color}`;
      const clear = `0 0 0 0 transparent`;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      animation = input.animate(
        reduceMotion ? [{ boxShadow: ring }, { boxShadow: ring }]
          : [{ boxShadow: clear }, { boxShadow: ring, offset: 0.25 }, { boxShadow: clear }],
        { duration: 1700, easing: "ease-out" },
      );
    };
    const frame = window.requestAnimationFrame(() => {
      // The initial hash targets the form, whose field can sit below the fold on a short screen.
      input.scrollIntoView({ behavior: "instant", block: "center" });
      if (typeof IntersectionObserver === "undefined") {
        highlight();
        return;
      }
      observer = new IntersectionObserver(([entry]) => {
        if (entry.intersectionRatio >= 0.95) highlight();
      }, { threshold: 0.95 });
      observer.observe(input);
    });
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      animation?.cancel();
    };
  }, []);

  useEffect(() => {
    const attempt = raceAttempt.current;
    if (attempt?.source !== state.source) return;
    if (state.status === "finished" || state.status === "failed") recordRaceResult(attempt, state.status);
  }, [state.source, state.status]);

  // The comparison form sits below the arena. Once its run creates the progress UI, place that
  // UI at the top of the viewport so the progress and all three browser emulators are visible.
  useEffect(() => {
    if (!focusRaceOnStart.current || (state.status !== "connecting" && state.status !== "racing")) return;
    focusRaceOnStart.current = false;
    progressRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, [state.status, reduced]);

  // Elapsed time on the progress bar: from the press of the button (Chrome takes a few seconds to start).
  const raceStart = useRef<number | null>(null);
  useEffect(() => {
    if (state.status === "connecting") raceStart.current = performance.now();
  }, [state.status]);

  // Reveal the first page's rounds one at a time the moment both first pages are in; the visit's
  // rounds then join as they finish, without running the reveal again. A reopened race shows it whole.
  useEffect(() => {
    if (!resultsOpen || !verdict) { setRevealed(0); return; }
    if (reduced || !animateReveal.current) { setRevealed(REVEAL_ALL); return; }
    setRevealed(0);
    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      setRevealed(step);
      if (step > firstRoundsRef.current) { clearInterval(timer); animateReveal.current = false; }
    }, 850);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsOpen, reduced]);

  // When the race is over, a centred card announces the winner and offers the results below the
  // lanes (out of sight on most screens). Nothing scrolls by itself; Escape or "Keep watching" closes it.
  useEffect(() => {
    if (!resultsOpen || !offerScores || boardSeen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setBoardSeen(true); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [resultsOpen, offerScores, boardSeen]);
  const showScores = () => {
    // The Scorecard (0–100 rings) heads the results; the rounds follow it.
    (document.getElementById("race-scorecard") ?? document.getElementById("race-scoreboard"))?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    setBoardSeen(true);
  };

  // The track and the photo finish cover the first page. The visit's later steps add frames far past
  // it (the last page settled, ~30 s in), which would squash a 10 s first page into a third of the axis;
  // once a lane's first page is measured, frames after it stop counting toward the scale.
  const maxT = useMemo(() => {
    const ends = lanesOf(state).flatMap((id) => {
      const lane = state.lanes[id];
      const cut = lane.metrics?.observedMs;
      const frames = cut == null ? lane.frames : lane.frames.filter((frame) => frame.t <= cut + 500);
      return [frames.at(-1)?.t ?? 0, cut ?? 0, ...Object.values(lane.marks)];
    });
    return Math.max(4000, ...ends);
  }, [state.lanes]);

  // Photo finish: both filmstrips on one shared clock, played only when asked for —
  // a clock that restarts by itself after the race looks like the race is still on.
  // Long races replay faster: the whole visit, however long it ran, plays back in about 8 s.
  const speed = Math.max(0.6, maxT / 8000);
  const replayStart = useRef(0);
  useEffect(() => {
    if (state.status !== "finished") { setScrub(null); setReplaying(false); }
  }, [state.status]);
  useEffect(() => {
    if (!replaying) return;
    const t = Math.max(0, (now - replayStart.current) * speed);
    if (t >= maxT) {
      trackPortfolioEvent("race_replay", { action: "complete", trigger: "playback" });
      setReplaying(false);
      setScrub(null);
      return;
    }
    setScrub(t);
  }, [now, maxT, replaying, speed]);
  const toggleReplay = () => {
    trackPortfolioEvent("race_replay", { action: replaying ? "pause" : "start", trigger: "user" });
    if (replaying) { setReplaying(false); return; }
    const from = scrub !== null && scrub < maxT - 50 ? scrub : 0;
    replayStart.current = performance.now() - from / speed;
    setScrub(from);
    setReplaying(true);
  };

  // The arena shows only the race for the selected page and device. Changing either clears a
  // finished race back to an empty grid; a running race is never replaced.
  useEffect(() => {
    const current = stateRef.current;
    if (current.status === "idle" || current.status === "connecting" || current.status === "racing") return;
    const shown = setupOf(current);
    if (shown && setupKey(shown) === setupKey({ page, profile })) return;
    setScrub(null);
    setReplaying(false);
    setNotice(null);
    dropReportParam();
    show(idleRace(profile));
  }, [page, profile, show]);

  // Every finished race is saved by the Worker; a ?report=<id> link opens that one race.
  const openSaved = useCallback(async (id: string) => {
    animateReveal.current = false;
    setOfferScores(false);
    const opened = await openReport(id);
    const setup = opened ? setupOf(opened) : null;
    if (!setup) return;
    trackPortfolioEvent("race_replay", { action: "open_report", trigger: "deep_link" });
    onPage(setup.page);
    onProfile(setup.profile);
  }, [openReport, onPage, onProfile]);
  useEffect(() => {
    const id = new URL(window.location.href).searchParams.get("report");
    if (id && REPORT_ID.test(id)) void openSaved(id);
    // Runs once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = async (sites: Omit<RaceRequest, "profile" | "page">, mode: RaceMode) => {
    const attempt: RaceAttempt = { mode, page, profile, source: "live", startedAt: performance.now(), result: null };
    raceAttempt.current = attempt;
    trackPortfolioEvent("race_start", { race_mode: mode, race_page: page, race_profile: profile, race_source: "live" });
    setNotice(null);
    setMatchup("challenge");
    setScrub(null);
    setReplaying(false);
    dropReportParam();
    animateReveal.current = true;
    setOfferScores(true);
    setBoardSeen(false);
    // The first-visit hint about the start button has done its job.
    window.dispatchEvent(new Event("site-race:start"));
    const outcome = await runLive({ ...sites, profile, page });
    if (raceAttempt.current !== attempt || attempt.result === "stopped" || "aborted" in outcome) return;
    if (!outcome.ok) recordRaceResult(attempt, "failed");
    // A race of presets only (no visitor's site) has a recording to fall back on.
    const ours = Object.values(sites).every((site) => !site || site in RACE_PRESETS);
    if (!outcome.ok && (outcome.status === 429 || outcome.status === 0 || outcome.status >= 500) && ours) {
      setNotice(outcome.status === 429
        ? "The live browsers are busy cooling down, so here is a recorded race instead."
        : outcome.status === 503
          ? "Every live browser is in use right now, so here is a recorded race instead."
          : "The live race service is unreachable right now, so here is a recorded race instead.");
      raceAttempt.current = { ...attempt, source: "replay", startedAt: performance.now(), result: null };
      trackPortfolioEvent("race_replay", { action: "recorded_fallback", trigger: "automatic", race_mode: mode, race_page: page, race_profile: profile });
      await runReplay(recordingFor(page, profile));
    }
  };
  const startRace = () => void start(DEFAULT_LANES, "controlled");
  const stopRace = () => {
    recordRaceResult(raceAttempt.current, "stopped");
    stop();
  };
  const selectProfile = (next: RaceProfile) => {
    if (next !== profile) trackPortfolioEvent("race_settings", { action: "select_profile", race_profile: next });
    onProfile(next);
  };
  const selectMatchup = (next: Duel["id"]) => {
    if (next !== matchup) trackPortfolioEvent("race_settings", { action: "select_matchup", matchup: next });
    setMatchup(next);
  };

  // The exploratory round compares both optimized builds with the visitor's site. The controlled
  // original → optimized experiment remains available from the main race above.
  const startChallenge = (event: React.FormEvent) => {
    event.preventDefault();
    if (racing || !readyChallenge) return;
    focusRaceOnStart.current = true;
    void start({ a: LANE_PRESETS.c, b: LANE_PRESETS.b, [CHALLENGER_LANE]: readyChallenge }, "external");
  };

  const tLabel = scrub === null ? null : `${(scrub / 1000).toFixed(2)} s`;
  // Progress: the slowest lane's step; a race between this project's builds has the whole visit.
  const journey = lanes.every((id) => state.lanes[id].info?.own !== false);
  const steps = journey ? PROGRESS_STEPS : PROGRESS_STEPS.filter((step) => step.id !== "repeat" && step.id !== "taps");
  const finished = state.status === "finished";
  const stopped = state.status === "failed";
  const current = finished ? steps.length : Math.min(...lanes.map((id) => stepOf(state.lanes[id], steps)));
  const elapsed = racing && state.source === "live" && raceStart.current !== null ? clockText(Math.max(0, now - raceStart.current)) : null;
  // The line under the steps says what is happening now, in words: before the start, per lane.
  const stepNow = finished || stopped || replaying ? null : steps[Math.min(current, steps.length - 1)];
  const nowText = finished ? (state.source === "live" ? "Race complete" : state.source === "report" ? "Saved race" : "Recorded race")
    : stopped ? "Stopped"
    : replaying ? "Replay"
    : stepNow?.id === "start" ? prepLine(lanes.map((id) => prepOf(state.lanes[id])))
    : stepNow?.doing;

  return (
    <section ref={sectionRef} data-analytics-feature="performance_race" className={styles.race} aria-labelledby="site-race-title" id="race" tabIndex={-1}>
      <div className={styles.head}>
        <p className={styles.kicker}><Gauge size={14} aria-hidden="true" /> Live race · real Chrome on Cloudflare&apos;s edge</p>
        <h2 id="site-race-title" className={styles.title}>
          Race it <span className={styles.toneNext}>yourself.</span>
        </h2>
        <p className={styles.lede}>Run all three builds side by side in cloud Chrome on the same device and connection.</p>
      </div>

      <div className={styles.controls}>
          {racing ? (
            <button type="button" data-analytics-id="race-stop" className={styles.startButton} onClick={stopRace}>Stop race</button>
          ) : (
            <button type="button" data-analytics-id="race-start-controlled" className={styles.startButton} onClick={startRace}>
              <Play size={18} aria-hidden="true" /> {state.status === "idle" ? "Prove it in a live race" : "Race again"}
            </button>
          )}
          {/* The one choice before the start, next to it: switching swaps the devices in the arena at once. */}
          <div className={styles.segmented} role="radiogroup" aria-label="Device to race on">
            <button type="button" data-analytics-id="race-profile-mobile" role="radio" aria-checked={profile === "mobile"} className={profile === "mobile" ? styles.segOn : ""} onClick={() => selectProfile("mobile")} disabled={racing}><Smartphone size={16} aria-hidden="true" /> Mobile <small>slow 4G</small></button>
            <button type="button" data-analytics-id="race-profile-desktop" role="radio" aria-checked={profile === "desktop"} className={profile === "desktop" ? styles.segOn : ""} onClick={() => selectProfile("desktop")} disabled={racing}><Monitor size={16} aria-hidden="true" /> Desktop</button>
          </div>
      </div>

      <details className={styles.settings}>
        <summary data-analytics-id="race-fairness">How the race stays fair</summary>
        <p className={styles.fairNote}>{fairnessNote(state.caps)}</p>
      </details>

      {state.status !== "idle" && (
        <div ref={progressRef} className={styles.progress} data-state={finished ? "done" : stopped ? "stopped" : "running"}>
          <ol aria-label="Race progress">
            {steps.map((step, index) => {
              const status = index < current ? "done" : index === current ? (stopped ? "stopped" : "active") : "next";
              return (
                <li key={step.id} data-status={status} aria-current={status === "active" ? "step" : undefined}>
                  <span className={styles.progressDot} aria-hidden="true">{status === "done" ? <Check size={13} /> : status === "stopped" ? <X size={13} /> : index + 1}</span>
                  <span className={styles.progressLabel}>{step.label}</span>
                </li>
              );
            })}
          </ol>
          <p className={styles.progressNow}>
            {stepNow && <span className={styles.nowStep}>Step {Math.min(current + 1, steps.length)} of {steps.length}</span>}
            <span className={styles.nowText}>{nowText}</span>
            {elapsed && <b className={styles.nowClock}>{elapsed}</b>}
          </p>
          {stepNow?.id === "start" && (
            <p className={styles.nowHint}>Each site is loaded once at full speed first, so every CDN cache starts warm. The clock starts when all {COUNT_WORD[lanes.length] ?? lanes.length} are ready.</p>
          )}
        </div>
      )}

      <p className={styles.status} role="status" aria-live="polite" data-kind={statusKind}>
        {statusKind === "complete" && raceStatus ? <span className={styles.statusBadge}><Crown size={18} aria-hidden="true" /> {raceStatus}</span>
          : statusKind === "waiting" && raceStatus ? <span className={styles.statusBadge}><i className={styles.statusPulse} aria-hidden="true" /><Flag size={16} aria-hidden="true" /> {raceStatus}</span>
          : notice ?? (state.status === "failed" ? state.error : raceStatus)}
      </p>

      <div className={styles.arena} data-lanes={lanes.length} style={{ "--lanes": lanes.length } as React.CSSProperties}>
        {/* The leader glows once the verdict is final, not while the visit can still change it. */}
        {lanes.map((id) => (
          <LaneView key={id} lane={state.lanes[id]} rivals={lanes.filter((other) => other !== id).map((other) => state.lanes[other])} identity={identity(id)} now={now} scrub={scrub} profile={state.status === "idle" ? profile : state.profile}
            link={state.link} running={racing && !state.lanes[id].complete} winner={final && revealed > firstRounds && winnerLane === id} />
        ))}
      </div>
      {/* Phones: lanes side by side leave no room for a note, so it reads across them, right under them. */}
      {lanes.filter((id) => stoppedLoading(state.lanes[id])).map((id) => (
        <CapNote key={id} lane={state.lanes[id]} profile={state.profile} link={state.link} className={styles.capNoteWide} label={identity(id).label} />
      ))}

      <Track state={state} lanes={lanes} now={now} maxT={maxT} scrub={scrub} identity={identity} />

      {result && duel && verdict && resultsOpen && (
        <>
          {/* The photo finish needs every frame, so it waits for the race to end. */}
          {state.status === "finished" && (
            <div className={styles.scrubber}>
              <button type="button" data-analytics-id={replaying ? "race-replay-pause" : "race-replay-start"} className={styles.replayButton} onClick={toggleReplay} aria-pressed={replaying}>
                {replaying ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />} {replaying ? "Pause" : "Replay side by side"}
              </button>
              <input type="range" data-analytics-id="race-replay-scrub" min={0} max={Math.round(maxT)} step={10} value={Math.round(scrub ?? maxT)} aria-label="Photo finish: moment to show on every screen"
                onChange={(event) => { setReplaying(false); const value = Number(event.target.value); setScrub(value >= maxT ? null : value); }} />
              <span>{tLabel ? <><Timer size={14} aria-hidden="true" /> Every screen at <b>{tLabel}</b></> : "Drag to compare the screens at the same moment"}</span>
            </div>
          )}
          <RaceScorecard state={state} progress={progress} identity={identity} />
          {result.duels.length > 1 && <MatchupPicker result={result} selected={duel.id} onSelect={selectMatchup} identity={identity} line={duelLine} />}
          {/* The rounds of one head-to-head; its positional sides are mapped back to the race's lanes. */}
          <Scoreboard key={duel.id} verdict={verdict} identity={(side) => identity(laneOf(duel, side))} revealed={revealed} reduced={reduced} final={final} stopped={stopped} caps={state.caps} />
          {result.lanes.length > 2 && <Standings result={result} identity={identity} />}
          <UnderTheHood state={state} identity={identity} pending={pending} />
        </>
      )}

      <form id="challenge-your-website" className={styles.challenge} aria-labelledby="challenge-your-website-title" onSubmit={startChallenge} tabIndex={-1}>
        <div>
          <p className={styles.kicker}><Swords size={14} aria-hidden="true" /> Exploratory round</p>
          <h3 id="challenge-your-website-title">Compare your site</h3>
          <p>Race your homepage against the optimized Astro and Next.js builds on the selected device.</p>
        </div>
        <div>
          <div className={styles.challengeRow}>
            <input
              ref={challengeInputRef}
              value={challenge}
              onChange={(event) => {
                const input = event.currentTarget.value;
                if (input.trim() !== challengeInput) setChallengeCheck(null);
                setChallenge(input);
              }}
              placeholder="your-site.com"
              inputMode="url"
              autoComplete="url"
              aria-label="Website to race"
              aria-describedby="challenge-url-feedback"
              aria-invalid={currentChallengeCheck?.status === "invalid" || undefined}
              maxLength={300}
              disabled={racing}
            />
            <button type="submit" data-analytics-id="race-start-external" className={styles.startButton} disabled={racing || !readyChallenge}><Flag size={16} aria-hidden="true" /> Run comparison</button>
          </div>
          <div className={styles.challengeCheck}>
            <p id="challenge-url-feedback" role="status" data-status={currentChallengeCheck?.status}>
              {challengeFeedback}
            </p>
            {currentChallengeCheck?.status === "unavailable" && (
              <button type="button" disabled={racing} onClick={() => {
                setChallengeCheck(null);
                setChallengeCheckAttempt((attempt) => attempt + 1);
              }}>Check again</button>
            )}
          </div>
        </div>
      </form>
      {offerScores && resultsOpen && result && !boardSeen && (() => {
        // The card announces the story's question: the challenge (or a two-lane race's only head-to-head).
        const head = result.duels[0];
        const v = head.verdict;
        const w = v.winner === "tie" ? null : v.winner;
        const l: Side | null = w === "a" ? "b" : w === "b" ? "a" : null;
        const name = (side: Side) => identity(laneOf(head, side));
        const others = result.duels.slice(1);
        return (
          <div className={styles.winnerBackdrop} onClick={(event) => { if (event.target === event.currentTarget) setBoardSeen(true); }}>
            <div className={styles.winnerCard} role="dialog" aria-modal="false" aria-labelledby="race-winner-title">
              <button type="button" data-analytics-id="race-results-close" className={styles.winnerClose} onClick={() => setBoardSeen(true)} aria-label="Close"><X size={18} aria-hidden="true" /></button>
              <span className={styles.winnerCrown} aria-hidden="true"><Crown size={34} strokeWidth={2.2} /></span>
              <p className={styles.winnerEyebrow}>Race complete{others.length ? ` · ${matchupKicker(head, identity)}` : ""}</p>
              <h3 id="race-winner-title" className={styles.winnerTitle}>
                {w ? <><span className={toneClass(name(w).kind)}>{name(w).label}</span> wins</> : "A draw"}
              </h3>
              <p className={styles.winnerScore}>
                {w && l
                  ? <><b>{v.roundsWon[w]}–{v.roundsWon[l]}</b> on rounds against {name(l).label}</>
                  : <><b>{v.roundsWon.a}–{v.roundsWon.b}</b> on rounds between {name("a").label} and {name("b").label}</>}
              </p>
              {others.map((d) => <p key={d.id} className={styles.winnerScore}>{matchupKicker(d, identity)}: <b>{duelLine(d)}</b></p>)}
              <button type="button" data-analytics-id="race-results-show" className={styles.winnerGo} onClick={showScores} autoFocus>
                See the results <ArrowDown size={18} aria-hidden="true" />
              </button>
              <button type="button" data-analytics-id="race-results-keep-watching" className={styles.winnerStay} onClick={() => setBoardSeen(true)}>Keep watching the lanes</button>
            </div>
          </div>
        );
      })()}
    </section>
  );
}

function LaneView({ lane, rivals, identity, now, scrub, profile, link, running, winner }: { lane: LaneState; rivals: LaneState[]; identity: LaneIdentity; now: number; scrub: number | null; profile: RaceProfile; link: RaceLink | null; running: boolean; winner: boolean }) {
  const clock = laneClock(lane, now);
  const frame = scrub !== null ? frameAt(lane.frames, scrub) : lane.frames.at(-1) ?? null;
  const { role, label, stack } = identity;
  const mine = finishTime(lane);
  // "Behind" counts from the first rival across the line.
  const finishes = rivals.map(finishTime).filter((t): t is number => t !== null);
  const theirs = finishes.length ? Math.min(...finishes) : null;
  const failed = lane.phase === "failed";
  // In the photo finish both lanes share one clock and each stopwatch stops at its own finish line.
  const t = scrub ?? clock;
  const shownT = scrub !== null && mine !== null ? Math.min(scrub, mine) : t;
  const finishedNow = mine !== null && (scrub === null || scrub >= mine);
  const capped = isCapped(lane);
  // Still downloading at the cap: the visitor was left waiting. A lane that loaded but never went
  // quiet for TTI was capped too, but its page was there: it finishes like any other.
  const leftWaiting = stoppedLoading(lane);
  const capS = capSeconds(lane.capMs);
  const hasLcp = lane.marks.lcp !== undefined;
  const seconds = (value: number) => `${(value / 1000).toFixed(2)} s`;
  // Once a rival has crossed the line, count how long this lane has been going since.
  // Live, a lane learns its own LCP only when it settles, so it reads "still loading";
  // in the photo finish both finish lines are known, so the gap is a real "behind".
  const trailing = !finishedNow && !failed && theirs !== null && t !== null && t > theirs && (scrub === null || scrub >= theirs) ? t - theirs : null;
  // The stopwatch stops at LCP, the Speed round's headline metric. A lane stopped at the cap
  // without a final LCP shows the cap as a lower bound, exactly as the scoreboard does.
  const censoredClock = finishedNow && !hasLcp && capped;
  const clockNote = shownT === null ? null : finishedNow ? (hasLcp ? "to LCP" : capped ? "no final LCP" : "to first paint") : "elapsed";
  // Before its clock starts, a running lane's screen lists what it is getting ready.
  const prep = running && scrub === null ? prepOf(lane) : null;
  return (
    <article className={`${styles.lane} ${toneClass(identity.kind)} ${winner ? styles.laneWinner : ""}`} aria-label={`${label} lane`}>
      <header className={styles.laneHead}>
        <div>
          <span className={styles.role}>{role}</span>
          <h3>{label}</h3>
          {stack && <span className={styles.stack}>{stack}</span>}
        </div>
        <div className={styles.clock}>
          <output className={styles.stopwatch} aria-label={`${label} time`}>{censoredClock ? "> " : ""}{shownT === null ? "0.00" : (Math.max(0, shownT) / 1000).toFixed(2)}<small>s</small></output>
          {clockNote && <span className={styles.clockNote}>{clockNote}</span>}
        </div>
      </header>
      <div className={`${styles.device} ${profile === "desktop" ? styles.deviceDesktop : ""}`}>
        {frame ? <img src={frame.src} alt={`${label} as the test browser saw it`} />
          : prep ? <PrepList prep={prep} label={label} />
          : <div className={styles.blank}>{lane.phase === "queued" ? "Waiting for the start" : "No pixels yet"}</div>}
        {finishedNow && !leftWaiting && !failed && <span className={styles.finishBadge}>Finished · {hasLcp ? "LCP " : ""}{seconds(mine)}</span>}
        {finishedNow && leftWaiting && (
          <span className={`${styles.finishBadge} ${styles.finishCapped}`}>{hasLcp ? `LCP ${seconds(lane.marks.lcp!)} · ` : ""}still loading at {capS}</span>
        )}
        {trailing !== null && (
          <span className={styles.behindBadge}>{scrub !== null ? `+${(trailing / 1000).toFixed(1)} s behind` : `Still loading · +${(trailing / 1000).toFixed(1)} s`}</span>
        )}
        {scrub !== null
          ? <span className={styles.phase} data-phase="replay">Replay</span>
          : lane.phase !== "done" && !prep && <span className={styles.phase} data-phase={lane.phase}>{lane.phaseDetail ?? PHASE_LABEL[lane.phase]}</span>}
      </div>
      {/* On a phone a three-lane race stacks its lanes: the screen on the left, these beside it. */}
      <div className={styles.laneInfo}>
      <ul className={styles.marks}>
        {MARKS.map(({ name, label: markLabel }) => {
          const at = lane.marks[name];
          const passed = at !== undefined && (scrub === null || scrub >= at);
          const text = at !== undefined ? ms(at) : (name === "lcp" || name === "load") && leftWaiting ? `> ${capS}` : "—";
          return <li key={name} className={passed ? styles.markOn : ""}><span>{markLabel}</span><b>{text}</b></li>;
        })}
      </ul>
      {lane.metrics ? (
        // After the first page: its own numbers (what the Weight round scores); the visit's later steps are listed below.
        <p className={styles.counters}><span><b>{weightCensored(lane.metrics) ? "> " : ""}{lane.metrics.network.requests}</b> requests</span><span><b>{weightCensored(lane.metrics) ? "> " : ""}{kb(lane.metrics.network.totalKb)}</b> home page</span></p>
      ) : (
        <p className={styles.counters}><span><b>{lane.net.requests}</b> requests</span><span><b>{kb(lane.net.kb)}</b> downloaded</span></p>
      )}
      {lane.metrics && (hasVisit(lane.metrics) || running) && <JourneyLine metrics={lane.metrics} running={running} />}
      {/* Below the lane's numbers, never over its screen (on a phone it spans both lanes, under them). */}
      {leftWaiting && <CapNote lane={lane} profile={profile} link={link} className={styles.capNoteInLane} />}
      {lane.error && <p className={styles.laneError}>{lane.error}</p>}
      </div>
    </article>
  );
}

/** A lane's checklist before its clock starts, on its screen: done steps ticked, the current one spinning. */
function PrepList({ prep, label }: { prep: Prep; label: string }) {
  const at = prep === "ready" ? PREP_STEPS.length : PREP_STEPS.findIndex((step) => step.id === prep);
  return (
    <div className={`${styles.blank} ${styles.prep}`}>
      <ol aria-label={`${label}: getting ready`}>
        {PREP_STEPS.map((step, index) => {
          const status = index < at ? "done" : index === at ? "active" : "next";
          return (
            <li key={step.id} data-status={status} aria-current={status === "active" ? "step" : undefined}>
              <i aria-hidden="true">{status === "done" && <Check size={11} strokeWidth={3.5} />}</i>
              {step.label}
            </li>
          );
        })}
      </ol>
      {prep === "ready" && <p>Waiting for the others</p>}
    </div>
  );
}

/**
 * A lane stopped at the cap while still downloading: what it still had ahead (the warm-up's full
 * count; on a throttled link the least time that takes), and why the race stopped waiting.
 */
function CapNote({ lane, profile, link, className, label }: { lane: LaneState; profile: RaceProfile; link: RaceLink | null; className: string; label?: string }) {
  return (
    <p className={`${styles.capNote} ${className}`} role="note">
      <span className={styles.capFact}>
        {label && <>{label} · </>}
        <FullPageLine fullPage={lane.fullPage} link={profile === "mobile" ? link : null} capMs={lane.capMs}
          received={lane.metrics?.network.totalKb ?? lane.net.kb} inFlight={lane.metrics ? (lane.metrics.waterfall ?? []).filter((entry) => entry.inFlight).length : null} />
      </span>
      <span className={styles.capWhy}><PatienceWhy capMs={lane.capMs} /></span>
    </p>
  );
}

/** The lane has numbers from after its first page: a repeat visit or a tap. */
const hasVisit = (m: NonNullable<LaneState["metrics"]>) => !!m.repeat || !!m.navigation || (m.navigationSteps?.length ?? 0) > 0;

/** Minimum gap, % of the track, between two labels in the same row before the later one is dropped. */
const FLAG_GAP = 9;
/** The widest flag label ("Loaded", 10 px code font) plus a little air. On a phone the track is ~200 px,
 *  where 9% is 18 px and "TTFB" printed over "LCP"; the gap is never narrower than a label. */
const FLAG_LABEL_PX = 44;

/**
 * Milestone flags for one lane. A fast lane's milestones bunch up within a second on a
 * track as long as the slower lane's run, so labels alternate above and below the bar, the finish line (LCP)
 * always keeps its label, and any other label too close to one already placed is
 * dropped — its line stays, and the value is in the milestone tiles above.
 */
function trackFlags(lane: LaneState, maxT: number, gap: number) {
  const flags = MARKS.flatMap(({ name, label }, index) => {
    const t = lane.marks[name];
    return t === undefined ? [] : [{ name, label, low: index % 2 === 1, x: Math.min(100, (t / maxT) * 100) }];
  });
  const placed: Record<"top" | "low", number[]> = { top: [], low: [] };
  const labelled = new Set<MarkName>();
  for (const flag of [...flags].sort((p, q) => Number(q.name === "lcp") - Number(p.name === "lcp"))) {
    const row = placed[flag.low ? "low" : "top"];
    if (row.every((x) => Math.abs(x - flag.x) >= gap)) { row.push(flag.x); labelled.add(flag.name); }
  }
  return flags.map((flag) => ({ ...flag, labelled: labelled.has(flag.name) }));
}

function Track({ state, lanes, now, maxT, scrub, identity }: { state: RaceState; lanes: LaneId[]; now: number; maxT: number; scrub: number | null; identity: (id: LaneId) => LaneIdentity }) {
  // The bar's width in px, so the label gap can be at least one label wide (see FLAG_LABEL_PX).
  const trackRef = useRef<HTMLDivElement>(null);
  const [barPx, setBarPx] = useState(0);
  useEffect(() => {
    const bar = trackRef.current?.querySelector<HTMLElement>(`.${styles.trackBar}`);
    if (!bar || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setBarPx(entry.contentRect.width));
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);
  const gap = barPx > 0 ? Math.max(FLAG_GAP, (FLAG_LABEL_PX / barPx) * 100) : FLAG_GAP;
  return (
    <div ref={trackRef} className={styles.track} data-lanes={lanes.length} aria-hidden="true">
      {lanes.map((id) => {
        const lane = state.lanes[id];
        const clock = scrub ?? laneClock(lane, now) ?? 0;
        const who = identity(id);
        return (
          <div key={id} className={`${styles.trackLane} ${toneClass(who.kind)}`}>
            <span className={styles.trackName}>{who.role}</span>
            <div className={styles.trackBar}>
              <div className={styles.trackFill} style={{ width: `${Math.min(100, (clock / maxT) * 100)}%` }} />
              {trackFlags(lane, maxT, gap).map((flag) => (
                <span key={flag.name} className={`${styles.flag} ${flag.low ? styles.flagLow : ""} ${flag.x > 75 ? styles.flagEnd : ""}`} style={{ left: `${flag.x}%` }}><i />{flag.labelled ? flag.label : null}</span>
              ))}
            </div>
          </div>
        );
      })}
      <div className={styles.trackScale}>{Array.from({ length: 5 }, (_, i) => <span key={i}>{((maxT / 4) * i / 1000).toFixed(1)} s</span>)}</div>
    </div>
  );
}

const SIDES: Side[] = ["a", "b"];
/** "the 10 s cap", or "its step's cap" when the steps of an older race had different ones. */
const capPhrase = (caps: RaceCaps) => (caps.firstPageMs === caps.repeatMs && caps.firstPageMs === caps.tapMs ? `the ${capSeconds(caps.firstPageMs)} cap` : "its step's cap");

/**
 * The rounds and the verdict. While the visit runs the verdict is provisional: the first page's
 * rounds are decided, the visit's rounds wait for their lanes, and the headline says "so far".
 * It becomes the race's verdict (with the confetti) once no lane has anything left to send.
 */
function Scoreboard({ verdict, identity, revealed, reduced, final, stopped, caps }: { verdict: Verdict; identity: (side: Side) => LaneIdentity; revealed: number; reduced: boolean; final: boolean; stopped: boolean; caps: RaceCaps }) {
  const name = (side: Side) => identity(side).label;
  const tone = (side: Side) => toneClass(identity(side).kind);
  const firstRounds = verdict.rounds.filter((round) => round.part === "first-page").length;
  const done = revealed > firstRounds;
  // The first page's rounds reveal one by one; the visit's join once that is over, as they arrive.
  const visible = (index: number) => index < revealed || done;
  const winner = verdict.winner === "tie" ? null : verdict.winner;
  const loser: Side | null = winner === "a" ? "b" : winner === "b" ? "a" : null;
  const byRounds = verdict.roundsWon.a !== verdict.roundsWon.b;
  const settled = final && verdict.pending === 0;
  const toCome = verdict.pending;
  return (
    <div className={styles.scoreboard} id="race-scoreboard">
      <div className={styles.tally} aria-live="polite">
        {SIDES.map((id) => (
          <div key={id} className={`${styles.tallySide} ${tone(id)}`}>
            <span><i className={styles.key} aria-hidden="true" />{name(id)}</span>
            <b>{verdict.rounds.filter((round, index) => visible(index) && !round.pending && round.winner === id).length}</b>
          </div>
        ))}
        <p>rounds{settled ? "" : " so far"}</p>
      </div>
      <ol className={styles.rounds}>
        {verdict.rounds.map((round, index) => (
          <RoundCard key={round.id} round={round} index={index} visible={visible(index)} name={name} tone={tone} />
        ))}
      </ol>
      {done && (
        <div className={`${styles.verdict} ${settled ? "" : styles.verdictSoFar}`} role="status">
          {settled && !reduced && winner && <Confetti tone={tone(winner)} />}
          {winner && loser ? (
            <h3>
              <span className={tone(winner)}>{name(winner)}</span> {settled
                ? byRounds ? `wins ${verdict.roundsWon[winner]}–${verdict.roundsWon[loser]} on rounds` : `edges it ${verdict.metricWins[winner]}–${verdict.metricWins[loser]} on metrics`
                : byRounds ? `leads ${verdict.roundsWon[winner]}–${verdict.roundsWon[loser]} so far` : `is ahead ${verdict.metricWins[winner]}–${verdict.metricWins[loser]} on metrics so far`}
            </h3>
          ) : (
            <h3>{settled ? "Dead heat." : "Level so far."}</h3>
          )}
          <p>
            {!settled && (stopped
              ? "The race stopped before the visit was over, so only what was measured counts. "
              : `The visit is still running: ${toCome} more round${toCome === 1 ? "" : "s"} to come as each step finishes. `)}
            {!byRounds && winner ? `Rounds tied ${verdict.roundsWon.a}–${verdict.roundsWon.b}, so the decisive metrics settle it. ` : ""}
            {verdict.metricWins.a + verdict.metricWins.b} decisive metrics: {name("a")} took {verdict.metricWins.a}, {name("b")} took {verdict.metricWins.b}.
            This is one race, one sample: a gap smaller than two runs of the same site differ by (measured, per metric) counts as a draw,
            and a value stopped at {capPhrase(caps)} is a lower bound that cannot win.
          </p>
        </div>
      )}
    </div>
  );
}

function RoundCard({ round, index, visible, name, tone }: { round: Round; index: number; visible: boolean; name: (side: Side) => string; tone: (side: Side) => string }) {
  const waitingFor = SIDES.filter((id) => round.rows.some((row) => row.pending?.[id]));
  return (
    <li className={`${styles.round} ${visible ? styles.roundVisible : ""} ${round.pending ? styles.roundPending : ""}`} aria-hidden={!visible}>
      <header>
        <span className={styles.roundNo}>Round {index + 1}</span>
        <h4>{round.title}</h4>
        <p>{round.subtitle}</p>
        <strong className={round.pending ? styles.roundTie : round.winner === "tie" ? styles.roundTie : tone(round.winner)}>
          {round.pending
            ? waitingFor.length === 1 ? `Waiting for ${name(waitingFor[0])}` : "Still running"
            : round.winner === "tie" ? "Draw" : <><i className={styles.key} aria-hidden="true" />{name(round.winner)} +1</>}
        </strong>
      </header>
      <table>
        <caption className="sr-only">{round.title}: {name("a")} versus {name("b")}</caption>
        <tbody>
          {round.rows.map((row) => {
            const max = Math.max(row.a ?? 0, row.b ?? 0) || 1;
            return (
              <tr key={row.id}>
                <th scope="row"><b>{row.label}</b><span>{row.hint}</span></th>
                {SIDES.map((id) => {
                  const value = row[id];
                  const waiting = !!row.pending?.[id];
                  return (
                    <td key={id} className={`${tone(id)} ${row.winner === id ? styles.cellWin : ""}`}>
                      <span className={`${styles.bar} ${waiting ? styles.barWaiting : ""}`}><i style={{ width: visible && value !== null ? `${Math.max(4, (value / max) * 100)}%` : 0 }} /></span>
                      <b className={waiting ? styles.pendingValue : undefined} aria-label={waiting ? "still running" : undefined}>{formatValue(row, id)}{row.winner === id && <span className={styles.star} aria-label="better"> ★</span>}</b>
                      {row.note?.[id] && <small className={styles.cellNote}>{row.note[id]}</small>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </li>
  );
}

function Confetti({ tone }: { tone: string }) {
  const pieces = useMemo(() => Array.from({ length: 46 }, (_, i) => ({
    left: (i * 37) % 100, delay: (i % 9) * 0.07, drift: ((i * 53) % 120) - 60, spin: (i * 77) % 720, hue: i % 3,
  })), []);
  return (
    <div className={`${styles.confetti} ${tone}`} aria-hidden="true">
      {pieces.map((p, i) => (
        <i key={i} data-hue={p.hue} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, ["--drift" as string]: `${p.drift}px`, ["--spin" as string]: `${p.spin}deg` }} />
      ))}
    </div>
  );
}

const STEP_NAME: Record<string, string> = { "/pumps/": "List page", "/boom-pumps/hr40-5rz/": "Product page", "/boom-pumps/hr21-4zr/": "Product page" };
const stepName = (to: string) => STEP_NAME[to] ?? to;

/**
 * The journey race at a glance, in the order it runs: the home load, the return visit, then each
 * tap. It fills in step by step while the lane's visit runs; "…" marks the step under way.
 */
function JourneyLine({ metrics, running }: { metrics: NonNullable<LaneState["metrics"]>; running: boolean }) {
  const steps = metrics.navigationSteps ?? (metrics.navigation ? [metrics.navigation] : []);
  const after = (value: number | null, cap: number) => (value === null ? `> ${capSeconds(cap)}` : `+${(value / 1000).toFixed(2)} s`);
  return (
    <p className={styles.journeyLine}>
      <span>Home: <b>{metrics.timing.lcp === null ? "no final LCP" : `LCP ${ms(metrics.timing.lcp)}`}</b></span>
      {metrics.repeat && (metrics.repeat.skipped ? <span>Return visit: <b>skipped</b></span> : <span>Return visit: <b>{metrics.repeat.lcp === null ? `> ${capSeconds(metrics.repeat.capMs)}` : `LCP ${ms(metrics.repeat.lcp)}`}</b> · {kb(metrics.repeat.net.kb)}</span>)}
      {steps.map((step) => (
        <span key={step.to}>{stepName(step.to)}: {step.skipped ? <b>not reached</b> : <><b>{after(step.content, step.capMs)}</b> after tap · image <b>{after(step.image, step.capMs)}</b></>}</span>
      ))}
      {running && <span className={styles.journeyNext} aria-label="next step under way">{metrics.repeat ? "Next tap" : "Return visit"}: <b>…</b></span>}
    </p>
  );
}

/** The head-to-heads of a three-lane race, one tab each: the rounds below show the selected one. */
function MatchupPicker({ result, selected, onSelect, identity, line }: { result: RaceResult; selected: Duel["id"]; onSelect: (id: Duel["id"]) => void; identity: (id: LaneId) => LaneIdentity; line: (duel: Duel) => string }) {
  return (
    <div className={styles.matchups} role="tablist" aria-label="Head-to-head to show">
      {result.duels.map((d) => (
        <button key={d.id} type="button" data-analytics-id={`race-matchup-${d.id}`} role="tab" aria-selected={d.id === selected} onClick={() => onSelect(d.id)}>
          <small>{matchupKicker(d, identity)}</small>
          <b>{identity(d.left).label} vs {identity(d.right).label}</b>
          <span>{d.verdict.pending ? "Still running" : line(d)}</span>
        </button>
      ))}
    </div>
  );
}

const PLACE = ["1st", "2nd", "3rd"];
/** First-page metrics the standings list, in the scoreboard's order (the visit's follow when measured). */
const STANDING_ROWS = ["ttfb", "fcp", "lcp", "load", "tbt", "cls", "total", "images", "js", "requests", "repeat-lcp", "nav-content", "nav-image"];

/**
 * All three lanes on one table: per metric each lane's value, the best marked. "Best" is decided by
 * the same head-to-heads as the rounds: a lane is first unless another beat it beyond single-run noise.
 */
function Standings({ result, identity }: { result: RaceResult; identity: (id: LaneId) => LaneIdentity }) {
  const rows = STANDING_ROWS.map((id) => result.ranks.find((rank) => rank.id === id)).filter((rank): rank is NonNullable<typeof rank> => !!rank);
  const show = (rank: RaceResult["ranks"][number], lane: LaneId) => {
    if (rank.pending[lane]) return "…";
    const value = rank.values[lane];
    if (value == null) return "n/a";
    return `${rank.censored[lane] ? "> " : ""}${rank.format(value)}`;
  };
  return (
    <section className={styles.standings} aria-labelledby="race-standings-title">
      <h3 id="race-standings-title">All three lanes, side by side</h3>
      <p>The story is told in pairs (A → B, then C against B); this table puts every lane on one row. A place counts the head-to-heads a lane won, a draw counting half. A dot marks the best value; values within single-run noise share it.</p>
      <ol className={styles.places}>
        {[...result.standings].sort((x, y) => x.place - y.place).map((s) => (
          <li key={s.lane} className={`${toneClass(identity(s.lane).kind)} ${s.place === 1 && result.standings.filter((o) => o.place === 1).length === 1 ? styles.placeFirst : ""}`}>
            <b>{PLACE[s.place - 1] ?? s.place}</b>
            <span>{identity(s.lane).label}</span>
            <small>{s.points} of {result.lanes.length - 1} head-to-heads</small>
          </li>
        ))}
      </ol>
      <div className={styles.rankScroll}>
        <table className={styles.rankTable}>
          <caption className="sr-only">Every lane&apos;s value per metric; the best is marked</caption>
          <thead>
            <tr><th scope="col">Metric</th>{result.lanes.map((lane) => <th key={lane} scope="col" className={toneClass(identity(lane).kind)}>{identity(lane).label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((rank) => (
              <tr key={rank.id}>
                <th scope="row">{rank.label}</th>
                {result.lanes.map((lane) => (
                  <td key={lane} className={`${toneClass(identity(lane).kind)} ${rank.rank[lane] === 1 ? styles.rankBest : ""}`}>
                    {show(rank, lane)}{rank.rank[lane] === 1 && <span className="sr-only"> (best)</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
