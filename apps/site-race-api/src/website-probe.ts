import { normalizeRaceUrl } from "./url-guard";

const DNS_RESOLVER = "https://cloudflare-dns.com/dns-query";
const ADDRESS_TYPES = [1, 28] as const;
const PROBE_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 5;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

type AddressType = (typeof ADDRESS_TYPES)[number];
type ProbeResult = { ok: true; url: string } | { ok: false; status: number; message: string };

function isPublicAddress(type: AddressType, address: string): boolean {
  if (type === 28) {
    const [network, subnet = ""] = address.toLowerCase().split(":");
    return /^[23][0-9a-f]{3}$/.test(network) && network !== "2002" && network !== "3fff"
      && !(network === "2001" && (parseInt(subnet || "0", 16) < 0x200 || parseInt(subnet, 16) === 0xdb8));
  }

  if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(address)) return false;
  const [a, b, c, d] = address.split(".").map(Number);
  return Math.max(a, b, c, d) <= 255 && a > 0 && a < 224
    && a !== 10 && a !== 127
    && !(a === 100 && b >= 64 && b <= 127)
    && !(a === 169 && b === 254)
    && !(a === 172 && b >= 16 && b <= 31)
    && !(a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99)))
    && !(a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100)))
    && !(a === 203 && b === 0 && c === 113);
}

async function lookupAddresses(hostname: string, type: AddressType, signal: AbortSignal): Promise<string[]> {
  const query = new URL(DNS_RESOLVER);
  query.search = new URLSearchParams({ name: hostname, type: String(type) }).toString();
  const response = await fetch(query, { headers: { accept: "application/dns-json" }, redirect: "manual", signal });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error("DNS lookup unavailable");
  }
  const data = await response.json<{ Status: number; Answer?: { type: number; data: string }[] }>();
  if (data.Status === 3) return [];
  if (data.Status !== 0) throw new Error("DNS lookup failed");
  return (data.Answer ?? []).filter((record) => record.type === type).map((record) => record.data);
}

async function resolvesPublicly(hostname: string, signal: AbortSignal): Promise<boolean> {
  const addresses = await Promise.all(ADDRESS_TYPES.map((type) => lookupAddresses(hostname, type, signal)));
  return addresses.some((records) => records.length > 0)
    && addresses.every((records, index) => records.every((record) => isPublicAddress(ADDRESS_TYPES[index], record)));
}

/** Checks a public web page without starting a browser or keeping the page contents. */
export async function probeWebsite(normalizedUrl: string): Promise<ProbeResult> {
  const signal = AbortSignal.timeout(PROBE_TIMEOUT_MS);
  const checkedHosts = new Set<string>();
  let target = new URL(normalizedUrl);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (!checkedHosts.has(target.hostname)) {
        if (!(await resolvesPublicly(target.hostname, signal))) {
          return { ok: false, status: 422, message: "That address does not resolve to a public website." };
        }
        checkedHosts.add(target.hostname);
      }

      // Each redirect has to pass the same public address checks before any request goes there.
      const response = await fetch(target, { headers: { accept: "text/html,application/xhtml+xml" }, redirect: "manual", signal });
      await response.body?.cancel().catch(() => {});
      if (REDIRECTS.has(response.status)) {
        const location = response.headers.get("location");
        if (!location || hop === MAX_REDIRECTS) {
          return { ok: false, status: 422, message: "The website did not finish redirecting. Try its final address." };
        }
        const next = normalizeRaceUrl(new URL(location, target).href);
        if (!next.ok) return { ok: false, status: 422, message: "The website redirects to an address that cannot be checked." };
        target = new URL(next.url);
        continue;
      }

      if (response.headers.get("cf-mitigated") === "challenge" || response.status === 401 || response.status === 403) {
        return { ok: false, status: 422, message: "That page blocks this check. Try a public page that opens without signing in." };
      }
      if (!response.ok) return { ok: false, status: 422, message: `The page could not be opened (HTTP ${response.status}). Check the address and try again.` };

      const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
      if (response.status === 204 || response.status === 205 || (contentType && contentType !== "text/html" && contentType !== "application/xhtml+xml")) {
        return { ok: false, status: 422, message: "Enter a web page address instead of a file or an API." };
      }
      return { ok: true, url: normalizedUrl };
    }
  } catch {
    return signal.aborted
      ? { ok: false, status: 504, message: "The website took too long to respond. Try again." }
      : { ok: false, status: 502, message: "The website could not be reached from the race service. Check the address and try again." };
  }
  return { ok: false, status: 422, message: "The website did not finish redirecting. Try its final address." };
}
