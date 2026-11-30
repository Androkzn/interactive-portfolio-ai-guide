import { describe, expect, it } from "vitest";

import { DEFAULT_PROJECT_ID, projectById, screenInsightFor } from "./content";

describe("default project", () => {
  it("opens Pacific Horizon Therapy", () => {
    expect(projectById(DEFAULT_PROJECT_ID).id).toBe("pacific-horizon-therapy");
  });

  it("maps live app routes to one screen-level narrative", () => {
    const house = projectById("symply-house");
    const budget = projectById("symply-budget");
    const civic = projectById("hoc-v2");
    const health = projectById("symply-health");
    const pht = projectById("pacific-horizon-therapy");

    expect(screenInsightFor(house, "/projects").id).toBe("house-projects");
    expect(screenInsightFor(budget, "/spending").id).toBe("budget-spending");
    expect(screenInsightFor(civic, "/mp/30552").id).toBe("civic-mp-detail");
    expect(screenInsightFor(civic, "/login").id).toBe("civic-login");
    expect(screenInsightFor(health, "/coach").id).toBe("health-coach");
    expect(screenInsightFor(health, "/sync").id).toBe("health-outbox");
    expect(screenInsightFor(pht, "/").id).toBe("pht-home");
    expect(screenInsightFor(pht, "/ru/services").id).toBe("pht-i18n");
    expect(screenInsightFor(pht, "/book").id).toBe("pht-book");
    expect(screenInsightFor(pht, "/contact").id).toBe("pht-contact");
  });
});
