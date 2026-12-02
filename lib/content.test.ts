import { describe, expect, it } from "vitest";

import { DEFAULT_PROJECT_ID, projectById, projects } from "./content";
import { guideQuestions, projectGuideAnswer, projectGuides, projectGuideTabs } from "./project-guide";

describe("default project", () => {
  it("opens Pacific Horizon Therapy", () => {
    expect(projectById(DEFAULT_PROJECT_ID).id).toBe("pacific-horizon-therapy");
  });

  it("has a distinct four-tab guide for each published project", () => {
    for (const { id } of projects) {
      for (const tab of projectGuideTabs) expect(projectGuides[id][tab.id].details.length).toBeGreaterThan(0);
    }
    for (const tab of projectGuideTabs) {
      expect(new Set(projects.map(({ id }) => projectGuides[id][tab.id].title)).size).toBe(projects.length);
    }
  });

  it.each(projects)("resolves clicked and typed questions consistently for $name", ({ id }) => {
    for (const question of guideQuestions) {
      const clicked = projectGuideAnswer(id, question.label);
      const typed = projectGuideAnswer(id, question.label.toUpperCase().replace("?", ""));
      expect(clicked.topic).toBe(question.id);
      expect(typed).toEqual(clicked);
    }
    expect(projectGuideAnswer(id, "How do you test this?").details).toEqual(projectGuides[id].quality.details);
    expect(projectGuideAnswer(id, "Show me the data flow").details).toEqual(projectGuides[id].architecture.details);
  });

  it("does not give a demo sign-in answer for a public project", () => {
    for (const id of ["pacific-horizon-therapy", "hoc-v2"] as const) {
      const answer = projectGuideAnswer(id, "How do I try the demo?");
      expect(answer.tab).toBe("product");
      expect(JSON.stringify(answer)).not.toMatch(/shared sign-in|pre-filled/i);
    }
    expect(projectGuideAnswer("symply-health", "What is the forecast on Mars?").topic).toBeUndefined();
  });
});
