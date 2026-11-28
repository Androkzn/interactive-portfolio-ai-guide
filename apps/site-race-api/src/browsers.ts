// Cloudflare Browser Run capacity: whether a race can get its browsers, and what a refusal looks like.
// Kept apart from lane.ts (which imports @cloudflare/puppeteer) so it can be tested in Node.

/** What the visitor reads when Cloudflare has no browser for the race right now. */
export const BUSY_MESSAGE = "All the live browsers are in use right now. Give it a minute, or watch a recorded race.";

/** The slice of the Browser Run binding the capacity check reads (BrowserRun.limits()). */
type LimitsSource = { limits(): Promise<{ activeSessions: unknown[]; maxConcurrentSessions: number; allowedBrowserAcquisitions: number; timeUntilNextAllowedBrowserAcquisition: number }> };

/**
 * Can `needed` browsers start right now? Cloudflare Browser Run caps an account's concurrent browsers
 * (Workers Paid: 200, Free: 3) and how fast new ones start (Paid: 3 a second, Free: 1 every 20 s);
 * see https://developers.cloudflare.com/browser-run/limits/. A three-lane race needs three at once.
 * Asked before the race streams, so a refusal is a plain 503 the page can answer with a recording.
 * If the limits cannot be read, the race goes ahead and a refused launch is caught there instead.
 */
export async function browserCapacity(binding: LimitsSource, needed: number, timeoutMs = 3_000): Promise<{ ok: true } | { ok: false; retryAfterS: number }> {
  try {
    const limits = await Promise.race([binding.limits(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("limits timed out")), timeoutMs))]);
    const free = limits.maxConcurrentSessions - limits.activeSessions.length;
    if (limits.allowedBrowserAcquisitions >= needed && free >= needed) return { ok: true };
    return { ok: false, retryAfterS: Math.max(5, Math.ceil(limits.timeUntilNextAllowedBrowserAcquisition / 1000) || 30) };
  } catch {
    return { ok: true };
  }
}

/** puppeteer.launch says "Unable to create new browser: code: 429: …" when the account has none to give. */
export const isBrowserRefusal = (error: unknown) => /unable to create new browser|code: 429|rate limit|too many|limit exceeded/i.test(error instanceof Error ? error.message : String(error));
