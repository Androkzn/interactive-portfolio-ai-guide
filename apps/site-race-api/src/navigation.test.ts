import { describe, expect, it } from "vitest";
import { RACE_CAPS } from "../../../packages/contracts/src/site-race";
import type { LaneMetrics, NavigationMetrics, RepeatMetrics } from "../../../packages/contracts/src/site-race";
import { journeyFor, NAV_CAP_MS, navTargetFor, NetWindow, REPEAT_CAP_MS, since, STALL_MS, summarizeRows, visitSnapshot, waitForQuiet } from "./navigation";
import { LANE_CAP_MS } from "./lane";
import { newWire } from "./bytes";

describe("navigation helpers", () => {
  it("knows the link to follow from each race page, on any host", () => {
    expect(navTargetFor("https://hrconcretepumps.pages.dev/")?.to).toBe("/pumps/");
    expect(navTargetFor("https://hr-concrete-pumps-next.pages.dev/pumps/")?.h1).toBe("HR40-5RZ");
    expect(journeyFor("https://hrconcretepumps.pages.dev/").map((t) => t.to)).toEqual(["/pumps/", "/boom-pumps/hr40-5rz/"]);
    expect(journeyFor("https://hrconcretepumps.pages.dev/")[0].selectors).toEqual([`main a[href="/pumps/"]`]);
    expect(navTargetFor("https://x.pages.dev/boom-pumps/hr40-5rz")?.to).toBe("/boom-pumps/hr21-4zr/");
    expect(navTargetFor("https://example.com/about/")).toBeNull();
  });
  it("measures between two page timestamps", () => {
    expect(since(1000.4, 1500.6)).toBe(500);
    expect(since(null, 5)).toBeNull();
    expect(since(10, 5)).toBe(0);
  });
  it("counts finished bytes, cache hits and revalidations", () => {
    const done = (bytes: number) => { const w = newWire(); w.final = bytes; return w; };
    const sum = summarizeRows([
      { wire: done(2048), status: 200, cached: false },
      { wire: done(300), status: 304, cached: false },
      { wire: done(0), status: 200, cached: true },
    ]);
    expect(sum).toEqual({ kb: 2.3, network: 2, cached: 1, revalidated: 1 });
  });
});

describe("the warm-up's quiet network", () => {
  /** A CDP session that delivers the events a test sends, on a clock the test moves. */
  const fake = () => {
    const handlers = new Map<string, Set<(e: unknown) => void>>();
    let now = 0;
    const cdp = {
      on: (name: string, fn: (e: unknown) => void) => { handlers.set(name, (handlers.get(name) ?? new Set()).add(fn)); return cdp; },
      off: (name: string, fn: (e: unknown) => void) => { handlers.get(name)?.delete(fn); return cdp; },
    };
    const send = (name: string, requestId: string, extra: object = {}) => { for (const fn of handlers.get(`Network.${name}`) ?? []) fn({ requestId, ...extra }); };
    const sent = (id: string, url = `https://site.test/${id}.js`) => send("requestWillBeSent", id, { request: { url }, type: "Script" });
    const net = new NetWindow(cdp as never, () => now);
    return { net, send, sent, at: (t: number) => { now = t; }, handlers };
  };

  it("counts only the requests started inside the window, until they finish or fail", () => {
    const { net, send, sent } = fake();
    sent("before");
    net.start();
    expect(net.open()).toBe(0);
    sent("a");
    sent("b");
    sent("data", "data:image/png;base64,AA");
    expect(net.open()).toBe(2);
    send("loadingFinished", "a", { encodedDataLength: 10 });
    send("loadingFailed", "b");
    expect(net.open()).toBe(0);
  });

  it("ends a request that got its headers and then went silent, but not one still downloading or still waiting for its server", () => {
    const { net, send, sent, at } = fake();
    net.start();
    // Chrome's orphan: response headers, then nothing (the Next.js chunks, the favicon).
    sent("orphan");
    send("responseReceivedExtraInfo", "orphan");
    // A real download keeps sending data.
    sent("download");
    send("responseReceived", "download", { response: { status: 200, headers: {} } });
    // A slow server: no headers yet.
    sent("slow");
    at(STALL_MS - 1);
    send("dataReceived", "download", { dataLength: 1000, encodedDataLength: 1000 });
    expect(net.open()).toBe(3);
    at(STALL_MS);
    expect(net.open()).toBe(2);
    at(STALL_MS * 5);
    send("dataReceived", "download", { dataLength: 1000, encodedDataLength: 1000 });
    expect(net.open()).toBe(2);
    send("loadingFinished", "download", { encodedDataLength: 2000 });
    expect(net.open()).toBe(1);
  });

  it("stops listening once disposed", () => {
    const { net, handlers } = fake();
    net.dispose();
    expect([...handlers.values()].every((set) => set.size === 0)).toBe(true);
  });

  it("waits for the requests to stay ended for the idle time, or gives up at the timeout", async () => {
    let t = 0;
    const clock = () => t;
    // Open until 300 ms, quiet after: done once it has been quiet for 400 ms.
    const settles = { open: () => { t += 50; return t < 300 ? 1 : 0; } };
    expect(await waitForQuiet(settles, 400, 6_000, clock, 0)).toBe(true);
    expect(t).toBeGreaterThanOrEqual(700);
    expect(t).toBeLessThan(800);
    // Busy for good: false at the timeout.
    t = 0;
    const busy = { open: () => { t += 50; return 1; } };
    expect(await waitForQuiet(busy, 400, 6_000, clock, 0)).toBe(false);
    expect(t).toBeGreaterThanOrEqual(6_000);
  });
});

describe("a visitor's patience", () => {
  it("caps every step at the contract's 10 s", () => {
    expect(LANE_CAP_MS).toBe(RACE_CAPS.firstPageMs);
    expect(REPEAT_CAP_MS).toBe(RACE_CAPS.repeatMs);
    expect(NAV_CAP_MS).toBe(RACE_CAPS.tapMs);
    expect(Math.max(...Object.values(RACE_CAPS))).toBe(10_000);
  });
});

describe("visitSnapshot", () => {
  const first = { url: "https://x.pages.dev/", capped: false } as LaneMetrics;
  const net = { kb: 1, network: 1, cached: 0, revalidated: 0 };
  const repeat: RepeatMetrics = { skipped: null, lcp: 300, load: 400, capped: false, capMs: 10_000, net, html: null };
  const tap = (to: string): NavigationMetrics => ({ from: "/", to, link: "a", input: "touch", dwellMs: 100, skipped: null, soft: true, commit: 1, content: 2, image: 3, imagePath: null, capped: false, capMs: 10_000, net });

  it("is the first page alone before the visit", () => {
    expect(visitSnapshot(first, null, 2)).toBe(first);
  });
  it("adds the steps so far, and the scored tap only once every tap is in", () => {
    const afterRepeat = visitSnapshot(first, { repeat, navigationSteps: [] }, 2);
    expect(afterRepeat.repeat).toBe(repeat);
    expect(afterRepeat.navigation).toBeUndefined();
    const afterOne = visitSnapshot(first, { repeat, navigationSteps: [tap("/pumps/")] }, 2);
    expect(afterOne.navigationSteps).toHaveLength(1);
    expect(afterOne.navigation).toBeUndefined();
    const done = visitSnapshot(first, { repeat, navigationSteps: [tap("/pumps/"), tap("/boom-pumps/hr40-5rz/")] }, 2);
    expect(done.navigation?.to).toBe("/boom-pumps/hr40-5rz/");
  });
});
