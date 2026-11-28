import { describe, expect, it } from "vitest";
import { browserCapacity, isBrowserRefusal } from "./browsers";

const limits = (over: Partial<{ active: number; max: number; allowed: number; wait: number }> = {}) => ({
  limits: async () => ({
    activeSessions: Array.from({ length: over.active ?? 0 }, (_, i) => ({ id: String(i) })),
    maxConcurrentSessions: over.max ?? 200,
    allowedBrowserAcquisitions: over.allowed ?? 10,
    timeUntilNextAllowedBrowserAcquisition: over.wait ?? 0,
  }),
});

describe("browser capacity", () => {
  it("lets a three-lane race start when three browsers can launch", async () => {
    expect(await browserCapacity(limits(), 3)).toEqual({ ok: true });
  });
  it("refuses when fewer launches are allowed than lanes, with the wait as retry-after", async () => {
    expect(await browserCapacity(limits({ allowed: 2, wait: 12_400 }), 3)).toEqual({ ok: false, retryAfterS: 13 });
  });
  it("refuses when the account's concurrent browsers are nearly all in use", async () => {
    // Workers Free: 3 concurrent browsers per account; one already running leaves room for two lanes only.
    expect((await browserCapacity(limits({ active: 1, max: 3 }), 3)).ok).toBe(false);
    expect((await browserCapacity(limits({ active: 1, max: 3 }), 2)).ok).toBe(true);
  });
  it("goes ahead when the limits cannot be read (a refused launch is caught later)", async () => {
    expect(await browserCapacity({ limits: async () => { throw new Error("down"); } }, 3)).toEqual({ ok: true });
    expect(await browserCapacity({ limits: () => new Promise(() => {}) }, 3, 10)).toEqual({ ok: true });
  });
});

describe("browser refusals", () => {
  it("recognise Cloudflare's launch errors", () => {
    expect(isBrowserRefusal(new Error("Unable to create new browser: code: 429: message: Too many browsers already running"))).toBe(true);
    expect(isBrowserRefusal(new Error("Error processing the request: Unable to create new browser: code: 429: message: Browser time limit exceeded for today"))).toBe(true);
    expect(isBrowserRefusal(new Error("net::ERR_NAME_NOT_RESOLVED"))).toBe(false);
  });
});
