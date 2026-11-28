import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newReportId } from "../../apps/site-race-api/src/report";
import { buildForUrl, identityOf } from "./lanes";
import { parseRaceLog, REPORT_ID, reportLink, setupOf } from "./reports";
import { foldRaceLog } from "./use-race";

const log = (name: string) => parseRaceLog(readFileSync(new URL(`../../public/lab/site-race/${name}.ndjson`, import.meta.url), "utf8"));

describe("saved reports", () => {
  it("open straight at the finished race, with both results and the race's setup", () => {
    const state = foldRaceLog(log("recorded-mobile-model"), "report");
    expect(state.status).toBe("finished");
    expect(state.source).toBe("report");
    expect(state.lanes.a.metrics && state.lanes.b.metrics).toBeTruthy();
    expect(state.lanes.a.frames.length).toBeGreaterThan(5);
    expect(setupOf(state)).toEqual({ page: "model", profile: "mobile" });
  });

  it("keep their labels: two-lane races of the original vs Next.js, on hosts the race no longer loads", () => {
    const state = foldRaceLog(log("recorded-mobile-home"), "report");
    // The recordings raced the demo copies of their time (past demo hosts).
    expect(buildForUrl(state.lanes.a.info?.url)).toBe("astro");
    expect(buildForUrl(state.lanes.b.info?.url)).toBe("next");
    expect(identityOf(state.lanes.b.info, "b")).toMatchObject({ kind: "next", label: "Next.js" });
    expect(state.lanes.c.info).toBeNull();
    expect(setupOf(state)).toEqual({ page: "home", profile: "mobile" });
  });

  it("are not a setup when a visitor's site raced", () => {
    const state = foldRaceLog(log("recorded-mobile-home"), "report");
    const visitor = { ...state, lanes: { ...state.lanes, c: { ...state.lanes.c, info: { url: "https://example.com/", label: "example.com", stack: "Challenger", preset: null, own: false } } } };
    expect(setupOf(visitor)).toBeNull();
  });

  it("carry the report id the Worker saved them under", () => {
    const state = foldRaceLog(log("recorded-desktop-model"), "report");
    expect(state.profile).toBe("desktop");
    expect(state.reportId).toMatch(REPORT_ID);
  });

  it("accept exactly the ids the Worker makes", () => {
    expect(newReportId()).toMatch(REPORT_ID);
    expect("../race:x").not.toMatch(REPORT_ID);
  });

  it("link to the race page with the report open", () => {
    expect(reportLink("zd351hbd6-748b1f8e", "http://localhost:3000/lab/site-race/?report=old#journey"))
      .toBe("http://localhost:3000/lab/site-race/?report=zd351hbd6-748b1f8e#race");
  });
});
