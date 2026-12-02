export const portfolioOrigin = "https://andreitekhtelev.dev";
export const analyticsMeasurementId = "G-5M6WLDKTE7";

type EventValue = string | number | boolean;
type EventParams = Record<string, EventValue>;

declare global {
  interface Window {
    gtag?: (command: "event", name: string, params: EventParams) => void;
  }
}

const pageFeatures = new Map([
  ["/", "home"],
  ["/lab/site-race", "performance_race"],
  ["/work/technical-challenge", "technical_challenge"],
  ["/work/ionic-vs-react-native", "stack_comparison"],
  ["/work/step-social-platform", "step_social_platform"],
  ["/work/step-ai-coach", "step_ai_coach"],
  ["/work/ai-assisted-plan-review", "ai_plan_review"],
]);

export const analyticsIdentifier = /^[a-z0-9][a-z0-9_-]{0,79}$/i;

export function portfolioPageFeature(path: string): string {
  return pageFeatures.get(path.replace(/\/$/, "") || "/") ?? "other_page";
}

export function portfolioAnalyticsEnabled(): boolean {
  return typeof window !== "undefined" && window.location.origin === portfolioOrigin;
}

export function trackPortfolioEvent(name: string, params: EventParams = {}): void {
  if (!portfolioAnalyticsEnabled() || !window.gtag || !/^[a-z][a-z0-9_]{0,39}$/.test(name)) return;

  // Custom dimensions carry app-owned identifiers and bounded measurements, never DOM copy or form values.
  const identifiers = Object.fromEntries(Object.entries(params).filter(([key, value]) =>
    /^[a-z][a-z0-9_]{0,39}$/.test(key) && (
      typeof value === "string" ? analyticsIdentifier.test(value) :
        typeof value === "number" ? Number.isFinite(value) : typeof value === "boolean"
    ),
  ));
  window.gtag("event", name, {
    feature: portfolioPageFeature(window.location.pathname),
    ...identifiers,
    send_to: analyticsMeasurementId,
  });
}
