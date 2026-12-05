# Fresh full benchmark

60 valid three-lane races; 10 per page/profile cell. Protocol site-race/3, method v4, every cap 10 seconds.

| Cell | Original LCP | Optimized Astro LCP | Next.js LCP |
|---|---:|---:|---:|
| model/mobile | > 10.000 s | 0.990 s | 0.658 s |
| home/mobile | > 10.000 s | 1.118 s | 0.926 s |
| catalogue/mobile | 2.394 s | 1.180 s | 0.772 s |
| model/desktop | 0.336 s | 0.240 s | 0.232 s |
| home/desktop | 0.296 s | 0.278 s | 0.228 s |
| catalogue/desktop | 0.266 s | 0.236 s | 0.214 s |

All metric comparisons (including load, TBT, transfer/full-page bytes, images, scripts, repeat visits and navigation) and per-run report IDs: /Users/andreitekhtelev/Desktop/my-personal-portfolio/output/site-race/2026-12-03-refresh-all-comparison.json

Candidate dataset: /Users/andreitekhtelev/Desktop/my-personal-portfolio/output/site-race/2026-12-03-refresh-all-results.json

Application data replacement and deployment remain held for coordination with the main UI work. No Worker or UI files were changed.
