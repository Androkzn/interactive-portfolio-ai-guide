import type { ProjectId } from "./content";

export const projectGuideTabs = [
  { id: "product", label: "Product" },
  { id: "architecture", label: "Architecture" },
  { id: "quality", label: "Quality" },
  { id: "ai-workflow", label: "AI workflow" },
] as const;

export type ProjectGuideTab = (typeof projectGuideTabs)[number]["id"];

export type GuideSection = {
  title: string;
  summary: string;
  details: readonly (readonly [title: string, description: string])[];
  evidence?: string;
  link?: { label: string; href: string };
};

type ProjectGuide = Record<ProjectGuideTab, GuideSection> & { tradeOff: string };

export const projectGuides: Record<ProjectId, ProjectGuide> = {
  "pacific-horizon-therapy": {
    product: {
      title: "Find a service and a time to talk",
      summary: "A counselling practice website with online booking in English, Russian and Ukrainian.",
      details: [
        ["Explore the practice", "Visitors can review services, meet the therapist and read the consent information in their preferred language."],
        ["Book a consultation", "The public site shows available times and accepts bookings without an account. The portfolio preview opens the live site."],
      ],
    },
    architecture: {
      title: "The database prevents double bookings",
      summary: "Angular prerenders the public pages. Spring Boot serves the booking API, and PostgreSQL enforces the appointment rule even when requests arrive together.",
      details: [
        ["Choose a time", "Angular sends the selected appointment type and time to the Spring Boot API."],
        ["Check for overlap", "The API checks availability. A PostgreSQL constraint prevents overlapping appointments from being committed."],
        ["Return the result", "The API confirms the booking or tells the visitor that the slot was just taken. Kubernetes hosts the services, and Cloudflare Access protects the admin area."],
      ],
    },
    tradeOff: "Database-enforced availability protects bookings under concurrent requests. It also makes the overlap rule part of the PostgreSQL schema, so changes to appointment policies need migration and concurrency tests.",
    quality: {
      title: "Test the race for a single appointment",
      summary: "The booking service has a documented acceptance run covering unit, integration and API contract tests.",
      details: [
        ["Concurrent bookings", "BOOK-AC-12 repeats a race with 50 simultaneous requests 10 times. Each run expects one booking and 49 conflict responses."],
        ["Recorded acceptance run", "At revision 8c69edb, 292 unit tests and 293 integration tests passed. The contract suite passed 90 of 90 cases against the new service."],
      ],
      evidence: "Booking API acceptance record, revision 8c69edb, and BookingConcurrencyIT (BOOK-AC-12). These results cover the booking service.",
    },
    "ai-workflow": {
      title: "Give agents a testable booking contract",
      summary: "The booking API work used written requirements and numbered acceptance criteria to define each agent task.",
      details: [
        ["Define the task", "Each task names the acceptance criteria, the files it can touch and the command that verifies the result."],
        ["Review independently", "A fresh review context checked the implementation against the requirements and design. An isolated test run recorded the acceptance results."],
      ],
      evidence: "Booking API tasks T12–T14 and the project's specification-driven workflow.",
    },
  },
  "symply-budget": {
    product: {
      title: "Plan, track and review household finances",
      summary: "Symply Budget keeps the plan, actual spending and savings projections together so a household can see what changed and adjust its budget.",
      details: [
        ["Budget on the device", "Browse plans and record spending locally. Device sync is a separate operation."],
        ["Try the React Native app", "The embedded Expo Web preview uses a shared sign-in and sample financial records. The Ionic rebuild is a separate implementation."],
      ],
      link: { label: "Read the Ionic rebuild case study", href: "/work/ionic-vs-react-native/" },
    },
    architecture: {
      title: "Keep the ledger on the device",
      summary: "Local reads and writes keep the React Native app usable offline. The Cloudflare Worker handles identity and relays encrypted changes between enrolled devices.",
      details: [
        ["Record an expense", "The device saves the change and updates the local budget views."],
        ["Protect the data", "The SQLite store holds encrypted operation payloads and projection bodies. SQLite page encryption is a separate layer."],
        ["Sync enrolled devices", "The relay carries ciphertext. Receiving devices verify and apply the changes to their own ledger."],
      ],
      evidence: "SQLite local-first store and the Budget sync control plane.",
    },
    tradeOff: "Local storage keeps budgeting responsive and available offline. Device enrollment, key recovery and reconciling edits after reconnecting add work at the sync boundary.",
    quality: {
      title: "Check that offline changes converge",
      summary: "The native source includes tests for local budgeting behaviour and for devices reaching the same result after exchanging operations.",
      details: [
        ["Exercise the ledger", "The sync convergence suite checks how peers apply changes and resolve conflicting operations."],
        ["Review the migration separately", "The Ionic case study documents the acceptance contract shared with React Native and the evidence for the rebuilt client and API."],
      ],
      evidence: "Local-first sync convergence suite. The linked case study documents the Ionic verification scope.",
      link: { label: "See the rebuild acceptance cases", href: "/work/ionic-vs-react-native/#acceptance-cases" },
    },
    "ai-workflow": {
      title: "Reuse the specification on a new stack",
      summary: "The Ionic rebuild reused the existing product requirements, acceptance criteria and technical contracts.",
      details: [
        ["Bound the agent work", "Agents worked on the Ionic client and Spring Boot API in parallel, using the same product specification."],
        ["Verify product behaviour", "The shared acceptance checks covered behaviours users depend on, including offline budgeting and encrypted sync."],
      ],
      link: { label: "Read the specification-driven rebuild", href: "/work/ionic-vs-react-native/" },
    },
  },
  "symply-house": {
    product: {
      title: "See what needs attention around the home",
      summary: "Symply House brings tasks, renovation projects and floor plans into one place so household members can coordinate the next step.",
      details: [
        ["Plan and act", "Review upcoming tasks, open a project or find where the work belongs on a floor plan."],
        ["Explore a sample household", "The embedded Web preview uses a shared sign-in and sample household records. Changes in the preview stay in that browser tab."],
      ],
    },
    architecture: {
      title: "Save changes locally and sync the right household",
      summary: "Household members can work offline. The app saves operations on the device and exchanges updates with enrolled devices when a connection is available.",
      details: [
        ["Edit a task", "The device records the change in its local household ledger."],
        ["Schedule sync", "A local-write trigger groups nearby changes and schedules a sync for the property that was edited."],
        ["Apply the update", "An enrolled device receives and verifies the operation, then updates its view of the same household."],
      ],
      evidence: "House local ledger, automatic sync trigger and multi-member sync tests.",
    },
    tradeOff: "Saving immediately keeps the work available offline. Shared views can briefly differ, so sync needs to handle repeated delivery, edits from multiple devices and property changes.",
    quality: {
      title: "Check where an offline task lands",
      summary: "The test suites cover task persistence, automatic sync scheduling and applying operations in the correct household.",
      details: [
        ["Verify the trigger", "Tests cover batching nearby writes, keeping timers separate by property and stopping work after sign-out."],
        ["Verify the receiving device", "The multi-member suite checks that updates are applied to the intended household."],
      ],
      evidence: "House autoSync and multiMemberSync test suites. These checks describe automated coverage.",
    },
    "ai-workflow": {
      title: "Trace an edit that stayed on one phone",
      summary: "A task edit reached the local ledger, but the write itself did not schedule a sync. The regression is documented in the source tests.",
      details: [
        ["Trace the handoff", "Follow the edit from the local write to the property-specific sync scheduler."],
        ["Check the fix", "The regression tests cover batching, property isolation and the case where the session closes before the scheduled sync."],
      ],
      evidence: "House autoSync regression suite. The record confirms the engineering change and tests. Attribution of the fix is undocumented.",
    },
  },
  "hoc-v2": {
    product: {
      title: "Find your MP and follow Parliament",
      summary: "Enter a Canadian postal code to find your representative, then explore bills, votes and parliamentary activity with links to official records.",
      details: [
        ["Start with a postal code", "The public search works without an account. Location lookup is also available."],
        ["Follow the evidence", "Representative profiles link to official records. The dedicated Parliament, Bills and Following tabs use a separate sign-in flow."],
      ],
    },
    architecture: {
      title: "Keep public civic data open",
      summary: "The Web client reads civic data from the public API. A visitor can find and inspect their representative before deciding whether to sign in for the dedicated Parliament, Bills and Following views.",
      details: [
        ["Validate the search", "The client checks the Canadian postal code and submits the lookup."],
        ["Resolve the constituency", "The public API looks up the riding and returns the representative information used by the client."],
        ["Open the official record", "The app presents the result and offers official links for deeper inspection."],
      ],
      link: { label: "Browse the official House of Commons member directory", href: "https://www.ourcommons.ca/members/en" },
    },
    tradeOff: "Postal-code search is quick and limits the information the visitor needs to enter. Postal boundaries and upstream data can be ambiguous or stale, so the app handles lookup failures and links to the official record.",
    quality: {
      title: "Check the lookup, links and accessibility",
      summary: "The source includes targeted tests for postal-code handling, parliamentary data services, official URLs and contrast.",
      details: [
        ["Test the lookup", "Postal-code and location service tests exercise parsing and failure handling."],
        ["Check what visitors can verify", "Official URL tests cover link construction, and contrast tests check the colour tokens used by the interface."],
      ],
      evidence: "Postal-code and location service tests, official URL tests and accessibility contrast tests. The local audit found open translation, profile and test-selector failures.",
    },
    "ai-workflow": {
      title: "Generate summaries with a source readers can check",
      summary: "A scheduled pipeline gathers parliamentary material and uses a configurable model to produce plain-language summary points.",
      details: [
        ["Keep the source attached", "The pipeline stores the summary, its source URL and a confidence field. Readers can open the underlying parliamentary record."],
        ["Track what needs review", "The pipeline records provider failures and keeps eligible work for retry. Current summary accuracy needs a separate editorial check."],
      ],
      evidence: "Citizen Companion ETL worker and data pipeline. This describes how the product uses AI.",
      link: { label: "Browse the official House of Commons member directory", href: "https://www.ourcommons.ca/members/en" },
    },
  },
  "symply-health": {
    product: {
      title: "Track daily health and habits",
      summary: "Symply Health brings activity, nutrition and habit tracking together. On iOS, a native integration can read selected HealthKit records with permission.",
      details: [
        ["Choose what to import", "The HealthKit integration requests read access for selected data types. The app also supports manual entries."],
        ["Explore sample data", "The portfolio opens a browser preview with a shared sign-in. HealthKit import requires the native iOS app and is unavailable in the browser."],
      ],
    },
    architecture: {
      title: "Keep native imports and the web preview distinct",
      summary: "The iOS app imports selected HealthKit records incrementally. Current native build profiles enable the on-device ledger for supported data. The browser preview uses the Worker API.",
      details: [
        ["Import changed records", "The native module observes allowed HealthKit types and uses a saved anchor to fetch changes."],
        ["Write to the configured store", "When the local-first flag is on, the import writes to the on-device ledger. The API-backed path uses a cache and can queue supported changes for retry."],
        ["Open the browser preview", "The portfolio Web export disables the native ledger and reads sample records through the Worker API."],
      ],
      evidence: "HealthKit import sink, local-first feature flag, EAS profiles and Web export configuration. These describe build configuration, with installed-version rollout unverified.",
    },
    tradeOff: "Read-only import keeps the originating HealthKit record under the user's control. The app handles edits in its own store and must verify the native ledger and API-backed paths separately.",
    quality: {
      title: "Verify that escalation calls no model",
      summary: "A Coach service regression test checks that a message matching the escalation rules returns a predefined response and makes zero model-provider calls.",
      details: [
        ["Exercise the decision", "The test passes a matching message into the service with a test provider and asserts that the provider receives no calls."],
        ["Verify offline behaviour separately", "Repository tests cover the local outbox. The browser preview does not verify native HealthKit or two-device sync."],
      ],
      evidence: "Coach service and Health repository test suites. These checks describe automated coverage.",
    },
    "ai-workflow": {
      title: "Check for escalation before calling the model",
      summary: "The Coach uses a deterministic escalation check before the model path. When a message matches, the service returns a predefined response.",
      details: [
        ["Keep the decision in code", "The check applies explicit patterns. It covers the cases encoded in those rules, including checks to reduce false positives."],
        ["Keep the handoff measurable", "The regression test asserts that the escalation case sends zero requests to the model provider."],
      ],
      evidence: "Coach safety matcher and service regression test. This is the product's AI workflow. Attribution of the implementation is undocumented.",
    },
  },
};

