import { afterEach, describe, expect, it, vi } from "vitest";
import { probeWebsite } from "./website-probe";

const inputUrl = "https://example.com/start";
const dnsOrigin = "https://cloudflare-dns.com";

function mockWebsite(
  siteResponse: (url: URL) => Response,
  addresses: (hostname: string, type: number) => string[] = (_host, type) => type === 1 ? ["93.184.216.34"] : [],
) {
  const pages = vi.fn(siteResponse);
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL, init: RequestInit) => {
    const url = new URL(input);
    expect(init.redirect).toBe("manual");
    if (url.origin !== dnsOrigin) return pages(url);
    const type = Number(url.searchParams.get("type"));
    return Response.json({ Status: 0, Answer: addresses(url.searchParams.get("name") ?? "", type).map((data) => ({ type, data })) });
  }));
  return pages;
}

afterEach(() => vi.unstubAllGlobals());

describe("probeWebsite", () => {
  it("checks a public redirect and preserves the original URL for the race", async () => {
    const pages = mockWebsite((url) => url.pathname === "/start"
      ? Response.redirect("https://www.example.org/about")
      : new Response("<p>Hello</p>", { headers: { "content-type": "text/html; charset=utf-8" } }));
    await expect(probeWebsite(inputUrl)).resolves.toEqual({ ok: true, url: inputUrl });
    expect(pages.mock.calls.map(([url]) => url.href)).toEqual([inputUrl, "https://www.example.org/about"]);
  });

  it.each([[1, "169.254.169.254"], [28, "fd00::1"]] as const)("does not send HTTP requests to private address records (%s)", async (type, address) => {
    const pages = mockWebsite(() => new Response("private"), (_host, queryType) => queryType === type ? [address] : []);
    await expect(probeWebsite(inputUrl)).resolves.toMatchObject({ ok: false, status: 422 });
    expect(pages).not.toHaveBeenCalled();
  });

  it("revalidates a redirected domain before requesting the page", async () => {
    const pages = mockWebsite(() => Response.redirect("https://www.example.org/"), (hostname, type) =>
      type === 1 ? [hostname === "www.example.org" ? "192.168.1.1" : "93.184.216.34"] : []);
    await expect(probeWebsite(inputUrl)).resolves.toMatchObject({ ok: false, status: 422 });
    expect(pages).toHaveBeenCalledTimes(1);
  });

  it("rejects bot checks and webpages returning an error", async () => {
    mockWebsite(() => new Response("Challenge", { headers: { "cf-mitigated": "challenge" } }));
    await expect(probeWebsite(inputUrl)).resolves.toMatchObject({ ok: false, message: expect.stringContaining("blocks") });
    mockWebsite(() => new Response(null, { status: 404 }));
    await expect(probeWebsite(inputUrl)).resolves.toMatchObject({ ok: false, message: expect.stringContaining("HTTP 404") });
  });
});
