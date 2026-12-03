# Fresh model/mobile benchmark — 2026-12-03

Completed **10/10 valid three-lane races**, 30 lane measurements. Original UI results and runner scripts were not modified.

| Build | Previous LCP (2026-12-01) | Fresh median LCP | Censored |
|---|---:|---:|---:|
| astro | > 10.000 s | > 10.000 s | 10/10 |
| astro-optimized | 1.168 s | 0.990 s | 0/10 |
| next | 0.716 s | 0.658 s | 0/10 |

LCP winner: **next** (previously next); existing draw rule: gap must exceed both 250 ms and 10% of the slower result.

Method v4 / site-race/3; first-page cap 10,000 ms. Chrome, mobile Safari User-Agent, 390×844 DPR 2; 150 ms latency, 1.6 Mbps down / 0.75 Mbps up, CPU ×4. Fresh browser context with cache off; separate unthrottled warm-up for every lane; simultaneous timed starts. All 30 warm-ups completed. Built-in lane rotation retained.

Live SSE confirms protocol, cap, profile label (CPU), download/latency, lane URLs, completed warm-ups and final method tags. DPR/upload/cache/User-Agent are verified against the saved source configuration; the public API does not expose those settings individually.

Live report metadata matched 10/10 reports. Worker version(s): fe4f50a1-c4ff-4c66-bf72-15ba1c5a0728. Minimum request gap: 54.003 s (limit: 2/minute).

Raw: /Users/andreitekhtelev/Desktop/my-personal-portfolio/output/site-race/2026-12-03-refresh
Aggregate: /Users/andreitekhtelev/Desktop/my-personal-portfolio/output/site-race/2026-12-03-refresh-results.json
Detailed summary: /Users/andreitekhtelev/Desktop/my-personal-portfolio/output/site-race/2026-12-03-refresh-summary.json
Protocol evidence: /Users/andreitekhtelev/Desktop/my-personal-portfolio/output/site-race/2026-12-03-refresh/evidence

Censored LCP is a lower bound, never a measured 10-second finish. This is a fresh sample of the same builds, not evidence of a new optimization.