export const guideQuestions = [
  { id: "architecture", label: "Why this architecture?" },
  { id: "trade-off", label: "What were the trade-offs?" },
  { id: "quality", label: "How did you test this?" },
  { id: "data-flow", label: "Show me the data flow" },
  { id: "ai-workflow", label: "How was AI used?" },
] as const;

type GuideQuestion = (typeof guideQuestions)[number]["id"] | "product";
export type GuideAnswer = {
  topic?: GuideQuestion;
  title: string;
  text: string;
  details?: GuideSection["details"];
  tab?: ProjectGuideTab;
  evidence?: string;
};

function questionTopic(question: string): GuideQuestion | undefined {
  const normalized = question.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const suggested = guideQuestions.find(({ label }) => label.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() === normalized);
  if (suggested) return suggested.id;
  if (/\b(trade offs?|tradeoffs?|compromises?)\b|компромисс/u.test(normalized)) return "trade-off";
  if (/\b(data flow|where.*(stored|go)|how.*(data|sync).*(moves?|works?|flow|sync))\b|поток данных/u.test(normalized)) return "data-flow";
  if (/\b(tests?|testing|quality|verification|verify|tested|validated|acceptance)\b|провер|тест/u.test(normalized)) return "quality";
  if (/\b(ai|agents?|models?|llm)\b|агент|(?:^| )ии(?: |$)/u.test(normalized)) return "ai-workflow";
  if (/\b(architecture|stack|built|implemented|database)\b|архитектур|стек/u.test(normalized)) return "architecture";
  if (/\b(product|demo|sign in|login|try|core flow)\b|демо|войти/u.test(normalized)) return "product";
}

export function projectGuideAnswer(projectId: ProjectId, question: string): GuideAnswer {
  const guide = projectGuides[projectId];
  const topic = questionTopic(question);
  if (!topic) return { title: "Choose a topic to explore", text: "This guide uses prepared answers. Try a suggested question about the architecture, trade-offs, tests, data flow or AI." };
  if (topic === "trade-off") return { topic, title: "What the design trades off", text: guide.tradeOff, tab: "architecture" };
  const tab = topic === "data-flow" ? "architecture" : topic;
  const section = guide[tab];
  return {
    topic,
    title: section.title,
    text: section.summary,
    details: topic === "architecture" ? undefined : section.details,
    tab,
    evidence: section.evidence,
  };
}
