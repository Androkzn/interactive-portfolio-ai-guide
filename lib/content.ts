export type DevicePreview = "iphone" | "ipad" | "android" | "desktop";

export type ProjectId =
  | "pacific-horizon-therapy"
  | "symply-budget"
  | "symply-house"
  | "hoc-v2"
  | "symply-health";

export type Project = {
  id: ProjectId;
  name: string;
  summary: string;
  webPreviewUrl: string;
};

export const projects: Project[] = [
  {
    id: "pacific-horizon-therapy",
    name: "Pacific Horizon Therapy",
    summary: "A counselling practice website with online booking in English, Russian and Ukrainian.",
    // Load the live release without an older Angular service worker serving the preview shell.
    webPreviewUrl: "https://pht-demo.andreitekhtelev.dev/?ngsw-bypass=true&portfolioRelease=210d544",
  },
  {
    id: "symply-budget",
    name: "Symply Budget",
    summary: "An offline-first budgeting app for planning, tracking spending and reviewing savings.",
    webPreviewUrl: "https://symply-budget-web-portfolio.pages.dev/?portfolioDemo=1",
  },
  {
    id: "symply-house",
    name: "Symply House",
    summary: "A shared workspace for household tasks, renovation projects and floor plans.",
    webPreviewUrl: "https://symply-house-web-portfolio.pages.dev/?portfolioDemo=1",
  },
  {
    id: "hoc-v2",
    name: "House of Commons Citizen Companion",
    summary: "A civic app that helps Canadians find their MP and explore bills, votes and parliamentary activity.",
    webPreviewUrl: "https://hoc-v2-web.pages.dev/",
  },
  {
    id: "symply-health",
    name: "Symply Health",
    summary: "A health and habits tracker with read-only HealthKit import on iOS and offline support for selected edits.",
    webPreviewUrl: "https://symply-health-web-portfolio.pages.dev/?portfolioDemo=1",
  },
];

export const DEFAULT_PROJECT_ID: ProjectId = "pacific-horizon-therapy";

export function projectById(id: string): Project {
  return projects.find((project) => project.id === id) ?? projects[0];
}
