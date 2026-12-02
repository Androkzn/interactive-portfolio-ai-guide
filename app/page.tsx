"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ComponentType } from "react";
import { ArrowDown, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, Bot, Braces, Check, ClipboardCheck, Code2, CornerDownLeft, DatabaseZap, FileCheck2, Layers3, LayoutDashboard, LockKeyhole, Mail, MonitorCog, Moon, Phone, Play, RotateCcw, SearchCheck, Send, ShieldCheck, Smartphone, Sparkles, Sun, TabletSmartphone, WandSparkles, Watch } from "lucide-react";
import { DEFAULT_PROJECT_ID, DevicePreview, Project, ScreenInsight, projectById, projects, screenInsightFor } from "@/lib/content";
import { acceptsPreviewMessage, createPortfolioSessionId, deviceWidths, portfolioDemoMessageFor } from "@/lib/preview";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { DeviceStatusBar } from "@/components/device-preview/device-status-bar";
import { HeroExplore } from "@/components/hero/hero-explore";
import { EngineeringWorkSection } from "@/components/engineering-work/engineering-work-section";
import { PerformanceLabTeaser } from "@/components/site-race/performance-lab-teaser";
import { StackCompareTeaser } from "@/components/stack-compare/stack-compare-teaser";
import { ChallengeTeaser } from "@/components/technical-challenge/challenge-teaser";
import { contactUrl, emailUrl, githubUrl, phoneUrl, recommendationsUrl } from "@/lib/site-links";

const nearby = new Map<string, Promise<void>>();
/** One promise per section id: settles once the element is within `margin` of the screen, or at once where that can't be watched. */
function whenNear(id: string, margin = "300px 0px"): Promise<void> {
  let near = nearby.get(id);
  if (near) return near;
  const element = typeof IntersectionObserver === "undefined" ? null : document.getElementById(id);
  near = element ? new Promise<void>(resolve => {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      resolve();
    }, { rootMargin: margin });
    observer.observe(element);
  }) : Promise.resolve();
  nearby.set(id, near);
  return near;
}

/**
 * The three heaviest sections sit below the first screen. They are prerendered in place, as before; in the
 * browser each first stays that prerendered HTML, not hydrated, and is rendered for real only as it comes
 * within 300 px of the screen. Hydrating all three at start-up was most of the page's blocking time, and
 * their loops stay paused until then (see PauseOffscreen).
 *
 * How: an element with dangerouslySetInnerHTML has no children for React to hydrate, and React leaves the
 * prerendered ones it finds in it alone; when `near` flips, React clears them and renders the section in
 * one commit. No Suspense boundary: React's server renderer moves a boundary bigger than 12.8 KB to the
 * end of the HTML, so on a fast desktop the page painted without these sections and then jumped.
 * The wrapper is display: contents (no box), and memo keeps Home's re-renders (on every scroll) out.
 */
const NearSection = memo(function NearSection({ id, section: Section }: { id: string; section: ComponentType }) {
  const [near, setNear] = useState(() => typeof window === "undefined");
  useEffect(() => {
    if (near) return;
    let mounted = true;
    void whenNear(id).then(() => { if (mounted) setNear(true); });
    return () => { mounted = false; };
  }, [id, near]);
  return near
    ? <div style={{ display: "contents" }}><Section /></div>
    : <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: "" }} suppressHydrationWarning />;
});

type Message = { id: number; role: "guide" | "visitor"; text: string; animate?: boolean };
type Theme = "light" | "dark";
/**
 * What the portfolio has actually observed about the embedded app. Only
 * "confirmed" means the app itself acknowledged the demo hand-off — the visitor
 * is never told a demo is ready on the strength of a button press or a project
 * id alone.
 */
type PreviewState = "idle" | "loading" | "loaded" | "confirmed";
const previewStateCopy: Record<PreviewState, string> = {
  idle: "Preparing the demo session…",
  loading: "Loading the live app…",
  loaded: "App loaded. Waiting for it to confirm the demo login is filled in.",
  confirmed: "The app confirmed the demo login is filled in. Tap Sign In in the app.",
};
// Web is not one of these: it is not an embedded frame but a link that opens
// the real app in a new tab, so it sits with the tools on the right.
const devices: DevicePreview[] = ["iphone", "ipad", "android"];
const deviceNames = { iphone: "iPhone", ipad: "iPad", android: "Android", desktop: "Web" };
type LinkedInReview = {
  id: string;
  name: string;
  role: string;
  relationship: string;
  date: string;
  quote: string;
  excerpt: string;
  href: string;
  photo: string;
};

const linkedInReviews: LinkedInReview[] = [
  {
    id: "kentaro-kojima",
    name: "Kentaro Kojima",
    role: "Full-Stack Developer | Next.js, Go, AWS",
    relationship: "Worked with Andrei on the same team",
    date: "September 12, 2026",
    quote: "I worked with Andrei on the same software engineering team at step.co. He has a remarkably proactive, self-driven approach: he would quickly prototype AI-powered features, propose them to the team, and ship several of them into the product. His expertise is unusually broad, spanning mobile and web, front end to back end and infrastructure, and whatever design or debugging challenge came up, he was always collaborative and offered the kind of support that actually moved us toward a solution. In a fast-changing, demanding environment, Andrei is a model of how an engineer should operate, and I would gladly work with him again.",
    excerpt: "He has a remarkably proactive, self-driven approach: he would quickly prototype AI-powered features, propose them to the team, and ship several of them into the product.",
    href: "https://www.linkedin.com/in/kentaro-kojima/",
    photo: "/images/linkedin-reviews/kentaro-kojima.jpg",
  },
  {
    id: "irene-zhu",
    name: "Irene Zhu",
    role: "Marketing & Business Development Leader | Global Brands, Consumer Growth & Partnerships | Digital, AI & Performance Marketing",
    relationship: "Worked with Andrei on the same team",
    date: "September 11, 2026",
    quote: "I had the pleasure of working with Andrei at Step, and he was always someone I could count on. He is incredibly detail-oriented, efficient, creative, and thoughtful in the way he approaches his work. From a cross-functional perspective, I especially appreciated his strong work ethic, responsiveness, and ability to turn ideas into solutions quickly while still paying close attention to the details. He is also a great team player and very easy to work with. Andrei would be a great choice to any team looking for a talented, dependable, and highly capable engineer.",
    excerpt: "He is incredibly detail-oriented, efficient, creative, and thoughtful in the way he approaches his work.",
    href: "https://www.linkedin.com/in/irene-zhu-78427919/",
    photo: "/images/linkedin-reviews/irene-zhu.jpg",
  },
  {
    id: "andrei-chernykh",
    name: "Andrei Chernykh",
    role: "Senior Software Engineer",
    relationship: "Was Andrei’s mentor",
    date: "September 10, 2026",
    quote: "Andrei and I are friends, and I've mentored him occasionally during his professional journey. What I appreciate most is that he takes feedback seriously without taking it personally. He's got the range (backend, frontend web, iOS, AI) and the work ethic. Hard-working, curious, and a great person to have around. Any team would be lucky to have him.",
    excerpt: "What I appreciate most is that he takes feedback seriously without taking it personally.",
    href: "https://www.linkedin.com/in/andreichernykh/",
    photo: "/images/linkedin-reviews/andrei-chernykh.jpg",
  },
  {
    id: "olena-tomanova",
    name: "Olena Tomanova",
    role: "Software QA Lead. Scrum Master.",
    relationship: "Worked with Andrei on the same team",
    date: "September 10, 2026",
    quote: "Andrei consistently delivered exceptional work as a Software Developer during our time at Fortify. He has a rare talent for turning complex requirements into clean, scalable, and reliable code. While working on 'Brij - The Social FastPass,' Andrei took complete ownership of the architecture, anticipated bottlenecks, and ensured seamless integration across teams. He is not only technically brilliant but also a fantastic communicator and a great team player. I highly recommend Andrei for any future development role or technical challenge.",
    excerpt: "He has a rare talent for turning complex requirements into clean, scalable, and reliable code.",
    href: "https://www.linkedin.com/in/olenatomanova/",
    photo: "/images/linkedin-reviews/olena-tomanova.jpg",
  },
  {
    id: "tandin-wangchen",
    name: "Tandin Wangchen",
    role: "Full-Stack Software Engineer | React, Node.js, TypeScript, AWS/Azure | Building scalable web apps & AI-integrated tools",
    relationship: "Worked with Andrei but on different teams",
    date: "September 9, 2026",
    quote: "I highly recommend Andrei. He was kind, approachable, and always supportive. He helped me a lot while I was learning Swift, especially with Xcode and AWS architecture, and explained things in a clear, practical way. He is someone who makes the team environment better while also being technically knowledgeable and genuinely helpful.",
    excerpt: "He helped me a lot while I was learning Swift, especially with Xcode and AWS architecture, and explained things in a clear, practical way.",
    href: "https://www.linkedin.com/in/tandinwangchen/",
    photo: "/images/linkedin-reviews/tandin-wangchen.jpg",
  },
];
const deviceFrameAssets: Partial<Record<DevicePreview, { src: string; model: string }>> = {
  iphone: { src: "/images/device-frames/iphone-16-pro-black-titanium.webp", model: "iPhone 16 Pro Max" },
  ipad: { src: "/images/device-frames/ipad-pro-11-space-gray.webp", model: "iPad Pro 11-inch" },
  android: { src: "/images/device-frames/pixel-7-pro-obsidian.webp", model: "Google Pixel 7 Pro" },
};
const preferredMaleVoiceNames = [
  "microsoft ryan online (natural)",
  "microsoft liam online (natural)",
  "microsoft guy online (natural)",
  "microsoft andrew online (natural)",
  "microsoft brian online (natural)",
  "google uk english male",
  "google us english",
  "alex",
  "daniel",
  "fred",
  "tom",
  "microsoft david",
  "microsoft mark",
  "arthur",
  "oliver",
  "james",
  "thomas",
  "eddy",
];
const maleVoiceHints = ["alex", "daniel", "fred", "tom", "david", "mark", "guy", "ryan", "liam", "brian", "andrew", "arthur", "oliver", "james", "thomas", "eddy", "male", "man"];
const femaleVoiceHints = ["samantha", "karen", "victoria", "susan", "hazel", "moira", "fiona", "zira", "aria", "jenny", "sara", "ava", "salli", "joanna", "ivy", "kimberly", "kendra", "nicole", "tessa", "allison", "emily", "libby", "serena", "kate", "catherine", "amelie", "marie", "monica", "paulina", "luciana", "helena", "anna", "emma", "olivia", "sophie", "yuna"];

function selectBestMaleVoice(voices: SpeechSynthesisVoice[]) {
  const isEnglish = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().startsWith("en");
  const isFemale = (voice: SpeechSynthesisVoice) => {
    const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    return femaleVoiceHints.some(hint => name.includes(hint));
  };
  const isLikelyMale = (voice: SpeechSynthesisVoice) => {
    const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
    return preferredMaleVoiceNames.some(preferred => name.includes(preferred)) || maleVoiceHints.some(hint => name.includes(hint));
  };
  const candidates = voices.filter(voice => !isFemale(voice) && isLikelyMale(voice) && isEnglish(voice));
  const fallbackCandidates = voices.filter(voice => !isFemale(voice) && isEnglish(voice));
  const pool = candidates.length > 0 ? candidates : fallbackCandidates.length > 0 ? fallbackCandidates : voices;
  if (pool.length === 0) return undefined;
  return [...pool].sort((left, right) => {
    const score = (voice: SpeechSynthesisVoice) => {
      const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
      const preference = preferredMaleVoiceNames.findIndex(preferred => name.includes(preferred));
      const language = voice.lang.toLowerCase();
      return (preference >= 0 ? 1000 - preference * 25 : 0)
        + (name.includes("natural") || name.includes("neural") ? 220 : 0)
        + (name.includes("enhanced") || name.includes("premium") ? 180 : 0)
        + (voice.localService ? 0 : 80)
        + (language === "en-ca" ? 60 : language === "en-us" ? 50 : language === "en-gb" ? 40 : 20);
    };
    return score(right) - score(left);
  })[0];
}

const projectLogoSources: Record<Project["id"], string> = {
  "symply-house": "/images/apps/symply-house.webp",
  "hoc-v2": "/images/apps/house-of-commons-main.webp",
  "symply-health": "/images/apps/symply-health.webp",
  "symply-budget": "/images/apps/symply-budget.webp",
  "pacific-horizon-therapy": "/images/apps/pacific-horizon-therapy.webp",
};

/** Projects whose live preview opens on a public page rather than a sign-in screen. */
const publicStartProjects = new Set(["hoc-v2", "pacific-horizon-therapy"]);
const startPathFor = (id: string) => (publicStartProjects.has(id) ? "/" : "/login");

function BrandLogo({ brand }: { brand: "github" | "linkedin" }) {
  return <img className={`brand-logo brand-logo-${brand}`} src={`/images/brand/${brand}.svg`} alt="" aria-hidden="true" />;
}

function ProjectLogo({ id }: { id: Project["id"] }) {
  return <img className={`project-logo project-logo-${id}`} src={projectLogoSources[id]} alt="" aria-hidden="true" />;
}

function PreviewDeviceIcon({ device }: { device: DevicePreview }) {
  const icon = device === "iphone" ? <Smartphone size={16} strokeWidth={2.1} />
    : device === "ipad" ? <TabletSmartphone size={16} strokeWidth={2.1} />
      : device === "android" ? <Bot size={16} strokeWidth={2.1} />
        : <MonitorCog size={16} strokeWidth={2.1} />;
  return <span className={`preview-device-icon preview-device-icon-${device}`} aria-hidden="true"><span className="preview-device-icon-glow" />{icon}</span>;
}

type ProjectSurface = "app" | "widget" | "watch";

const projectNativeSurfaces: Partial<Record<Project["id"], Exclude<ProjectSurface, "app">[]>> = {
  "symply-budget": ["widget"],
  "symply-house": ["widget", "watch"],
  "symply-health": ["widget", "watch"],
};

const nativeWidgetPreviewAssets: Partial<Record<Project["id"], Record<Theme, string>>> = {
  "symply-budget": {
    light: "/images/native-previews/symply-budget-widgets.png",
    dark: "/images/native-previews/symply-budget-widgets-dark.png",
  },
  "symply-house": {
    light: "/images/native-previews/symply-house-widgets.png",
    dark: "/images/native-previews/symply-house-widgets-dark.png",
  },
  "symply-health": {
    light: "/images/native-previews/symply-health-widgets.png",
    dark: "/images/native-previews/symply-health-widgets-dark.png",
  },
};

const nativeWatchPreviewAssets: Partial<Record<Project["id"], string>> = {
  "symply-house": "/images/native-previews/symply-house-watch.png",
  "symply-health": "/images/native-previews/symply-health-watch.png",
};

function NativeSurfacePreview({ project, surface, theme }: { project: Project; surface: Exclude<ProjectSurface, "app">; theme: Theme }) {
  const src = surface === "widget" ? nativeWidgetPreviewAssets[project.id]?.[theme] : nativeWatchPreviewAssets[project.id];
  if (!src) return null;
  if (surface === "widget") {
    const frameAsset = deviceFrameAssets.iphone!;
    return <div className={`native-surface-stage native-surface-${project.id}`}>
      <div className={`device-shell device-shell-iphone device-theme-${theme} native-widget-device`} style={{ width: deviceWidths.iphone }}>
        <div className="device-live-screen native-widget-live-screen">
          <img className="native-widget-screen" src={src} alt={`${project.name} WidgetKit layouts running in the Apple simulator`} />
        </div>
        <img loading="lazy" decoding="async" className="device-frame-art" src={frameAsset.src} alt="" aria-hidden="true" draggable="false" />
        <span className="sr-only">Previewed in a {frameAsset.model} frame.</span>
      </div>
    </div>;
  }
  return <div className={`native-surface-stage native-surface-${project.id}`}>
    <div className="native-watch-device" aria-label={`${project.name} on Apple Watch`}>
      <div className="native-watch-screen" tabIndex={0} title="Tap, swipe or use the wheel to scroll" onPointerDown={event => event.currentTarget.focus()}>
        <div className="native-watch-scroll-content">
          <img className="native-surface-capture native-surface-capture-watch" src={src} alt={`${project.name} watchOS app running in the Apple simulator`} />
          {project.id === "symply-health" ? <div className="native-watch-continuation native-watch-continuation-health" aria-label="More health details">
            <span className="native-watch-section-label">DAILY GOALS</span>
            <div><strong>8,240</strong><span>of 10,000 steps</span></div>
            <div><strong>1.2L</strong><span>of 2.0L water</span></div>
            <p>Next reminder <b>Drink water · 2:30 PM</b></p>
          </div> : <div className="native-watch-continuation native-watch-continuation-house" aria-label="More briefing details">
            <span className="native-watch-section-label">TODAY</span>
            <div><i aria-hidden="true" />Replace furnace filter</div>
            <div><i aria-hidden="true" />Review heating inspection</div>
            <div><i aria-hidden="true" />Confirm contractor visit</div>
          </div>}
        </div>
      </div>
      <img className="native-watch-frame-art" src="/images/device-frames/apple-watch-black-sport-band.png" alt="" aria-hidden="true" draggable="false" />
      <span className="sr-only">Previewed in a full Apple Watch frame with a black Sport Band.</span>
    </div>
    <div className="native-surface-note"><strong>Implemented watchOS companion</strong><span>Captured from the native Apple simulator</span></div>
  </div>;
}

function makeGuideReply(question: string, project: Project, pathname: string) {
  const lower = question.toLowerCase();
  const insight = screenInsightFor(project, pathname);
  if (lower.includes("personally") || lower.includes("own") || lower.includes("вклад")) {
    return `**What I can substantiate**\n\nThe public manifest for ${project.name} does not yet specify personal contribution. I won’t invent one.\n\n- Explore the deployed Web application.\n- Inspect the linked source repository.\n- Treat ownership and impact claims as pending evidence.`;
  }
  if (lower.includes("hard") || lower.includes("challenge") || lower.includes("сложн")) {
    return `**${insight.challenge.title}**\n\n${insight.challenge.body}\n\nThis is the screen-level challenge documented from the source trace below.`;
  }
  if (lower.includes("solution") || lower.includes("decision") || lower.includes("реш") || lower.includes("trade-off") || lower.includes("tradeoff")) {
    return `**${insight.solution.title}**\n\n${insight.solution.body}\n\n**Decision:** ${insight.decision.body}`;
  }
  if (lower.includes("built") || lower.includes("implement") || lower.includes("tech") || lower.includes("stack") || lower.includes("как сдел")) {
    return `**Implementation on ${insight.route}**\n\n${insight.implementation}\n\n**Trace:** ${insight.sourceTrace}\n\n**Stack:** ${insight.stack.join(" · ")}.`;
  }
  if (lower.includes("ai") || lower.includes("verify") || lower.includes("провер")) {
    return "**AI assists; evidence decides.**\n\n- Prepared answers stay within the approved project material.\n- The apps run independently of this guide.\n- Unsupported contribution or impact claims stay unpublished.\n\nThis panel uses curated responses, not a live model. Explore the architecture below for the intended contract.";
  }
  if (lower.includes("show") || lower.includes("flow") || lower.includes("покаж")) {
    return `**Try ${project.name}**\n\n- The app opens on its own login screen with a shared demo account pre-filled.\n- Signing in is a real login against the product's production API — you tap Sign In yourself.\n- The content you then browse is synthetic and kept only in this browser tab.\n\nThe demo account is shared, and its credentials ship in the app's own public build — so treat it as a public account, not a private one.`;
  }
  return `**${insight.title}**\n\n${insight.summary}\n\nAsk about the challenge, decision or implementation for this screen. I’ll keep the answer tied to the source trace and call out anything that still needs verification.`;
}

type LiveGuideAction = { label: string; answer: string };
type LiveGuideContext = {
  key: string;
  label: string;
  title: string;
  body: string;
  actions: LiveGuideAction[];
  insight: ScreenInsight;
};

function guideContextFor(project: Project, pathname: string): LiveGuideContext {
  const insight = screenInsightFor(project, pathname);
  const context = (actions: LiveGuideAction[]): LiveGuideContext => ({
    key: `${project.id}:${insight.id}`,
    label: insight.label,
    title: insight.title,
    body: insight.summary,
    actions,
    insight,
  });
  return context([
    { label: "Why this architecture?", answer: `**${insight.decision.title}**\n\n${insight.decision.body}\n\nThe Architecture view maps that decision to the system boundary.` },
    { label: "What were the trade-offs?", answer: `**${insight.challenge.title}**\n\n${insight.challenge.body}\n\n**Decision:** ${insight.decision.body}` },
    // Answer from this project's own approved evidence entries rather than one
    // generic paragraph reused for every project.
    { label: "How did you test this?", answer: `**What can actually be checked for ${project.name}**\n\n${project.evidence.map(item => `- ${item.label}: ${item.detail}`).join("\n")}\n\nThe Quality view shows the verification path. Where the public source does not yet prove a project-specific test claim, that claim stays unpublished.` },
    { label: "Show me the data flow", answer: `**${insight.solution.title}**\n\n${insight.implementation}\n\nOpen the Architecture view for the end-to-end flow and system boundaries.` },
  ]);
}

function FormattedText({ text }: { text: string }) {
  return <>{text.split("\n\n").map((block, i) => {
    if (block.startsWith("- ")) return <ul key={i}>{block.split("\n").map((line, j) => <li key={j}>{line.replace(/^- /, "")}</li>)}</ul>;
    if (block.startsWith("**") && block.endsWith("**")) return <p key={i}><strong>{block.slice(2, -2)}</strong></p>;
    return <p key={i}>{block}</p>;
  })}</>;
}

function GuideReply({ message }: { message: Message }) {
  const [visible, setVisible] = useState(message.animate ? 0 : message.text.length);
  useEffect(() => {
    if (!message.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(message.text.length);
      return;
    }
    const increment = Math.max(4, Math.ceil(message.text.length / 45));
    const timer = window.setInterval(() => setVisible(value => {
      if (value + increment >= message.text.length) window.clearInterval(timer);
      return Math.min(value + increment, message.text.length);
    }), 24);
    return () => window.clearInterval(timer);
  }, [message]);
  const done = visible >= message.text.length;
  return <div className="reply-body">
    <div aria-hidden={!done}><FormattedText text={message.text.slice(0, visible)} /></div>
    {!done && <span className="typing-indicator" role="status" aria-label="Revealing prepared answer"><i /><i /><i /></span>}
    <span className="sr-only" role="status">{done && message.animate ? message.text.replaceAll("**", "") : ""}</span>
  </div>;
}

type ProjectGuideMode = "product" | "architecture" | "quality" | "ai-workflow";

const projectGuideModes: { id: ProjectGuideMode; label: string }[] = [
  { id: "product", label: "Product" },
  { id: "architecture", label: "Architecture" },
  { id: "quality", label: "Quality" },
  { id: "ai-workflow", label: "AI workflow" },
];

function guideModeForQuestion(question: string): ProjectGuideMode {
  const lower = question.toLowerCase();
  if (lower.includes("test") || lower.includes("quality") || lower.includes("verify") || lower.includes("validation")) return "quality";
  if (lower.includes("ai workflow") || lower.includes("ai-assisted") || lower.includes("agent")) return "ai-workflow";
  if (lower.includes("architecture") || lower.includes("data flow") || lower.includes("sync") || lower.includes("trade-off") || lower.includes("tradeoff")) return "architecture";
  return "product";
}

function guideModeContentFor(project: Project, mode: Exclude<ProjectGuideMode, "product">) {
  if (mode === "architecture") {
    if (project.id === "symply-house") {
      return { kicker: "System boundary", title: "Offline-first state with controlled sync", summary: "The device stays useful first; the backend remains an explicit identity, sync and recovery boundary.", steps: ["React Native surfaces", "Local household store", "Queued mutations", "Sync and API boundary", "Account-scoped recovery"] };
    }
    if (project.id === "symply-budget") {
      return { kicker: "System boundary", title: "A local ledger with a narrow backend", summary: "Budget decisions happen locally while authentication, encrypted sync and recovery stay deliberately bounded.", steps: ["Local ledger", "Typed projections", "Budget workflows", "Worker sync boundary", "Recovery and identity"] };
    }
    if (project.id === "symply-health") {
      return { kicker: "System boundary", title: "Read-only import, device-side state", summary: "Health data is imported read-only in the background; the working state stays on the device and the safety checks sit ahead of the model, not inside it.", steps: ["Native read-only import", "Device-side store", "Write outbox", "Worker and data boundary", "Safety check before the model"] };
    }
    if (project.id === "pacific-horizon-therapy") {
      return { kicker: "System boundary", title: "The database owns consistency, the edge owns access", summary: "Designed like a financial system: a typed Spring Boot API, PostgreSQL constraints that keep bookings correct, and a Helm-deployed Kubernetes stack published without open ports.", steps: ["Angular 22 SSR pages", "Spring Boot 4 contract API", "PostgreSQL 17 constraints", "Helm chart on Kubernetes", "Cloudflare Tunnel + Access"] };
    }
    // hoc-v2 and anything added later: name it rather than inheriting another
    // project's architecture by accident.
    return { kicker: "System boundary", title: "Public data with visible evidence", summary: "The interface keeps the citizen question simple while typed services, official links and account boundaries stay inspectable.", steps: ["Accessible client", "Typed API boundary", "Public data services", "Evidence and provenance", "Optional account state"] };
  }
  if (mode === "quality") {
    return { kicker: "Quality loop", title: "Evidence before confidence", summary: "Quality is a delivery path: define the contract, test the failure modes, validate the result and monitor what ships.", steps: ["Requirements and contract", "Test scenarios", "Implementation", "Independent validation", "CI and monitoring"] };
  }
  return { kicker: "AI-enabled development", title: "AI makes coding faster. Engineering makes it reliable.", summary: "AI can accelerate implementation, but the system still needs explicit requirements, tests, review and production feedback.", steps: ["Problem and evidence", "Implementation plan", "AI-assisted build", "Automated tests", "Independent review", "Verification and feedback"] };
}

function EngineeringModeCard({ project, mode }: { project: Project; mode: Exclude<ProjectGuideMode, "product"> }) {
  if (project.id === "symply-house" && mode === "architecture") {
    const flow = [
      ["01", "Edit a task", "The UI commits the change without waiting for a network round trip."],
      ["02", "Persist locally", "The household ledger stores the operation on the device first."],
      ["03", "Schedule sync", "A local-write trigger batches nearby edits and queues one sync run."],
      ["04", "Exchange operations", "The mailbox boundary moves signed operations between enrolled devices."],
      ["05", "Apply in scope", "The receiving device verifies and projects the change into the same household."],
    ];
    return <section className="guide-mode-card guide-mode-card-specific" aria-labelledby="guide-mode-architecture">
      <div className="guide-mode-card-heading"><span className="screen-insight-kicker"><Code2 size={13} />Concrete data flow</span><code>offline task edit</code></div>
      <h3 id="guide-mode-architecture">A local write that reaches the right household.</h3>
      <p>The useful boundary is not “mobile versus backend.” It is what happens to one task edit while the device is offline, reconnects, and exchanges operations with an enrolled peer.</p>
      <ol className="project-data-flow">{flow.map(([number, title, detail], index) => <li key={title}><span>{number}</span><div><strong>{title}</strong><p>{detail}</p></div>{index < flow.length - 1 && <ArrowDown size={16} aria-hidden="true" />}</li>)}</ol>
      <p className="guide-source-note"><FileCheck2 size={15} />Source trace: local ledger, auto-sync trigger, mailbox engine, multi-member projection.</p>
    </section>;
  }
  if (project.id === "symply-house" && mode === "quality") {
    return <section className="guide-mode-card guide-mode-card-specific" aria-labelledby="guide-mode-quality">
      <div className="guide-mode-card-heading"><span className="screen-insight-kicker"><ShieldCheck size={13} />Concrete risk</span><code>automated + planned</code></div>
      <h3 id="guide-mode-quality">Does an offline task survive and sync once?</h3>
      <div className="quality-scenario">
        <p><span>Scenario</span>A member creates a task locally; the network returns and another enrolled device receives the change.</p>
        <p><span>Expected</span>The local task remains available, sync is scheduled automatically, and the peer projects one operation into the same household.</p>
        <p><span>Automated evidence</span>Local task round-trip, local-write sync trigger, duplicate signal collapse, multi-member task projection.</p>
        <p className="quality-evidence-pending"><span>Planned evidence</span>A recorded full-device offline → close → reopen → reconnect walkthrough. No result is published yet.</p>
      </div>
    </section>;
  }
  if (project.id === "symply-house" && mode === "ai-workflow") {
    return <section className="guide-mode-card guide-mode-card-specific" aria-labelledby="guide-mode-ai-workflow">
      <div className="guide-mode-card-heading"><span className="screen-insight-kicker"><Bot size={13} />Project review record</span><code>sync trigger bug</code></div>
      <h3 id="guide-mode-ai-workflow">The engine worked. Nothing called it.</h3>
      <p>The local operation log was correct, but a task edit could sit on one phone until relaunch or manual sync.</p>
      <ol className="ai-case-flow">
        <li><span>Agent task</span><strong>Trace the write-to-sync path and identify the missing trigger.</strong></li>
        <li><span>Failure found</span><strong>A local write appended an operation but did not schedule property-scoped sync.</strong></li>
        <li><span>Verification</span><strong>Tests assert debounce, property isolation, session-close safety, and duplicate signal collapse.</strong></li>
        <li><span>Human decision</span><strong>Keep sync automatic but bounded: one run per burst and no work after sign-out.</strong></li>
      </ol>
      <p className="guide-source-note"><FileCheck2 size={15} />Source: the Symply House repository test suite and the implementation it covers.</p>
    </section>;
  }
  const content = guideModeContentFor(project, mode);
  return <section className="guide-mode-card" aria-labelledby={`guide-mode-${mode}`}>
    <div className="guide-mode-card-heading"><span className="screen-insight-kicker"><Code2 size={13} />{content.kicker}</span><code>{project.name}</code></div>
    <h3 id={`guide-mode-${mode}`}>{content.title}</h3>
    <p>{content.summary}</p>
    <ol className="guide-mode-flow">{content.steps.map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, "0")}</span><strong>{step}</strong></li>)}</ol>
  </section>;
}

function Avatar({ active }: { active: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  // The clip (~344 KB) is fetched only once the avatar is near the screen, not with the page.
  useEffect(() => {
    const element = video.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      element.preload = "auto";
      observer.disconnect();
    }, { rootMargin: "600px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (active) {
      element.currentTime = 0;
      void element.play().catch(() => undefined);
    } else {
      element.pause();
      element.currentTime = 0;
    }
    return () => element.pause();
  }, [active]);
  return <div className={`avatar-shell ${active ? "is-playing" : ""}`}>
    <img loading="lazy" decoding="async" className="avatar-photo" src="/images/andrei-tekhtelev-avatar-240.webp" alt="Portrait of Andrei Tekhtelev" />
    <video className="avatar-video" ref={video} muted loop playsInline preload="none" poster="/images/andrei-tekhtelev-avatar-240.webp" aria-hidden="true">
      <source src="/video/andrei-talking-lips-web.webm?v=talking-video-1" type="video/webm" />
      <source src="/video/andrei-talking-lips-web-60fps.mp4?v=talking-video-1" type="video/mp4" />
    </video>
  </div>;
}

function ScreenInsightCard({ insight }: { insight: ScreenInsight }) {
  const blocks = [
    { number: "01", label: "Challenge", title: insight.challenge.title, body: insight.challenge.body, className: "insight-challenge" },
    { number: "02", label: "Decision", title: insight.decision.title, body: insight.decision.body, className: "insight-decision" },
    { number: "03", label: "Solution", title: insight.solution.title, body: insight.solution.body, className: "insight-solution" },
  ];
  const impact = insight.impact ? { number: "04", label: "Impact", title: insight.impact.title, body: insight.impact.body } : null;
  return <section className="screen-insight" aria-labelledby={`screen-insight-${insight.id}`}>
    <div className="screen-insight-header"><span className="screen-insight-kicker"><Code2 size={13} />{insight.id === "budget-login" ? "Local Device-First Strategy" : insight.id === "house-login" ? "Offline-First / Privacy" : "Screen teardown"}</span><code>{insight.route}</code></div>
    <h3 id={`screen-insight-${insight.id}`}>{insight.title}</h3>
    <p className="screen-insight-summary">{insight.summary}</p>
    <div className="screen-insight-grid">{blocks.map(block => <details key={block.label} className={`screen-insight-block ${block.className}`}><summary><span className="screen-insight-number" aria-hidden="true">{block.number}</span><span><span className="screen-insight-label">{block.label}</span><strong>{block.title}</strong></span></summary><p>{block.body}</p></details>)}</div>
    {impact && <details className="screen-insight-impact"><summary><span className="screen-insight-number" aria-hidden="true">{impact.number}</span><span><span className="screen-insight-label">{impact.label}</span><strong>{impact.title}</strong></span></summary><p>{impact.body}</p></details>}
    <div className="screen-insight-implementation"><div><span className="screen-insight-label">Implementation</span><p>{insight.implementation}</p></div><div className="screen-insight-stack" aria-label="Implementation stack">{insight.stack.map(item => <span key={item}>{item}</span>)}</div></div>
  </section>;
}

const ConnectedSourcePreview = memo(function ConnectedSourcePreview({ project, device, onDeviceChange, onNavigate, onPreviewState }: { project: Project; device: DevicePreview; onDeviceChange: (device: DevicePreview) => void; onNavigate: (pathname: string) => void; onPreviewState: (state: PreviewState) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [portfolioSessionId, setPortfolioSessionId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(false);
  const [theme, setTheme] = useState<Theme>("light");
  const [appliedTheme, setAppliedTheme] = useState<Theme | null>(null);
  const [surface, setSurface] = useState<ProjectSurface>("app");
  const nativeSurfaces = projectNativeSurfaces[project.id] ?? [];
  useEffect(() => setSurface("app"), [project.id]);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const demoMessage = portfolioDemoMessageFor(project.id);
  const hasDemoSession = demoMessage !== null;
  useEffect(() => {
    if (hasDemoSession) setPortfolioSessionId(createPortfolioSessionId());
  }, [hasDemoSession]);
  const url = project.webPreviewUrl
    && (!demoMessage || portfolioSessionId)
    ? (() => {
        const previewUrl = new URL(project.webPreviewUrl);
        if (demoMessage && portfolioSessionId) {
          previewUrl.searchParams.set("portfolioDemo", "1");
          previewUrl.searchParams.set("portfolioSession", portfolioSessionId);
        }
        return previewUrl.toString();
      })()
    : undefined;
  // The live app is ~4 MB of its own JS: mount the frame only when the preview is about to be seen,
  // not wherever the browser's lazy-iframe heuristics happen to start (tall desktop screens fetched it at once).
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = host.current;
    if (!element || near) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    }, { rootMargin: "400px 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [near, url]);
  useEffect(() => {
    if (!url || !near) return;
    loaded.current = false;
    onPreviewState("loading");
    const origin = new URL(url).origin;
    let retries = 0;
    // Posting before the frame has reached the target origin is rejected by the
    // browser and only produces console noise, so wait for its load event.
    const requestTheme = () => { if (loaded.current) frame.current?.contentWindow?.postMessage({ type: "portfolio:theme", theme: themeRef.current }, origin); };
    const requestDemo = () => { if (loaded.current && demoMessage) frame.current?.contentWindow?.postMessage(demoMessage, origin); };
    const handshake = window.setInterval(() => {
      requestTheme();
      requestDemo();
      if (++retries >= 45) window.clearInterval(handshake);
    }, 1000);
    const receive = (event: MessageEvent) => {
      if (!acceptsPreviewMessage(event, frame.current?.contentWindow, origin)) return;
      if (event.data.type === "portfolio:theme-ready") {
        frame.current?.contentWindow?.postMessage({ type: "portfolio:theme", theme: themeRef.current }, origin);
      }
      if (event.data.type === "portfolio:theme-applied" && (event.data.theme === "light" || event.data.theme === "dark")) {
        setAppliedTheme(event.data.theme);
        window.clearInterval(handshake);
      }
      if (event.data.type === "portfolio:demo-ready" && event.data.projectId === project.id) {
        // The app itself confirmed it handled the demo hand-off. This is the only
        // signal that justifies telling the visitor the pre-fill happened.
        onPreviewState("confirmed");
        requestDemo();
        requestTheme();
      }
      if (event.data.type === "portfolio:navigation" && event.data.projectId === project.id && typeof event.data.pathname === "string") {
        onNavigate(event.data.pathname);
      }
    };
    window.addEventListener("message", receive);
    requestTheme();
    requestDemo();
    return () => { window.removeEventListener("message", receive); window.clearInterval(handshake); };
  }, [project.id, url, near, attempt, onNavigate, onPreviewState]);
  const changeTheme = (next: Theme) => {
    setTheme(next);
    setAppliedTheme(next);
    if (url) frame.current?.contentWindow?.postMessage({ type: "portfolio:theme", theme: next }, new URL(url).origin);
  };
  if (!url) return <div className="preview-empty" role="note">
    <span className="preview-empty-icon" aria-hidden="true"><Smartphone size={22} /></span>
    <strong>There is no web version of this app.</strong>
    <p>The other projects here embed a real Web build running against its production API. {project.name} is built for iOS and Android only — it was never compiled to run in a browser, so there is nothing to put in this frame. Nothing is being held back; the app simply does not exist in a form a browser can open.</p>
    <p className="preview-empty-note">The engineering teardown beside this panel goes to the same depth as the others.</p>
  </div>;
  const liveFrame = !near ? <div className="connected-preview-frame" aria-hidden="true" /> : <iframe ref={frame} key={`${project.id}-${attempt}`} title={`${project.name} live Web app`} src={url} onLoad={() => {
    // The load event proves the frame fetched something, nothing more. A demo
    // hand-off is only reported once the app itself acknowledges it.
    loaded.current = true;
    onPreviewState("loaded");
    const origin = new URL(url).origin;
    frame.current?.contentWindow?.postMessage({ type: "portfolio:theme", theme: themeRef.current }, origin);
    const demoMessage = portfolioDemoMessageFor(project.id);
    if (demoMessage) frame.current?.contentWindow?.postMessage(demoMessage, origin);
  }} className="connected-preview-frame" style={{ colorScheme: theme }} loading="lazy" referrerPolicy="no-referrer"
    sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-same-origin allow-scripts" />;
  const frameAsset = deviceFrameAssets[device];
  return <div className="connected-preview" ref={host}>
    <div className="connected-preview-bar">
      <div className="preview-bar-actions">
        <div className="app-theme-controls" role="group" aria-label="Live app appearance">
          <button aria-pressed={theme === "light"} onClick={() => changeTheme("light")}><Sun size={13} />Light</button>
          <button aria-pressed={theme === "dark"} onClick={() => changeTheme("dark")}><Moon size={13} />Dark</button>
        </div>
        <div className="preview-device-row"><div className="viewport-switcher" role="group" aria-label="Preview device and native extensions">
          {devices.map(value => <button className={`viewport-option viewport-option-${value}`} key={value} aria-pressed={surface === "app" && device === value} onClick={() => { setSurface("app"); onDeviceChange(value); }}><PreviewDeviceIcon device={value} />{deviceNames[value]}</button>)}
          {nativeSurfaces.includes("widget") && <button className="viewport-option viewport-option-widget" aria-pressed={surface === "widget"} onClick={() => setSurface("widget")}><span className="preview-device-icon" aria-hidden="true"><LayoutDashboard size={16} /></span>Widget</button>}
          {nativeSurfaces.includes("watch") && <button className="viewport-option viewport-option-watch" aria-pressed={surface === "watch"} onClick={() => setSurface("watch")}><span className="preview-device-icon" aria-hidden="true"><Watch size={16} /></span>Watch</button>}
        </div><a className="preview-open-web viewport-option-desktop" href={url} target="_blank" rel="noreferrer" title={`Open the ${project.name} Web app in a new tab`}><PreviewDeviceIcon device="desktop" />{deviceNames.desktop}<ArrowUpRight size={13} aria-hidden="true" /><span className="sr-only">(opens in a new tab)</span></a></div>
        <div className="preview-bar-tools">
          {surface === "app" && <button className="preview-reload" onClick={() => setAttempt(value => value + 1)}><RotateCcw size={13} />Reload</button>}
        </div>
      </div>
    </div>
    {surface === "app" ? <div className="device-stage">
      <div className={`device-shell device-shell-${device} device-theme-${appliedTheme ?? theme}`} style={{ width: deviceWidths[device] }}>
        {device === "desktop" ? <div className="device-screen">
          <div className="device-chrome device-chrome-desktop"><span className="device-window-dots" aria-hidden="true"><i /><i /><i /></span><span className="device-desktop-title">{project.name}</span><span className="device-desktop-menu" aria-hidden="true">•••</span></div>
          {liveFrame}
        </div> : <>
          <div className="device-live-screen">
            <DeviceStatusBar device={device} />
            <div className="device-app-viewport">{liveFrame}</div>
          </div>
          <img loading="lazy" decoding="async" className="device-frame-art" src={frameAsset?.src} alt="" aria-hidden="true" draggable="false" />
          <span className="sr-only">Previewed in a {frameAsset?.model} frame.</span>
        </>}
      </div>
    </div> : <NativeSurfacePreview project={project} surface={surface} theme={theme} />}
  </div>;
});

const GuidePanel = memo(function GuidePanel({ project, appPath, onCoreFlow, previewState }: { project: Project; appPath: string; onCoreFlow: () => void; previewState: PreviewState }) {
  const [input, setInput] = useState("");
  const [guideMode, setGuideMode] = useState<ProjectGuideMode>("product");
  // Starts empty on purpose: the thread only becomes visible once the visitor
  // picks a question, and every path that shows it sets its own message.
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const nextId = useRef(1);
  const thread = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = thread.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    let follow = true;
    const onScroll = () => { follow = element.scrollHeight - element.scrollTop - element.clientHeight < 80; };
    const observer = new ResizeObserver(() => { if (follow) element.scrollTop = element.scrollHeight; });
    if (element.lastElementChild) observer.observe(element.lastElementChild);
    element.addEventListener("scroll", onScroll, { passive: true });
    return () => { observer.disconnect(); element.removeEventListener("scroll", onScroll); };
  }, [messages]);
  const context = guideContextFor(project, appPath);
  useEffect(() => {
    setGuideMode("product");
  }, [project.id]);
  useEffect(() => {
    setActiveAction(null);
    setMessages([{ id: nextId.current++, role: "guide", text: guideContextFor(project, appPath).body, animate: true }]);
  }, [appPath, project]);
  const ask = (text: string) => {
    if (text.toLowerCase().includes("core flow")) onCoreFlow();
    setGuideMode(guideModeForQuestion(text));
    const replyId = nextId.current++;
    setActiveAction(text);
    setMessages([{ id: replyId, role: "guide", text: makeGuideReply(text, project, appPath), animate: true }]);
  };
  const chooseAction = (action: LiveGuideAction) => {
    setGuideMode(guideModeForQuestion(action.label));
    setActiveAction(action.label);
    setMessages([{ id: nextId.current++, role: "guide", text: action.answer, animate: true }]);
  };
  return <aside className="guide-panel" id="guide" aria-label="Andrei’s AI Guide">
    <div className="guide-live-head"><Avatar active={false} /><div className="guide-live-copy"><strong>AI project guide</strong><span>Prepared, source-linked walkthroughs</span></div></div>
    {portfolioDemoMessageFor(project.id) && <p className={`guide-demo-state guide-demo-state-${previewState}`} role="status">
      <span className="guide-demo-dot" aria-hidden="true" />{previewStateCopy[previewState]}
    </p>}
    <div className="guide-modes" role="tablist" aria-label="Project view"><span className="sr-only">Project view</span>{projectGuideModes.map(mode => <button key={mode.id} type="button" role="tab" aria-selected={guideMode === mode.id} onClick={() => { setGuideMode(mode.id); setActiveAction(null); }}>{mode.label}</button>)}</div>
    <div className="guide-mode-content" role="tabpanel" aria-live="polite">{guideMode === "product" ? <ScreenInsightCard insight={context.insight} /> : <EngineeringModeCard project={project} mode={guideMode} />}</div>
    {activeAction && <div className="guide-context-card guide-answer-card" aria-live="polite" aria-atomic="true"><div ref={thread} className="guide-thread" tabIndex={0}>{messages.map(message => <div key={message.id} className="message guide"><span className="message-marker"><Sparkles size={13} /></span><div><GuideReply message={message} /></div></div>)}</div></div>}
    <section className="guide-interactive" aria-labelledby="guide-interactive-title"><div className="guide-interactive-heading"><strong id="guide-interactive-title">Ask the project guide</strong><span>Interactive, prepared answers grounded in the project evidence above.</span></div><div className="guide-actions" aria-label="Suggested questions">{context.actions.map(action => <button key={action.label} className={activeAction === action.label ? "active" : ""} onClick={() => chooseAction(action)}>{action.label}</button>)}</div><form className="chat-form" onSubmit={event => { event.preventDefault(); if (input.trim()) { ask(input.trim()); setInput(""); } }}><input value={input} maxLength={500} onChange={event => setInput(event.target.value)} placeholder="Ask about architecture, trade-offs, implementation, or testing…" aria-label="Ask Andrei’s AI Guide" /><button disabled={!input.trim()} type="submit" aria-label="Send question"><Send size={16} /></button></form></section>
  </aside>;
});

type ReviewOwner = "andrei" | "prompt-only";
type ReviewTone = "safe" | "blocked" | "unverified";
type ReviewStep = {
  name: string;
  code: string;
  body: string;
  input: string;
  output: string;
};
type ReviewOutcome = {
  label: string;
  title: string;
  body: string;
  metrics: string[];
};
type ReviewResult = {
  verdict: string;
  tone: ReviewTone;
  blockedStep?: number;
  strategy: {
    title: string;
    body: string;
    code: string;
  };
  steps: ReviewStep[];
  stepOutputs: string[];
  outcome: ReviewOutcome;
};
type GuardrailScenarioId = "plumbing-assistant" | "bug-fix" | "code-review";
type GuardrailScenario = {
  id: GuardrailScenarioId;
  label: string;
  assignment: string;
  query: string;
  reviews: Record<ReviewOwner, ReviewResult>;
};

const plumbingSeniorSteps: ReviewStep[] = [
  { name: "Map the service", code: "coverage + policy", body: "Ground triage in the service catalogue, branch coverage, emergency policy and local language rules.", input: "Approved service, branch and privacy data", output: "Known coverage, urgency signals and an evidence boundary" },
  { name: "Define triage", code: "intent + handoff", body: "Define what the assistant can collect and route—and when a human must take over.", input: "Coverage rules + failure modes", output: "Triage contract, required fields and escalation path" },
  { name: "Dispatch safely", code: "bookingId + ack", body: "Create a typed dispatch request and wait for the local branch to acknowledge availability.", input: "Validated customer context + branch candidate", output: "Booking/callback acknowledgement or explicit handoff" },
  { name: "Verify operations", code: "fixtures + evals", body: "Exercise emergencies, French, after-hours, no coverage, outages and human handoffs before 24/7 release.", input: "Call fixtures + expected boundaries", output: "Pass/fail evidence for every route" },
  { name: "Launch with signals", code: "metrics + handoff", body: "Release with traceable conversations, escalation metrics and a rollback path for the operations team.", input: "Verified routes + monitoring plan", output: "A 24/7 system that can be observed and safely changed" },
];

const plumbingShortcutSteps: ReviewStep[] = [
  { name: "Prompt", code: "prompt only", body: "Ask the model to answer plumbing questions from generic knowledge.", input: "A short request for a 24/7 chatbot", output: "A fluent script with no verified branch context" },
  { name: "Infer", code: "model guess", body: "Let the model infer urgency, service area, pricing and availability from the conversation.", input: "Caller text + broad model context", output: "Confident assumptions about the right response" },
  { name: "Connect", code: "text → action", body: "Wire the generated response directly toward booking without a typed dispatch boundary.", input: "Generated answer + partial CRM access", output: "A promise that may not match branch reality" },
];

const invoiceSeniorSteps: ReviewStep[] = [
  { name: "Reconstruct the incident", code: "trace + db", body: "Replay the failing request across logs, traces, retry workers and invoice writes.", input: "Incident timeline + request/invoice IDs", output: "A reproducible failure timeline" },
  { name: "Isolate the cause", code: "idempotency", body: "Separate the symptom from the root cause and define the invariant that must hold under retry.", input: "Failure timeline + retry path", output: "Root-cause hypothesis + durable idempotency contract" },
  { name: "Implement the fix", code: "migration + rollback", body: "Change the system so the invariant is enforced, with a safe migration, rollout and rollback path.", input: "Approved fix design + affected data", output: "Long-term fix with controlled release mechanics" },
  { name: "Verify under pressure", code: "replay + evals", body: "Replay concurrent retries, partial failures and deploy transitions while monitoring duplicate rate.", input: "Concurrency fixtures + observability checks", output: "Evidence that one request creates one invoice" },
  { name: "Watch the release", code: "duplicateRate", body: "Keep the fix observable after release and confirm duplicate invoices stay at zero under real traffic.", input: "Production metrics + alert thresholds", output: "A durable fix with a signal if reality diverges" },
];

const invoiceShortcutSteps: ReviewStep[] = [
  { name: "Prompt", code: "prompt only", body: "Paste the error message into AI and ask for the likely fix.", input: "Error text + a short bug description", output: "A plausible explanation with no incident reconstruction" },
  { name: "Guess", code: "first output", body: "Accept the first duplicate-check suggestion before isolating the retry path.", input: "Generated diagnosis", output: "A likely cause among several competing causes" },
  { name: "Patch", code: "hope → ship", body: "Apply a local guard and treat a green happy path as proof that the bug is fixed.", input: "Small generated code change", output: "A symptom patch without idempotency or rollback" },
];

const codeReviewSeniorSteps: ReviewStep[] = [
  { name: "Read the change in context", code: "diff + intent", body: "Compare the pull request with the ticket, contract and data-flow assumptions before judging the code.", input: "Pull request + product contract", output: "Review scope and questions grounded in intent" },
  { name: "Challenge failure modes", code: "edges + tests", body: "Probe retries, empty states, permissions, integration boundaries and the paths the happy demo never touches.", input: "Diff + known failure modes", output: "Concrete risks and focused test cases" },
  { name: "Request evidence", code: "tests + traces", body: "Ask for proof on the risky paths and separate what the code shows from what the model merely suggests.", input: "Risk list + test evidence", output: "Verified findings with owners and follow-ups" },
  { name: "Approve the release", code: "rollout + rollback", body: "Record residual risk, rollout guardrails and a rollback owner before approving the change.", input: "Verified findings + release plan", output: "An accountable review decision" },
];

const codeReviewShortcutSteps: ReviewStep[] = [
  { name: "Prompt", code: "diff → summary", body: "Paste the diff into AI and accept a confident summary as the review.", input: "Pull request + short prompt", output: "A fluent summary with no verified context" },
  { name: "Scan", code: "happy path", body: "Check names and style while skipping failure modes, integration boundaries and ownership.", input: "Generated review notes", output: "Surface-level findings" },
  { name: "Approve", code: "LGTM too soon", body: "Approve without evidence for tests, rollout or the risks the prompt could not see.", input: "First generated review", output: "An approval with unmeasured residual risk" },
];

const guardrailScenarios: GuardrailScenario[] = [
  {
    id: "plumbing-assistant",
    label: "Build a 24/7 AI call-centre assistant",
    assignment: "Build a 24/7 AI call-centre assistant for a Canada-wide plumbing network.",
    query: "Build a 24/7 AI call-centre assistant for a Canada-wide plumbing network.",
    reviews: {
      andrei: {
        verdict: "VERIFIED · triage, routing and handoff are release-ready",
        tone: "safe",
        strategy: { title: "Start with the operating reality.", body: "Map coverage, triage and human handoff before choosing a model or connecting a booking action.", code: "evidence → contract" },
        steps: plumbingSeniorSteps,
        stepOutputs: [
          "Service catalogue, branch coverage, emergency policy and privacy references",
          "Triage contract · urgency, postal code, language and human handoff are explicit",
          "Typed booking request issued · branch availability acknowledged before any promise",
          "PASS · emergency, French, outage, privacy and handoff fixtures pass",
        ],
        outcome: {
          label: "WHAT A SENIOR AI ARCHITECT PRODUCES",
          title: "A dependable call-centre system—not just a convincing conversation.",
          body: "The assistant can triage safely, route to the right local branch and hand off when evidence or capability runs out. Every external promise waits for a real system acknowledgement.",
          metrics: ["Risk: bounded", "Handoff: explicit", "Outcome: release-ready"],
        },
      },
      "prompt-only": {
        verdict: "UNVERIFIED · plausible conversation, unsafe dispatch boundary",
        tone: "unverified",
        blockedStep: 2,
        strategy: { title: "Start with a prompt.", body: "Let the model draft a helpful conversation before checking branch coverage, emergency policy or dispatch authority.", code: "prompt → answer" },
        steps: plumbingShortcutSteps,
        stepOutputs: [
          "A generic FAQ prompt · no verified branch, policy or service-area sources",
          "Conversation script drafted · emergency and out-of-scope rules remain implicit",
          "UNVERIFIED · the assistant could promise a booking without a dispatch acknowledgement",
          "Not release-ready · no evidence for routing, privacy or failure recovery",
        ],
        outcome: {
          label: "WHAT THE SHORTCUT USUALLY PRODUCES",
          title: "A polished chatbot that can make an unsafe promise.",
          body: "The first demo may look impressive, but missed emergency rules, stale branch data or an invented appointment can turn a fast prototype into a customer-safety and operations problem.",
          metrics: ["Risk: hidden", "Rework: after incident", "Outcome: do not ship"],
        },
      },
    },
  },
  {
    id: "bug-fix",
    label: "Fix a production bug",
    assignment: "Retries are creating duplicate invoices. Find the cause and propose a safe fix.",
    query: "Retries are creating duplicate invoices. Find the cause and propose a safe fix.",
    reviews: {
      andrei: {
        verdict: "VERIFIED · root cause addressed and long-term fix is release-ready",
        tone: "safe",
        strategy: { title: "Reconstruct before changing code.", body: "Follow one request from retry to database write, then define the invariant that a durable fix must enforce.", code: "incident → invariant" },
        steps: invoiceSeniorSteps,
        stepOutputs: [
          "Incident timeline, retry path, idempotency contract and database references",
          "Root-cause hypothesis tested · long-term fix scoped beyond a symptom patch",
          "Migration and code change proposed · requestId and rollback path defined",
          "PASS · concurrency, replay, regression and observability fixtures pass",
        ],
        outcome: {
          label: "WHAT A SENIOR AI ARCHITECT PRODUCES",
          title: "A root-cause fix with evidence that it will hold under retry pressure.",
          body: "The investigation reconstructs the failure, isolates the actual retry path and designs an idempotent long-term fix with migration, rollback, observability and regression coverage.",
          metrics: ["Cause: evidenced", "Time: planned", "Outcome: release-ready"],
        },
      },
      "prompt-only": {
        verdict: "UNVERIFIED · patch proposed, root cause still unknown",
        tone: "unverified",
        blockedStep: 2,
        strategy: { title: "Patch the symptom quickly.", body: "Use the error text and the first generated suggestion as a substitute for incident reconstruction.", code: "error → patch" },
        steps: invoiceShortcutSteps,
        stepOutputs: [
          "Error text copied into a prompt · no incident timeline or retry-path evidence",
          "Likely duplicate check suggested · competing causes not isolated",
          "A small patch drafted · no idempotency, migration or rollback contract",
          "BLOCKED · the fix cannot be called safe without replay and concurrency evidence",
        ],
        outcome: {
          label: "WHAT THE SHORTCUT USUALLY PRODUCES",
          title: "A symptom patch that moves the failure somewhere else.",
          body: "A generated guard or retry tweak can make the happy path look green while duplicates remain possible under replay, concurrency or a partial failure. The real investigation starts after another incident.",
          metrics: ["Cause: assumed", "Time: after incident", "Outcome: not safe to ship"],
        },
      },
    },
  },
  {
    id: "code-review",
    label: "Code review",
    assignment: "Review a production change before it reaches customers.",
    query: "Review a production change before it reaches customers.",
    reviews: {
      andrei: {
        verdict: "VERIFIED · code review evidence is release-ready",
        tone: "safe",
        strategy: { title: "Review the change in context.", body: "Ground the review in intent, challenge failure modes and require evidence before approving the release.", code: "intent → evidence" },
        steps: codeReviewSeniorSteps,
        stepOutputs: [
          "Pull request, ticket, contract and data-flow assumptions are in scope",
          "Retries, permissions, empty states and integration edges are covered",
          "High-risk findings have focused tests, owners and follow-ups",
          "PASS · residual risk, rollout guardrails and rollback owner recorded",
        ],
        outcome: {
          label: "WHAT A SENIOR AI ARCHITECT PRODUCES",
          title: "A code review that makes the release safer.",
          body: "The change is judged against intent, failure modes and evidence—not just a clean diff. Remaining risk has an owner, a rollout guardrail and a rollback path.",
          metrics: ["Context: grounded", "Evidence: required", "Outcome: release-ready"],
        },
      },
      "prompt-only": {
        verdict: "UNVERIFIED · approval proposed, release risk still unknown",
        tone: "unverified",
        blockedStep: 2,
        strategy: { title: "Start with the generated summary.", body: "Treat a fluent AI review and a clean-looking diff as enough evidence to approve the change.", code: "summary → LGTM" },
        steps: codeReviewShortcutSteps,
        stepOutputs: [
          "Diff pasted into a prompt · product intent and ownership are absent",
          "Happy-path comments generated · edge cases and integration risks skipped",
          "UNVERIFIED · approval proposed without test or rollout evidence",
          "Not release-ready · the real risk appears during review or after release",
        ],
        outcome: {
          label: "WHAT THE SHORTCUT USUALLY PRODUCES",
          title: "An approval that looks finished before the risk is known.",
          body: "A fluent summary can miss the failure modes that matter. Without context, focused tests and a rollout owner, the code review becomes a confident guess with delayed rework.",
          metrics: ["Context: missing", "Evidence: assumed", "Outcome: not safe to ship"],
        },
      },
    },
  },
];

const reviewTaskOrder: GuardrailScenarioId[] = ["bug-fix", "plumbing-assistant", "code-review"];
const orderedGuardrailScenarios = reviewTaskOrder
  .map(id => guardrailScenarios.find(item => item.id === id))
  .filter((item): item is GuardrailScenario => Boolean(item));

const scenarioImageSources: Record<GuardrailScenarioId, string> = {
  "bug-fix": "/images/scenario-cards/bug-fix.webp",
  "plumbing-assistant": "/images/scenario-cards/plumbing-assistant.webp",
  "code-review": "/images/scenario-cards/code-review.webp",
};

const managerLuckMessages: Record<GuardrailScenarioId, string[]> = {
  "bug-fix": [
    "I believe this bug is ready to be found 🐞🤞",
    "The AI gods are with us. May the retries behave 🤖✨",
    "A little luck, a careful fix, and we’re in business 🍀🛠️",
    "Let’s trust the spin — good luck is on call 🎲🔍",
  ],
  "plumbing-assistant": [
    "The AI gods are with us 🤖✨",
    "I have a feeling this one will flow our way 🔧🍀",
    "May the right route appear on the first try 🙏🎲",
    "Let’s trust the spin — luck likes a good handoff 🤞🛠️",
  ],
  "code-review": [
    "I have a good feeling about this review 🤞🧪",
    "Let’s trust the spin — may the diff be kind 🎲✨",
    "The AI gods are with us, but evidence still wins 🤖🔎",
    "May the right reviewer appear 🙏🛡️",
  ],
};

function pickManagerLuckMessage(scenarioId: GuardrailScenarioId, previousMessage: string) {
  const messages = managerLuckMessages[scenarioId].filter(message => message !== previousMessage);
  return messages[Math.floor(Math.random() * messages.length)] ?? managerLuckMessages[scenarioId][0];
}

const randomToolSymbols = [
  { id: "gpt", label: "OpenAI", logo: "/images/ai-logos/openai.svg", className: "random-tool-gpt" },
  { id: "claude", label: "Claude", logo: "/images/ai-logos/anthropic.svg", className: "random-tool-claude" },
  { id: "gemini", label: "Gemini", logo: "/images/ai-logos/google-gemini.svg", className: "random-tool-gemini" },
  { id: "copilot", label: "Copilot", logo: "/images/ai-logos/github-copilot.svg", className: "random-tool-copilot" },
  { id: "cursor", label: "Cursor", logo: "/images/ai-logos/cursor.svg", className: "random-tool-cursor" },
  { id: "perplexity", label: "Perplexity", logo: "/images/ai-logos/perplexity.svg", className: "random-tool-perplexity" },
] as const;
type RandomToolId = typeof randomToolSymbols[number]["id"];
type RandomAssignmentSelection = { scenarioId: GuardrailScenarioId; owner: ReviewOwner; tools: RandomToolId[] };
type RandomReelSpin = { duration: number; delay: number; distance: number };

function randomToolById(id: RandomToolId) {
  return randomToolSymbols.find(tool => tool.id === id) ?? randomToolSymbols[0];
}

type PuzzleActionId = "contract" | "ground" | "bound" | "typed" | "confirm" | "evaluate" | "prompt-first" | "generate-first" | "ship-first";
type PuzzleResult = "idle" | "success" | "failure";

const puzzleActions: { id: PuzzleActionId; label: string; detail: string; code: string }[] = [
  { id: "contract", label: "Define the outcome", detail: "Make “storm” an explicit contract.", code: "contract" },
  { id: "ground", label: "Ground in evidence", detail: "Use approved sources and context.", code: "sourceIds[]" },
  { id: "bound", label: "Set the boundary", detail: "Decide what the system is allowed to do.", code: "capability" },
  { id: "typed", label: "Use a typed action", detail: "Turn intent into a validated operation.", code: "GuideAction" },
  { id: "confirm", label: "Confirm real state", detail: "Wait for the interface acknowledgement.", code: "requestId + ack" },
  { id: "evaluate", label: "Evaluate before release", detail: "Run repeatable fixtures and inspect the result.", code: "offline evals" },
  { id: "prompt-first", label: "Write a clever prompt", detail: "The tempting shortcut.", code: "prompt only" },
  { id: "generate-first", label: "Generate first", detail: "Trust the first pretty output.", code: "hope → ship" },
  { id: "ship-first", label: "Ship if it looks right", detail: "Skip the final check.", code: "looks-good" },
];

function shufflePuzzleActions(actions: typeof puzzleActions) {
  const shuffled = [...actions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }
  return shuffled;
}

const correctPuzzleSequence: PuzzleActionId[] = ["contract", "ground", "bound", "typed", "confirm", "evaluate"];
const puzzleFailures = [
  { id: "striped-goat", title: "Wrong species. Perfect confidence.", image: "/images/pink-goat-blue-stripe.webp", cause: "A prompt was mistaken for a product contract. The worst possible goat shipped." },
  { id: "wet-goat", title: "Right intention. No protection.", image: "/images/goat-wet-white-sad.webp", cause: "The output reached the world before the system had a boundary or a verified state." },
  { id: "storm-goat", title: "The symbol replaced the substance.", image: "/images/goat-storm-on-side-white.webp", cause: "The model copied the idea of a storm onto the wrong object instead of producing the capability." },
  { id: "shower-goat", title: "Connected. Still not correct.", image: "/images/goat-under-shower-storm-generator.webp", cause: "Every pipe is connected to a storm generator. The user still received a shower." },
  { id: "advanced-storm-generator", title: "Powerful generator. Wrong output.", image: "/images/goat-advanced-storm-generator.webp", cause: "Four careful handoffs produced an advanced storm engine, but the delivered subject is still a goat." },
  { id: "near-storm-generator", title: "Almost a storm. Still a goat.", image: "/images/goat-near-storm-generator.webp", cause: "Five careful handoffs held together. The generator is producing weather, but the final output is still the wrong species." },
] as const;

function failureFor(sequence: PuzzleActionId[]) {
  const progress = Math.min(verifiedPrefixLength(sequence), 5);
  if (progress >= 5) return puzzleFailures[5];
  if (progress === 4) return puzzleFailures[4];
  if (progress >= 3) return puzzleFailures[3];
  if (progress === 2) return puzzleFailures[2];
  if (progress === 1) return puzzleFailures[1];
  return puzzleFailures[0];
}

function verifiedPrefixLength(sequence: PuzzleActionId[]) {
  let length = 0;
  while (length < sequence.length && sequence[length] === correctPuzzleSequence[length]) length += 1;
  return length;
}

function PuzzleActionIcon({ id, locked = false }: { id: PuzzleActionId; locked?: boolean }) {
  const icon = id === "contract" ? <FileCheck2 size={16} strokeWidth={2.1} />
    : id === "ground" ? <DatabaseZap size={16} strokeWidth={2.1} />
      : id === "bound" ? <ShieldCheck size={16} strokeWidth={2.1} />
        : id === "typed" ? <Braces size={16} strokeWidth={2.1} />
          : id === "confirm" ? <ClipboardCheck size={16} strokeWidth={2.1} />
            : id === "evaluate" ? <SearchCheck size={16} strokeWidth={2.1} />
              : id === "prompt-first" ? <WandSparkles size={16} strokeWidth={2.1} />
                : id === "generate-first" ? <Sparkles size={16} strokeWidth={2.1} />
                  : <ArrowUpRight size={16} strokeWidth={2.1} />;
  return <span className={`puzzle-action-icon puzzle-action-icon-${id}`} aria-hidden="true">{icon}{locked && <span className="puzzle-lock-mark"><LockKeyhole size={9} strokeWidth={2.4} /></span>}</span>;
}

function GoatMode() {
  const [sequence, setSequence] = useState<PuzzleActionId[]>([]);
  const [availableActions, setAvailableActions] = useState(puzzleActions);
  const [result, setResult] = useState<PuzzleResult>("idle");
  const [failureId, setFailureId] = useState<string | null>(null);
  const [status, setStatus] = useState("Build the chain in the order a senior architect would ship it.");
  const [dragging, setDragging] = useState<PuzzleActionId | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [spellCast, setSpellCast] = useState(false);
  const stormVideo = useRef<HTMLVideoElement | null>(null);
  const failure = puzzleFailures.find(item => item.id === failureId);
  const lockedPrefixLength = Math.min(verifiedCount, verifiedPrefixLength(sequence));
  const outcomeProgress = result === "success" ? correctPuzzleSequence.length : result === "failure" ? Math.min(verifiedPrefixLength(sequence), correctPuzzleSequence.length - 1) : 0;
  const outcomeGoat = result === "success"
    ? { id: "success", image: "/images/goat-thumbs-up-avatar.webp", alt: "Happy white goat giving a thumbs-up" }
    : failure
      ? { id: failure.id, image: failure.image, alt: failure.title }
      : null;

  useEffect(() => () => {
    window.speechSynthesis?.cancel();
    stormVideo.current?.pause();
  }, []);

  useEffect(() => {
    setAvailableActions(shufflePuzzleActions(puzzleActions));
  }, []);

  const playSpell = () => {
    setSpellCast(false);
    window.requestAnimationFrame(() => setSpellCast(true));
    const video = stormVideo.current;
    if (video) {
      video.currentTime = 0;
      void video.play().catch(() => setSpellCast(false));
    }
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance("Make a storm.");
    const voice = selectBestMaleVoice(window.speechSynthesis.getVoices());
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = "en-US";
    }
    utterance.rate = 0.78;
    utterance.pitch = 0.72;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  };

  const placeAction = (id: PuzzleActionId, targetIndex?: number) => {
    const sourceIndex = sequence.indexOf(id);
    if (sourceIndex !== -1 && sourceIndex < lockedPrefixLength) return;
    if (targetIndex !== undefined && targetIndex < lockedPrefixLength) return;
    const next = sequence.filter(item => item !== id);
    let destination = targetIndex === undefined ? next.length : Math.max(0, Math.min(targetIndex, next.length));
    if (sourceIndex !== -1 && sourceIndex < destination) destination -= 1;
    next.splice(destination, 0, id);
    setSequence(next);
    setResult("idle");
    setFailureId(null);
    setHint(null);
    setStatus("Step added. Ship to production when you are ready to verify the chain.");
  };

  const removeAction = (id: PuzzleActionId) => {
    if (sequence.slice(0, lockedPrefixLength).includes(id)) return;
    setSequence(current => current.filter(item => item !== id));
    setResult("idle");
    setFailureId(null);
    setHint(null);
    setStatus("Step removed. Rebuild the chain when ready.");
  };

  const checkSequence = () => {
    if (sequence.length === 0) {
      setStatus("Add a production action before shipping.");
      return;
    }
    setVerifiedCount(current => Math.max(current, verifiedPrefixLength(sequence)));
    if (sequence.length === correctPuzzleSequence.length && sequence.every((id, index) => id === correctPuzzleSequence[index])) {
      setResult("success");
      setFailureId(null);
      setStatus("VERIFIED · the storm arrived without turning into a goat.");
      return;
    }
    const nextFailure = failureFor(sequence);
    setFailureId(nextFailure.id);
    setResult("failure");
    setStatus(`FAILED · ${nextFailure.title.toLowerCase()}`);
  };

  const resetPuzzle = () => {
    setSequence([]);
    setAvailableActions(shufflePuzzleActions(puzzleActions));
    setResult("idle");
    setFailureId(null);
    setDragging(null);
    setDragOverIndex(null);
    setHint(null);
    setVerifiedCount(0);
    setStatus("Build the chain in the order a senior architect would ship it.");
  };

  const askForHint = () => {
    const has = (id: PuzzleActionId) => sequence.includes(id);
    const position = (id: PuzzleActionId) => sequence.indexOf(id);
    const followsSafePath = sequence.length > 0 && sequence.every((id, index) => id === correctPuzzleSequence[index]);
    let nextHint = "The pieces are on the table, but the spell has a small stumble in it. Watch the moment an intention becomes an action—and the moment the result earns its name.";

    if (followsSafePath) {
      const encouragements = [
        "Nice beginning—the spell has found its shape. Keep the next move close to its purpose.",
        "Good rhythm—the request now has something solid beneath it. Keep the circle intact.",
        "The circle is holding. Choose an instrument that can be inspected after it moves.",
        "The spell is becoming operational. Leave room for the world to answer before calling it real.",
        "Almost there—the weather looks promising. Give the result one last sober look before it travels.",
        "That rhythm holds. The chain is ready for its final test."
      ];
      nextHint = encouragements[Math.min(sequence.length - 1, encouragements.length - 1)];
    } else if (sequence.some(id => id === "prompt-first" || id === "generate-first" || id === "ship-first")) {
      nextHint = "One of the shiny shortcuts may be doing too much of the talking. Pretty magic is not the same as a safe spell.";
    } else if (!has("contract")) {
      nextHint = "Before the wand moves, give the spell a shape everyone can point at and agree on.";
    } else if (has("ground") && position("ground") < position("contract")) {
      nextHint = "The librarian arrived before the question was finished. Let the thing being asked take the stage first.";
    } else if (!has("ground")) {
      nextHint = "Every reliable spell has something solid beneath it. Look for the approved pages and context before the weather changes.";
    } else if (!has("bound")) {
      nextHint = "The destination is visible. Now mark the edge of the map so the spell knows where not to wander.";
    } else if (has("typed") && position("typed") < position("bound")) {
      nextHint = "The instrument is tuned, but the circle around it is not. Which should a careful wizard draw first?";
    } else if (!has("typed")) {
      nextHint = "Once the circle is drawn, choose an instrument that can be checked—not merely admired.";
    } else if (!has("confirm")) {
      nextHint = "The wand moved, but the room has not answered yet. Leave a beat for reality to reply.";
    } else if (!has("evaluate")) {
      nextHint = "The storm looks convincing from the window. A senior wizard still checks the same incantation twice.";
    } else if (sequence.length === correctPuzzleSequence.length && sequence.every((id, index) => id === correctPuzzleSequence[index])) {
      nextHint = "The spell has a steady rhythm now. Even the smallest final check should feel unsurprising.";
    }

    setHint(nextHint);
    setStatus(followsSafePath ? "Andrei reviewed the current chain · the spell is holding together." : "Andrei reviewed the current chain.");
  };

  const dropAction = (event: React.DragEvent<HTMLDivElement>, targetIndex: number) => {
    event.preventDefault();
    const dropped = event.dataTransfer.getData("text/plain") as PuzzleActionId;
    if (targetIndex >= lockedPrefixLength && puzzleActions.some(item => item.id === dropped)) placeAction(dropped, targetIndex);
    setDragging(null);
    setDragOverIndex(null);
  };

  return <div className={`goat-mode wizard-mode puzzle-mode puzzle-mode-${result}`}>
    <div className="goat-mode-heading">
      <div>
        <div className="section-eyebrow"><WandSparkles size={15} />Production puzzle / senior AI wizard required</div>
        <h2>Connect the spell.<br /><em>Protect the result.</em></h2>
      </div>
      <div className="goat-mode-intro">
        <div className="wizard-identity"><span className="wizard-avatar wizard-avatar-small"><img loading="lazy" decoding="async" src="/images/wizard-programmer-ai-logos-avatar.webp" alt="AI wizard programmer avatar with AI lab emblems on the robe" /></span><span><strong>AI spellcaster</strong><small>Good at intent. Needs a reviewer.</small></span></div>
        <p>The goal is simple: make a storm. Choose the real production steps, place them in order and earn the verified outcome. The prompt is only the spell.</p>
      </div>
    </div>

    <div className="puzzle-reality-banner">
      <div className="puzzle-ideal-world">
        <span className="wizard-card-label"><span>00</span>Ideal IT reality</span>
        <div className="puzzle-ideal-visuals">
          <div className="puzzle-ideal-scene puzzle-caster-scene">
            <span className="puzzle-scene-label">01 / Spell cast</span>
            <div className={`puzzle-caster-art ${spellCast ? "is-casting" : ""}`}><img loading="lazy" decoding="async" src="/images/wizard-programmer-ai-logos-avatar-calm.webp" alt="A programmer wizard holding a wand with AI lab emblems on the robe" /><img loading="lazy" decoding="async" className="puzzle-magic-effect" src="/images/wizard-magic-effect.webp" alt="" aria-hidden="true" /></div>
            <div className="puzzle-spell-bubble"><code>“Make a storm.”</code><button type="button" className={`puzzle-sound-button ${spellCast ? "is-playing" : ""}`} onClick={playSpell} aria-label="Speak the spell and play the storm" aria-keyshortcuts="Enter"><CornerDownLeft size={14} />Speak the spell</button></div>
          </div>
          <div className="puzzle-ideal-arrow" aria-hidden="true"><ArrowRight size={19} /><small>instant</small></div>
          <div className="puzzle-ideal-scene puzzle-result-scene">
            <span className="puzzle-scene-label">02 / Desired result</span>
            <div className={`puzzle-ideal-art ${spellCast ? "is-animating" : ""}`}><video ref={stormVideo} src="/video/storm-spell.mp4" poster="/images/programmer-under-umbrella-storm-banner-ai-logos.webp" playsInline preload="metadata" onEnded={() => setSpellCast(false)} onError={() => setSpellCast(false)} aria-label="Animated storm with rain, lightning and thunder" /></div>
          </div>
        </div>
      </div>
      <div className="puzzle-unfortunately">
        <div className="puzzle-unfortunately-copy">
          <span className="wizard-card-label">Unfortunately...</span>
          <h3>Prompts do not ship outcomes.</h3>
          <p>In production, the first interpretation can drift into an unexpected result. Connect the senior-architect steps below to protect the desired result.</p>
        </div>
        <img loading="lazy" decoding="async" className="puzzle-unfortunately-wizard" src="/images/wizard-programmer-sad.webp" alt="A sad programmer wizard after a spell went wrong" />
      </div>
    </div>

    <div className="puzzle-board">
      <div className="puzzle-builder">
        <div className="puzzle-builder-head"><div><span className="wizard-card-label"><span>01</span>Available actions</span><h3>Choose and connect the safe path.</h3><small className="puzzle-builder-hint">Drag cards into the sequence, or click to add.</small></div></div>
        <div className="puzzle-action-grid" aria-label="Available production actions">
          {availableActions.filter(action => !sequence.includes(action.id)).map(action => <button key={action.id} className={`puzzle-action ${dragging === action.id ? "is-dragging" : ""}`} draggable onDragStart={event => { setDragging(action.id); event.dataTransfer.setData("text/plain", action.id); }} onDragEnd={() => { setDragging(null); setDragOverIndex(null); }} onClick={() => placeAction(action.id)}><PuzzleActionIcon id={action.id} /><span><strong>{action.label}</strong><small>{action.detail}</small></span><code>{action.code}</code></button>)}
        </div>
      </div>

      <div className={`puzzle-sequence-panel ${lockedPrefixLength > 0 ? "has-verified" : ""} ${result === "success" ? "is-verified" : ""}`}>
        <div className="puzzle-builder-head"><div><span className="wizard-card-label"><span>02</span>Connected sequence</span><h3>Drop the steps here.</h3><small className="puzzle-builder-hint">Drop onto a card to insert before it. Drop at the end to append.</small></div><button className="puzzle-reset" onClick={resetPuzzle}><RotateCcw size={14} />Reset</button></div>
        <div className="puzzle-sequence" aria-label="Connected production sequence">
          {sequence.length === 0 ? <div className={`puzzle-drop-zone ${dragOverIndex === 0 ? "is-target" : ""}`} onDragEnter={() => dragging && setDragOverIndex(0)} onDragOver={event => { event.preventDefault(); if (dragging) setDragOverIndex(0); }} onDrop={event => dropAction(event, 0)}>Drop any step here</div> : <>
            {sequence.map((id, index) => {
              const action = puzzleActions.find(item => item.id === id);
              const locked = index < lockedPrefixLength;
              return <div key={id} className={`puzzle-sequence-item ${locked ? "is-correct" : ""} ${dragOverIndex === index ? "is-target" : ""}`} onDragEnter={() => dragging && index >= lockedPrefixLength && setDragOverIndex(index)} onDragOver={event => { event.preventDefault(); if (dragging && index >= lockedPrefixLength) setDragOverIndex(index); }} onDrop={event => dropAction(event, index)}>{action && <button className="puzzle-placed" disabled={locked} draggable={!locked} onDragStart={event => { setDragging(action.id); setDragOverIndex(index); event.dataTransfer.setData("text/plain", action.id); }} onDragEnd={() => { setDragging(null); setDragOverIndex(null); }} onClick={() => removeAction(action.id)} aria-label={`${locked ? "Verified and locked" : "Drag to reorder or click to remove"} ${action.label}`} title={locked ? "Verified step · locked" : "Drag to reorder or click to remove"}><PuzzleActionIcon id={action.id} locked={locked} /><span><strong>{action.label}</strong><small>{action.detail}</small></span><code>{action.code}</code></button>}</div>;
            })}
            {sequence.length < puzzleActions.length && <div className={`puzzle-drop-zone puzzle-drop-zone-end ${dragOverIndex === sequence.length ? "is-target" : ""}`} onDragEnter={() => dragging && setDragOverIndex(sequence.length)} onDragOver={event => { event.preventDefault(); if (dragging) setDragOverIndex(sequence.length); }} onDrop={event => dropAction(event, sequence.length)}>Drop another step here</div>}
          </>}
        </div>
        <div className="puzzle-controls"><p aria-live="polite"><span className={`puzzle-status-dot puzzle-status-dot-${result}`} />{status}</p><div className="puzzle-control-buttons"><button className="puzzle-hint-button" onClick={askForHint}><span className="puzzle-andrei-avatar" aria-hidden="true"><img loading="lazy" decoding="async" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" /></span>Ask Andrei for a hint</button><button className="puzzle-check" onClick={checkSequence} disabled={sequence.length === 0}><Check size={16} />Ship to production</button></div></div>
        {hint && <div className={`puzzle-hint-card ${lockedPrefixLength > 0 ? "is-encouraging" : ""}`} role="status">
          <span className="puzzle-andrei-avatar puzzle-andrei-avatar-card"><img loading="lazy" decoding="async" src="/images/andrei-tekhtelev-avatar-240.webp" alt="Andrei" /></span>
          <div className="puzzle-hint-bubble"><strong>Andrei’s hint</strong><p>{hint}</p></div>
        </div>}
      </div>
    </div>

    <div className={`puzzle-result puzzle-result-${result}`}>
      <div className="puzzle-result-copy">
        <span className="wizard-card-label"><span>03</span>{result === "success" ? "Verified outcome" : result === "failure" ? "Intermediate output" : "Outcome checkpoint"}</span>
        <h3>{result === "success" ? "The storm arrived." : result === "failure" && failure ? failure.title : "The result is waiting on your architecture."}</h3>
        <p>{result === "success" ? "The programmer is under an umbrella, the storm is beautiful and the contract survived the journey." : result === "failure" && failure ? failure.cause : "A senior AI wizard does not ship a confident guess. Connect the production steps, then ship when ready."}</p>
        {result === "success" && <div className="wizard-final-checks"><span><Check size={15} />Intent preserved</span><span><Check size={15} />State confirmed</span></div>}
        {result === "success" && <div className="puzzle-architect-contrast" aria-label="What separates a good AI architect from a bad AI architect">
          <div className="puzzle-architect-side puzzle-architect-good"><strong><ShieldCheck size={14} />Good AI architect</strong><p>Names the outcome, grounds decisions, sets boundaries and verifies reality.</p></div>
          <div className="puzzle-architect-side puzzle-architect-bad"><strong><WandSparkles size={14} />Bad AI architect</strong><p>Trusts the prompt, ships the first output and skips the final check.</p></div>
        </div>}
      </div>
      <div className={`puzzle-result-art puzzle-result-art-progress-${outcomeProgress} ${outcomeGoat ? `puzzle-result-art-goat-${outcomeGoat.id}` : "puzzle-result-art-idle"}`}>
        {result === "success" && outcomeGoat ? <><img loading="lazy" decoding="async" className="puzzle-success-scene" src="/images/programmer-under-umbrella-storm-banner-ai-logos.webp" alt="AI wizard standing under an umbrella in a storm while coding" /><span className="puzzle-success-goat-speech"><span className="puzzle-success-goat-bubble">In production, a verified sequence protects the original intent, confirms the outcome and keeps the wrong result from shipping.</span><span className="puzzle-success-goat-avatar"><img loading="lazy" decoding="async" src={outcomeGoat.image} alt={outcomeGoat.alt} /></span></span></> : <><div className="puzzle-sky" aria-hidden="true"><img loading="lazy" decoding="async" className="puzzle-sky-layer puzzle-sky-layer-clear" src="/images/puzzle-sky-clear.webp" alt="" /><img loading="lazy" decoding="async" className="puzzle-sky-layer puzzle-sky-layer-cloudy" src="/images/puzzle-sky-cloudy.webp" alt="" /><img loading="lazy" decoding="async" className="puzzle-sky-layer puzzle-sky-layer-storm" src="/images/puzzle-sky-storm.webp" alt="" /></div><div className="puzzle-result-stage"><div className="puzzle-result-surface" aria-hidden="true" /><img loading="lazy" decoding="async" className={`puzzle-result-wizard ${outcomeGoat ? "puzzle-result-wizard-result" : "puzzle-result-wizard-idle"}`} src={outcomeGoat ? "/images/wizard-programmer-bewildered-clean.webp" : "/images/wizard-programmer-meditating-coding.webp"} alt={outcomeGoat ? "Bewildered AI wizard looking at the goat with both hands raised" : "Focused AI wizard levitating in a lotus position while coding"} />{outcomeGoat && <img loading="lazy" decoding="async" className={`puzzle-result-goat puzzle-result-goat-${outcomeGoat.id}`} src={outcomeGoat.image} alt={outcomeGoat.alt} />}</div></>}
      </div>
    </div>
  </div>;
}

type OutcomeVisualVariant = "stable" | "chaos" | "blocked";

type FlowVisualId = "evidence" | "prompt" | "investigate" | "action" | "verify" | "monitor"
  | "plumbing-map" | "plumbing-triage" | "plumbing-dispatch" | "plumbing-verify" | "plumbing-launch"
  | "plumbing-prompt" | "plumbing-infer" | "plumbing-connect"
  | "code-context" | "code-risk" | "code-evidence" | "code-approve" | "code-shortcut" | "code-scan" | "code-shortcut-approve";

const flowImageSources: Record<FlowVisualId, string> = {
  evidence: "/images/flow-cards/evidence.webp",
  prompt: "/images/flow-cards/prompt.webp",
  investigate: "/images/flow-cards/investigate.webp",
  action: "/images/flow-cards/action.webp",
  verify: "/images/flow-cards/verify.webp",
  monitor: "/images/flow-cards/monitor.webp",
  "plumbing-map": "/images/flow-cards/tasks/plumbing-map.webp",
  "plumbing-triage": "/images/flow-cards/tasks/plumbing-triage.webp",
  "plumbing-dispatch": "/images/flow-cards/tasks/plumbing-dispatch.webp",
  "plumbing-verify": "/images/flow-cards/tasks/plumbing-verify.webp",
  "plumbing-launch": "/images/flow-cards/tasks/plumbing-launch.webp",
  "plumbing-prompt": "/images/flow-cards/tasks/plumbing-prompt.webp",
  "plumbing-infer": "/images/flow-cards/tasks/plumbing-infer.webp",
  "plumbing-connect": "/images/flow-cards/tasks/plumbing-connect.webp",
  "code-context": "/images/flow-cards/tasks/code-context.webp",
  "code-risk": "/images/flow-cards/tasks/code-risk.webp",
  "code-evidence": "/images/flow-cards/tasks/code-evidence.webp",
  "code-approve": "/images/flow-cards/tasks/code-approve.webp",
  "code-shortcut": "/images/flow-cards/tasks/code-shortcut.webp",
  "code-scan": "/images/flow-cards/tasks/code-scan.webp",
  "code-shortcut-approve": "/images/flow-cards/tasks/code-shortcut-approve.webp",
};

function flowVisualFor(title: string, code: string): FlowVisualId {
  const text = `${title} ${code}`.toLowerCase();
  if (/(prompt|summary)/.test(text)) return "prompt";
  if (/(incident → invariant|trace \+ db|coverage \+ policy|diff \+ intent)/.test(text)) return "evidence";
  if (/(verify|evidence|tests|evals|fixture|request)/.test(text)) return "verify";
  if (/(launch|watch|monitor|rollout|rollback|release)/.test(text)) return "monitor";
  if (/(dispatch|connect|implement|patch|booking|approve)/.test(text)) return "action";
  if (/(isolate|guess|infer|challenge|failure|scan|reconstruct|incident|first output)/.test(text)) return "investigate";
  return "evidence";
}

function taskFlowVisualFor(scenarioId: GuardrailScenarioId, title: string, code: string): FlowVisualId {
  const text = `${title} ${code}`.toLowerCase();
  if (scenarioId === "plumbing-assistant") {
    if (/(operating reality|map the service|coverage \+ policy)/.test(text)) return "plumbing-map";
    if (/(define triage|intent \+ handoff)/.test(text)) return "plumbing-triage";
    if (/(dispatch safely|bookingid \+ ack)/.test(text)) return "plumbing-dispatch";
    if (/(verify operations|fixtures \+ evals)/.test(text)) return "plumbing-verify";
    if (/(launch with signals|metrics \+ handoff)/.test(text)) return "plumbing-launch";
    if (/(start with a prompt|prompt only|prompt → answer)/.test(text)) return "plumbing-prompt";
    if (/(infer|model guess)/.test(text)) return "plumbing-infer";
    if (/(connect|text → action)/.test(text)) return "plumbing-connect";
  }
  if (scenarioId === "code-review") {
    if (/(review the change in context|read the change in context|diff \+ intent)/.test(text)) return "code-context";
    if (/(challenge failure modes|edges \+ tests)/.test(text)) return "code-risk";
    if (/(request evidence|tests \+ traces)/.test(text)) return "code-evidence";
    if (/(approve the release|rollout \+ rollback)/.test(text)) return "code-approve";
    if (/(generated summary|diff → summary|summary → lgtm)/.test(text)) return "code-shortcut";
    if (/(scan|happy path)/.test(text)) return "code-scan";
    if (/(approve|lgtm too soon)/.test(text)) return "code-shortcut-approve";
  }
  return flowVisualFor(title, code);
}

function BugIcon({ kind = "round", dead = false }: { kind?: "round" | "long" | "tiny" | "winged"; dead?: boolean }) {
  return <svg className={`bug-icon bug-icon-${kind} ${dead ? "bug-icon-dead" : ""}`} viewBox="0 0 70 70" aria-hidden="true">
    <path className="bug-leg bug-leg-one" d="M22 28 8 19M21 37 5 37M23 46 10 56M48 28 62 19M49 37 65 37M47 46 60 56" />
    <path className="bug-antenna" d="M29 13 21 5M41 13 49 5" />
    <ellipse className="bug-body" cx="35" cy="37" rx="14" ry="19" />
    <circle className="bug-head" cx="35" cy="17" r="9" />
    <path className="bug-seam" d="M35 23v28" />
    <circle className="bug-eye" cx="31" cy="15" r="1.6" />
    <circle className="bug-eye" cx="39" cy="15" r="1.6" />
    {kind === "winged" && <path className="bug-wing" d="M23 29c-14-9-19 8-5 18M47 29c14-9 19 8 5 18" />}
    {dead && <path className="bug-cross" d="M12 12 58 58M58 12 12 58" />}
  </svg>;
}

function PlumbingOutcomeVisual({ variant }: { variant: "stable" | "chaos" }) {
  const isStable = variant === "stable";
  const target = isStable ? 100 : 67;
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    setProgress(0);
    const timer = window.setInterval(() => {
      setProgress(current => {
        if (current >= target) {
          window.clearInterval(timer);
          return current;
        }
        const increment = isStable ? 3 : current < 45 ? 3 : 1;
        return Math.min(target, current + increment);
      });
    }, isStable ? 75 : 95);
    return () => window.clearInterval(timer);
  }, [isStable, target]);

  const reachedTarget = progress >= target;
  const buildStatus = isStable ? progress >= 58 ? "PASS" : progress >= 25 ? "TESTING" : "BUILDING" : progress >= 34 ? "PASS" : progress >= 25 ? "TESTING" : "BUILDING";
  const releaseStatus = isStable ? reachedTarget ? "LIVE" : progress >= 58 ? "DEPLOYING" : "WAITING" : reachedTarget ? "REWORK" : progress >= 45 ? "BUGS" : "WAITING";
  const reviewStatus = isStable ? reachedTarget ? "5 / 5" : "PENDING" : reachedTarget ? "1.8 / 5" : "PENDING";
  const progressCaption = isStable ? reachedTarget ? "Production deployment" : progress >= 58 ? "Build → deploy" : progress >= 25 ? "Running tests" : "Building" : reachedTarget ? "Stalled by bug rework" : progress >= 45 ? "Bug triage" : progress >= 25 ? "Running tests" : "Building";

  return <div className={`plumbing-outcome plumbing-outcome-${variant}`} aria-label={isStable ? "Delivery reached production with positive reviews" : "Delivery stalled at sixty-seven percent because bugs created rework"}>
    <div className="plumbing-outcome-head"><span>DELIVERY TRACK</span><strong>{progress}%</strong></div>
    <div className="plumbing-progress-track"><span className="plumbing-progress-fill" style={{ width: `${progress}%` }} />{!isStable && <span className="plumbing-progress-rework" />}</div>
    <div className="plumbing-progress-caption"><span>{progressCaption}</span><strong>{isStable ? reachedTarget ? "PRODUCTION" : progress >= 58 ? "DEPLOYING" : progress >= 25 ? "TESTING" : "BUILDING" : reachedTarget ? "STRETCHED" : progress >= 45 ? "REWORK" : progress >= 25 ? "TESTING" : "BUILDING"}</strong></div>
    <div className="plumbing-outcome-events" aria-label="Delivery checkpoints">
      <span className="plumbing-outcome-event"><i /> <span>Build + tests</span><strong>{buildStatus}</strong></span>
      <span className="plumbing-outcome-event"><i /> <span>{isStable ? "Deploy to production" : "Bug triage"}</span><strong>{releaseStatus}</strong></span>
      <span className="plumbing-outcome-event"><i /> <span>{isStable ? "User review" : "Customer reviews"}</span><strong>{reviewStatus}</strong></span>
    </div>
  </div>;
}

function PlumbingFeedback({ variant }: { variant: "stable" | "chaos" }) {
  const isStable = variant === "stable";

  return <div className={`plumbing-feedback plumbing-feedback-${variant}`} aria-label={isStable ? "Manager message and positive customer review" : "Angry manager message and negative customer review"}>
    <article className="plumbing-feedback-card plumbing-feedback-manager">
      <div className="plumbing-manager-message"><span className="plumbing-feedback-avatar"><img loading="lazy" decoding="async" src="/images/manager-assignment-avatar.webp" alt="" /></span><div className="plumbing-manager-bubble"><small>MESSAGE FROM MANAGER</small><strong>{isStable ? "Good job — shipped cleanly." : "This still isn't ready."}</strong><p>{isStable ? "The handoff was clear and the release landed without surprises." : "Why are customers still waiting? We need to fix the rework before release."}</p></div></div>
    </article>
    <article className="plumbing-feedback-card plumbing-feedback-review">
      <div className="plumbing-feedback-head"><span className="plumbing-feedback-rating">{isStable ? "★★★★★" : "★☆☆☆☆"}</span><span><small>APP STORE REVIEW</small><strong>{isStable ? "Homeowner in Toronto" : "Homeowner in Toronto"}</strong></span></div>
      <div className="plumbing-app-review-meta"><span>{isStable ? "5.0" : "1.8"} · {isStable ? "Version 1.0" : "Version 0.3"}</span><span>{isStable ? "2 days ago" : "2 days ago"}</span></div>
      <p>“{isStable ? "The assistant understood my issue and got me to the right local team." : "The booking promise did not hold. I had to call again."}”</p>
    </article>
  </div>;
}

function CodeReviewOutcomeVisual({ variant }: { variant: OutcomeVisualVariant }) {
  const isStable = variant === "stable";
  const checks = isStable
    ? [["Intent ↔ diff", "aligned"], ["Failure modes", "5 checked"], ["Rollout + rollback", "owned"]]
    : [["Intent ↔ diff", "missing"], ["Failure modes", "skipped"], ["Rollout + rollback", "unknown"]];

  return <div className={`review-board review-board-${variant}`} aria-label={isStable ? "Pull request review is ready to merge" : "Pull request review is missing evidence"}>
    <div className="review-board-top"><span className="review-board-repo"><i />PR #1842</span><span className="review-board-state">{isStable ? "READY TO MERGE" : "NEEDS EVIDENCE"}</span></div>
    <div className="review-board-title"><span>CHANGESET</span><strong>{isStable ? "Protect invoice writes" : "Add a quick guard"}</strong></div>
    <div className="review-board-branch"><code>feature/idempotency</code><span>→</span><code>production</code></div>
    <div className="review-board-checks">{checks.map(([label, status]) => <div className="review-board-check" key={label}><span className="review-check-icon">{isStable ? <Check size={12} /> : "!"}</span><span>{label}</span><strong>{status}</strong></div>)}</div>
    <div className="review-board-footer"><span>{isStable ? "3 review gates passed" : "3 questions still open"}</span><strong>{isStable ? "APPROVE" : "HOLD"}</strong></div>
  </div>;
}

function ReviewOutcomeVisual({ scenarioId, variant }: { scenarioId: GuardrailScenarioId; variant: OutcomeVisualVariant }) {
  if (scenarioId === "plumbing-assistant") return <PlumbingOutcomeVisual variant={variant === "stable" ? "stable" : "chaos"} />;

  const isBugFix = scenarioId === "bug-fix";
  const isCodeReview = scenarioId === "code-review";
  if (isCodeReview) return <CodeReviewOutcomeVisual variant={variant} />;
  const signalLabel = isBugFix ? "Errors / min" : isCodeReview ? "Review risk" : "Release risk";
  const chartPath = variant === "stable" ? "M8 25 C35 20 68 22 101 24 S122 25 132 27 L143 84 C169 85 205 85 242 85" : "M8 78 C24 41 35 84 51 57 S70 87 86 48 S105 76 121 39 S142 82 158 53 S180 72 196 36 S220 66 242 28";
  const caption = variant === "stable" ? isBugFix ? "Duplicate invoices stopped" : isCodeReview ? "Release risk bounded" : "Verified path holding" : variant === "chaos" ? isBugFix ? "New failure modes appearing" : isCodeReview ? "Review risks appearing" : "Exceptions multiplying" : "No unsafe action released";

  return <div className={`outcome-visual outcome-visual-${variant}`} aria-label={caption}>
    <div className="outcome-visual-head"><span><i className="outcome-signal-dot" />LIVE SIGNAL</span><strong>{signalLabel}</strong></div>
    <div className="outcome-chart"><svg viewBox="0 0 250 100" role="img" aria-label={`${signalLabel} chart`}><path className="outcome-chart-grid" d="M8 20H242M8 50H242M8 80H242" /><path className="outcome-chart-line" d={chartPath} /></svg></div>
    {variant === "stable" && isBugFix && <span className="outcome-caught-bug"><img loading="lazy" decoding="async" src="/images/bug-in-jar.webp" alt="Living bug safely caught in a glass jar" /></span>}
    {variant === "chaos" && <div className="outcome-bug-swarm"><span><BugIcon kind="tiny" /></span><span><BugIcon kind="round" /></span><span><BugIcon kind="winged" /></span><span><BugIcon kind="long" /></span><span><BugIcon kind="tiny" /></span></div>}
    {variant === "blocked" && <span className="outcome-blocked-mark"><ShieldCheck size={24} /></span>}
    <span className="outcome-visual-caption">{caption}</span>
  </div>;
}

function RandomAssignmentMachine({ isSpinning, result, spinPlan, hasPulled, luckMessage, onPull }: { isSpinning: boolean; result: RandomAssignmentSelection | null; spinPlan: RandomReelSpin[]; hasPulled: boolean; luckMessage: string; onPull: () => void }) {
  const [visibleLuckMessage, setVisibleLuckMessage] = useState(luckMessage);
  const resultScenario = result ? guardrailScenarios.find(item => item.id === result.scenarioId) : null;
  const ownerLabel = result?.owner === "andrei" ? "Andrei" : "AI-reliant engineer";
  useEffect(() => {
    if (!hasPulled) return;
    setVisibleLuckMessage("");
    let visible = 0;
    const increment = Math.max(1, Math.ceil(luckMessage.length / 34));
    const timer = window.setInterval(() => {
      visible = Math.min(luckMessage.length, visible + increment);
      setVisibleLuckMessage(luckMessage.slice(0, visible));
      if (visible >= luckMessage.length) window.clearInterval(timer);
    }, 38);
    return () => window.clearInterval(timer);
  }, [hasPulled, luckMessage]);
  return <div className={`random-assignment ${isSpinning ? "is-randomizing" : ""}`}>
    <div className="random-assignment-head">
      <span className="section-eyebrow"><Sparkles size={14} aria-hidden="true" />Random task + assignee</span>
      <p>Let the machine choose both. Pull the lever and watch the AI tools spin.</p>
    </div>
    <div className="random-machine-stage">
      <div className="random-machine-controls">
        <div className="random-machine-visual">
          <img loading="lazy" decoding="async" className="random-machine-art" src="/images/random-task-slot-machine.webp" alt="Interactive AI task slot machine" />
          <div className="random-reels" aria-hidden="true">
            {[0, 1, 2].map(index => {
              const settledTool = randomToolById(result?.tools[index] ?? randomToolSymbols[index].id);
              const settledIndex = randomToolSymbols.findIndex(tool => tool.id === settledTool.id);
              const previousTool = randomToolSymbols[(settledIndex - 1 + randomToolSymbols.length) % randomToolSymbols.length];
              const nextTool = randomToolSymbols[(settledIndex + 1) % randomToolSymbols.length];
              const reelTools = isSpinning ? [...randomToolSymbols, ...randomToolSymbols, ...randomToolSymbols] : [previousTool, settledTool, nextTool];
              const spin = spinPlan[index] ?? spinPlan[0];
              const spinStyle = { "--random-reel-duration": `${spin.duration}s`, "--random-reel-delay": `${spin.delay}s`, "--random-reel-mid": `-${Math.round(spin.distance * 0.34)}%`, "--random-reel-near": `-${Math.round(spin.distance * 0.72)}%`, "--random-reel-late": `-${Math.round(spin.distance * 0.92)}%`, "--random-reel-distance": `-${spin.distance}%` } as CSSProperties;
              return <div className="random-reel-window" key={index}><div className={`random-reel-strip random-reel-strip-${index} ${isSpinning ? "" : "is-settled"}`} style={spinStyle}>
                {reelTools.map((tool, toolIndex) => <span className={`random-reel-symbol ${tool.className}`} key={`${tool.id}-${toolIndex}`}><img loading="lazy" decoding="async" className="random-tool-logo" src={tool.logo} alt="" /><small>{tool.label}</small></span>)}
              </div></div>;
            })}
          </div>
          <button className="random-machine-lever" type="button" onClick={onPull} disabled={isSpinning} aria-label={isSpinning ? "Random selection in progress" : hasPulled ? "Pull the random task and assignee lever again" : "Pull the random task and assignee lever"}><span>Pull</span></button>
        </div>
        <div className="random-machine-actions">
          {!hasPulled && !isSpinning && <button className="random-pull-button" type="button" onClick={onPull}><ArrowDownLeft size={16} aria-hidden="true" /><span>Pull the lever</span></button>}
          {hasPulled && !isSpinning && <button className="random-pull-button random-pull-button-again" type="button" onClick={onPull}><RotateCcw size={16} aria-hidden="true" /><span>Pull again</span></button>}
        </div>
      </div>
      {hasPulled && <div className="random-luck-message" role="status" aria-live="polite">
        <span className="random-luck-avatar"><img loading="lazy" decoding="async" src="/images/manager-assignment-avatar.webp" alt="Engineering manager" /></span>
        <span className="random-luck-bubble"><small>ENGINEERING MANAGER</small><strong>{visibleLuckMessage || "Thinking…"}<span className="random-luck-typing-caret" aria-hidden="true" /></strong><span className="random-luck-bubble-tail" aria-hidden="true" /></span>
      </div>}
      {result && resultScenario && <div className="random-assignment-result has-result" aria-live="polite" aria-atomic="true"><div className="random-result-identity" aria-hidden="true"><span className="random-result-icon random-result-task"><img loading="lazy" decoding="async" src={scenarioImageSources[resultScenario.id]} alt="" /></span><span className="random-result-plus">+</span><span className="random-result-icon random-result-developer">{result.owner === "andrei" ? <img loading="lazy" decoding="async" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" /> : <Bot size={20} />}</span></div><div className="random-result-copy"><span>Selected task</span><strong>{resultScenario.label}</strong><small>Assigned developer · {ownerLabel}</small></div></div>}
    </div>
  </div>;
}

function Architecture() {
  const architectureRef = useRef<HTMLElement>(null);
  const [scenarioId, setScenarioId] = useState<GuardrailScenarioId>("bug-fix");
  const [owner, setOwner] = useState<ReviewOwner | null>(null);
  const [activePhase, setActivePhase] = useState(-1);
  const [runId, setRunId] = useState(0);
  const [hasEntered, setHasEntered] = useState(false);
  const [typedAssignment, setTypedAssignment] = useState(guardrailScenarios[0].assignment);
  const [isRandomizing, setIsRandomizing] = useState(false);
  const [randomSelection, setRandomSelection] = useState<RandomAssignmentSelection | null>(null);
  const [hasPulledRandomLever, setHasPulledRandomLever] = useState(false);
  const [randomLuckMessage, setRandomLuckMessage] = useState(managerLuckMessages["bug-fix"][0]);
  const [randomSpinPlan, setRandomSpinPlan] = useState<RandomReelSpin[]>([
    { duration: 1.72, delay: 0, distance: 60 },
    { duration: 1.96, delay: 0.12, distance: 64 },
    { duration: 2.18, delay: 0.24, distance: 58 },
  ]);
  const randomTimer = useRef<number | null>(null);
  const scenario = guardrailScenarios.find(item => item.id === scenarioId) ?? guardrailScenarios[0];
  const selectedOwner = owner ?? "prompt-only";
  const review = scenario.reviews[selectedOwner];
  const completionPhase = review.blockedStep ?? review.steps.length - 1;
  const isRunning = activePhase >= 0 && activePhase <= completionPhase;
  const isComplete = owner !== null && activePhase > completionPhase;
  const isTypingAssignment = typedAssignment.length < scenario.assignment.length;

  useEffect(() => {
    setTypedAssignment("");
    let nextCharacter = 0;
    const timer = window.setInterval(() => {
      nextCharacter += 1;
      setTypedAssignment(scenario.assignment.slice(0, nextCharacter));
      if (nextCharacter >= scenario.assignment.length) window.clearInterval(timer);
    }, 22);
    return () => window.clearInterval(timer);
  }, [scenario.assignment]);

  useEffect(() => {
    const section = architectureRef.current;
    if (!section) return;
    if (!("IntersectionObserver" in window)) {
      setHasEntered(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setHasEntered(true);
        observer.disconnect();
      }
    }, { threshold: 0.2 });
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setTimeout(() => {
      setActivePhase(current => current >= completionPhase ? completionPhase + 1 : current + 1);
    }, 760);
    return () => window.clearTimeout(timer);
  }, [activePhase, completionPhase, isRunning, runId]);

  useEffect(() => () => {
    if (randomTimer.current !== null) window.clearTimeout(randomTimer.current);
  }, []);

  const chooseScenario = (id: GuardrailScenarioId) => {
    if (isRandomizing) return;
    setScenarioId(id);
    setOwner(null);
    setActivePhase(-1);
    setRandomSelection(null);
  };

  const chooseOwner = (nextOwner: ReviewOwner) => {
    if (isRandomizing) return;
    setOwner(nextOwner);
    setActivePhase(0);
    setRunId(value => value + 1);
    setRandomSelection(null);
  };

  const runScenario = () => {
    if (!owner) return;
    setActivePhase(0);
    setRunId(value => value + 1);
  };

  const pullRandomLever = () => {
    if (isRandomizing) return;
    setHasPulledRandomLever(true);
    const nextScenario = guardrailScenarios[Math.floor(Math.random() * guardrailScenarios.length)];
    setRandomLuckMessage(current => pickManagerLuckMessage(nextScenario.id, current));
    const nextOwner: ReviewOwner = Math.random() > 0.5 ? "andrei" : "prompt-only";
    const tools = [0, 1, 2].map(() => randomToolSymbols[Math.floor(Math.random() * randomToolSymbols.length)].id);
    const nextSpinPlan = [0, 1, 2].map(index => ({
      duration: 1.55 + Math.random() * 0.55 + index * 0.08,
      delay: index * 0.1 + Math.random() * 0.16,
      distance: 720 + Math.random() * 260 + index * 40,
    }));
    const spinDuration = Math.max(...nextSpinPlan.map(spin => spin.duration + spin.delay));
    setRandomSpinPlan(nextSpinPlan);
    setIsRandomizing(true);
    setRandomSelection(null);
    setOwner(null);
    setActivePhase(-1);
    randomTimer.current = window.setTimeout(() => {
      setScenarioId(nextScenario.id);
      setOwner(nextOwner);
      setRandomSelection({ scenarioId: nextScenario.id, owner: nextOwner, tools });
      setActivePhase(0);
      setRunId(value => value + 1);
      setIsRandomizing(false);
      randomTimer.current = null;
    }, Math.ceil((spinDuration + 0.16) * 1000));
  };

  return <>
    <section ref={architectureRef} className={`architecture-section ${hasEntered ? "is-visible" : ""}`} id="architecture">
      <div className="architecture-heading"><div><div className="section-eyebrow"><ShieldCheck size={15} />Architecture walkthrough</div><h2>Review the work.<br /><em>Protect the release.</em></h2></div><div><p>Give the same engineering task to Andrei or to an engineer who over-relies on AI, then compare the consequences.</p><span className="architecture-label">Choose a task · assign an owner · inspect the decisions</span></div></div>
      <div className="architecture-playground">
        <div className="manager-message" aria-live="polite">
          <div className="manager-avatar-column"><span className="manager-avatar"><img loading="lazy" decoding="async" src="/images/manager-assignment-avatar.webp" alt="Engineering manager" /></span><span className="manager-presence"><i />online</span></div>
          <div className="manager-bubble"><div className="manager-bubble-meta"><span><Mail size={13} />FROM YOUR ENGINEERING MANAGER</span><small>just now</small></div><strong>New task · choose an owner</strong><p>{typedAssignment}{isTypingAssignment && <span className="manager-typing-caret" aria-hidden="true" />}</p><span className="manager-bubble-tail" aria-hidden="true" /></div>
        </div>
        <div className="task-assignment" aria-live="polite">
          <div className="task-assignment-copy"><span className="task-assignment-kicker">Assignment brief <small>Same task · two possible paths</small></span><strong>{scenario.assignment}</strong><p>Who should own this task? Choose an engineer and watch the investigation unfold.</p></div>
        </div>
        <div className="playground-controls">
          <RandomAssignmentMachine isSpinning={isRandomizing} result={randomSelection} spinPlan={randomSpinPlan} hasPulled={hasPulledRandomLever} luckMessage={randomLuckMessage} onPull={pullRandomLever} />
          <div className="manual-assignment">
            <div className="playground-divider" aria-hidden="true"><span>OR</span></div>
            <div className="manual-assignment-heading"><span className="section-eyebrow"><SearchCheck size={14} />Choose manually</span><p>Select the task and owner yourself, then start the review.</p></div>
            <div className="scenario-switcher" role="group" aria-label="Choose a task to review"><div className="control-heading"><span className="control-heading-title"><SearchCheck size={17} aria-hidden="true" />Review task</span><p>Pick the situation you want to inspect.</p></div>{orderedGuardrailScenarios.map(item => <button key={item.id} disabled={isRandomizing} className={`scenario-option scenario-option-${item.reviews[selectedOwner].tone} ${scenario.id === item.id ? "selected" : ""}`} aria-pressed={scenario.id === item.id} onClick={() => chooseScenario(item.id)}><span className="scenario-thumb"><img loading="lazy" decoding="async" src={scenarioImageSources[item.id]} alt="" aria-hidden="true" /></span><span className="scenario-option-copy"><span>{item.label}</span></span></button>)}</div>
            <div className="review-controls"><div className="task-owner-picker" role="group" aria-label="Choose who owns the task"><div className="control-heading"><span className="control-heading-title"><Bot size={17} aria-hidden="true" />Assign the task</span><p>Choose once. The review starts immediately.</p></div><button disabled={isRandomizing} className={`task-owner-option ${owner === "andrei" ? "selected" : ""}`} aria-pressed={owner === "andrei"} onClick={() => chooseOwner("andrei")}><img loading="lazy" decoding="async" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" aria-hidden="true" /><span><strong>Andrei</strong><small>Context, evidence and guardrails</small></span><Check size={16} aria-hidden="true" /></button><button disabled={isRandomizing} className={`task-owner-option ${owner === "prompt-only" ? "selected prompt-only" : ""}`} aria-pressed={owner === "prompt-only"} onClick={() => chooseOwner("prompt-only")}><span className="task-owner-icon"><Bot size={18} aria-hidden="true" /></span><span><strong>Engineer who over-relies on AI</strong><small>First answer, shallow verification</small></span><Sparkles size={16} aria-hidden="true" /></button></div><div className="review-action"><span>{owner ? "The decision path is ready to inspect." : "Select an owner to reveal the decision path."}</span>{owner && <button className="architecture-run-button" onClick={runScenario} disabled={isRunning || isRandomizing}><Play size={15} />{isRunning ? "Reviewing…" : isComplete ? "Replay this path" : "Run architecture review"}</button>}</div></div>
          </div>
        </div>
      </div>
      <div className={`simulation-status simulation-status-${isRunning || isComplete ? review.tone : "idle"} ${isRunning ? "is-running" : ""}`} aria-live="polite"><span className="simulation-status-dot" />{isComplete ? review.verdict : isRunning ? `RUNNING · ${review.steps[Math.min(activePhase, review.steps.length - 1)].name.toUpperCase()}` : owner ? "READY · review is queued" : "WAITING · choose an owner to reveal the solution"}</div>
      <div className={`architecture-flow ${activePhase < 0 ? "architecture-flow-initial" : ""}`} aria-label="Review stages">
        {owner === null ? <article className="architecture-question-card architecture-owner-prompt" role="status"><span className="architecture-empty-question" aria-hidden="true">?</span><span className="architecture-empty-label">Choose who owns the task<br /><small>The solution appears here next.</small></span></article> : <><article className="architecture-step architecture-strategy is-revealed"><span className="step-top"><span>01</span><span className="architecture-strategy-label">Initial strategy</span></span><span className="architecture-step-art"><img loading="lazy" decoding="async" src={flowImageSources[taskFlowVisualFor(scenario.id, review.strategy.title, review.strategy.code)]} alt="" aria-hidden="true" /></span><strong>{review.strategy.title}</strong><p>{review.strategy.body}</p><code>{review.strategy.code}</code></article>
        {activePhase < 0 ? <article className="architecture-question-card" role="status"><span className="architecture-empty-question">?</span><span className="architecture-empty-label">Run the review to reveal the full approach</span></article> : <>
          {review.steps.slice(0, Math.min(activePhase + 1, completionPhase + 1)).map((step, index, visibleSteps) => {
            const blocked = review.blockedStep === index && (activePhase >= index || isComplete);
            const processing = isRunning && activePhase === index;
            const passed = activePhase > index && !blocked;
            return <article key={step.name} className={`architecture-step is-revealed ${processing ? "is-processing" : ""} ${passed ? "is-passed" : ""} ${blocked ? "is-blocked" : ""} ${blocked && review.tone === "unverified" ? "is-unverified" : ""}`}><span className="architecture-pulse" aria-hidden="true" /><span className="step-top"><span>0{index + 2}</span>{(!isComplete || index < visibleSteps.length - 1) && <ArrowRight size={18} />}</span><span className="architecture-step-art"><img loading="lazy" decoding="async" src={flowImageSources[taskFlowVisualFor(scenario.id, step.name, step.code)]} alt="" aria-hidden="true" /></span><strong>{step.name}</strong><p>{step.body}</p><code>{step.code}</code>{blocked && <span className="step-verdict">{review.tone === "unverified" ? "UNVERIFIED" : "BLOCKED"}</span>}</article>;
          })}
          {!isComplete && <article className="architecture-question-card" role="status"><span className="architecture-empty-question">?</span><span className="architecture-empty-label">Next decision</span></article>}
        </>}
        </>}
      </div>
      {isComplete && <div className={`review-outcome review-outcome-${review.tone}`} role="status">
        <div className="review-outcome-copy"><span className="section-eyebrow"><ShieldCheck size={14} />{review.outcome.label}</span><h3>{review.outcome.title}</h3><p>{review.outcome.body}</p><div className="review-outcome-metrics">{review.outcome.metrics.map(metric => <span key={metric}>{metric}</span>)}</div></div>
        <ReviewOutcomeVisual scenarioId={scenario.id} variant={review.tone === "safe" ? "stable" : review.tone === "unverified" ? "chaos" : "blocked"} />
        {scenario.id === "plumbing-assistant" && <PlumbingFeedback variant={review.tone === "safe" ? "stable" : "chaos"} />}
      </div>}
    </section>
    <section className="puzzle-section" id="puzzle">
      <GoatMode />
    </section>
  </>;
}

function FinalCallToAction() {
  return <section className="final-cta" aria-labelledby="final-cta-title">
    <div><div className="section-eyebrow"><ArrowUpRight size={14} />Let’s talk</div><h2 id="final-cta-title">Let’s build something <em>reliable.</em></h2><p>I’m interested in full-stack, applied AI, AI-enabled development and quality-focused engineering roles.</p></div>
    <div className="final-cta-actions"><a className="final-cta-primary" href={emailUrl}><Mail size={19} /><span>Email me</span><ArrowUpRight size={17} /></a><div className="final-cta-secondary"><a href={contactUrl} target="_blank" rel="noreferrer">LinkedIn <ArrowUpRight size={14} /></a><a href={githubUrl} target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={14} /></a></div></div>
  </section>;
}

function LinkedInReviewsCarousel() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  // Until the carousel has taken its start position it scrolls instantly (see startAtMiddleSet).
  const [settled, setSettled] = useState(false);
  const reviewCount = linkedInReviews.length;
  const extendedReviews = [...linkedInReviews, ...linkedInReviews, ...linkedInReviews];

  const stepSize = useCallback(() => {
    const viewport = viewportRef.current;
    const firstCard = viewport?.querySelector<HTMLElement>(".linkedin-review-card");
    if (!firstCard) return 0;
    const gap = Number.parseFloat(window.getComputedStyle(firstCard.parentElement as HTMLElement).gap) || 0;
    return firstCard.getBoundingClientRect().width + gap;
  }, []);

  const move = useCallback((direction: -1 | 1) => {
    const viewport = viewportRef.current;
    const step = stepSize();
    if (!viewport || !step) return;
    const current = Math.round(viewport.scrollLeft / step);
    viewport.scrollTo({
      left: (current + direction) * step,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }, [stepSize]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    // Instant, not the viewport's smooth scroll: the start position is never meant to be seen moving.
    // A smooth scroll at load, even the browser's own snap on first layout, counts as a scroll in
    // Chrome, which then stops recording the page's LCP; and its in-between positions sent onScroll
    // into a re-centering loop. The server markup scrolls instantly until this has happened.
    const startAtMiddleSet = () => {
      const step = stepSize();
      if (step) viewport.scrollTo({ left: step * reviewCount, behavior: "instant" });
    };
    startAtMiddleSet();
    const settle = requestAnimationFrame(() => setSettled(true));
    const onScroll = () => {
      const step = stepSize();
      if (!step) return;
      const rawIndex = Math.round(viewport.scrollLeft / step);
      let logicalIndex = rawIndex;
      if (rawIndex >= reviewCount * 2) {
        logicalIndex = rawIndex - reviewCount;
        viewport.scrollLeft = logicalIndex * step;
      } else if (rawIndex < reviewCount) {
        logicalIndex = rawIndex + reviewCount;
        viewport.scrollLeft = logicalIndex * step;
      }
      setActiveIndex(((logicalIndex % reviewCount) + reviewCount) % reviewCount);
    };
    viewport.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(settle); viewport.removeEventListener("scroll", onScroll); };
  }, [reviewCount, stepSize]);

  useEffect(() => {
    if (isPaused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => move(1), 30000);
    return () => window.clearInterval(timer);
  }, [isPaused, move]);

  return <div className="linkedin-carousel" role="region" aria-roledescription="carousel" aria-label="LinkedIn recommendations">
    <div className="linkedin-carousel-toolbar">
      <div><span className="linkedin-carousel-kicker"><BrandLogo brand="linkedin" />LinkedIn recommendations</span></div>
      <div className="linkedin-carousel-controls">
        <button type="button" className="linkedin-carousel-button" onClick={() => move(-1)} aria-label="Previous recommendation"><ArrowLeft size={17} /></button>
        <button type="button" className="linkedin-carousel-button" onClick={() => move(1)} aria-label="Next recommendation"><ArrowRight size={17} /></button>
      </div>
    </div>
    <div
      className="linkedin-carousel-viewport"
      ref={viewportRef}
      style={settled ? undefined : { scrollBehavior: "auto" }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsPaused(false); }}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="linkedin-carousel-track">
        {extendedReviews.map((review, index) => {
          const isClone = index < reviewCount || index >= reviewCount * 2;
          return <article className="linkedin-review-card" key={`${review.id}-${index}`} aria-hidden={isClone || undefined} aria-roledescription="slide" aria-label={`${(index % reviewCount) + 1} of ${reviewCount}`}>
            <div className="linkedin-review-author">
              <a href={review.href} target="_blank" rel="noreferrer" tabIndex={isClone ? -1 : undefined} aria-label={`Open ${review.name}'s LinkedIn profile`}>
                <img loading="lazy" decoding="async" className="linkedin-review-avatar" src={review.photo} alt={`${review.name}'s LinkedIn profile photo`} />
              </a>
              <div className="linkedin-review-author-copy">
                <a className="linkedin-review-name" href={review.href} target="_blank" rel="noreferrer" tabIndex={isClone ? -1 : undefined}>{review.name}</a>
                <span className="linkedin-review-role">{review.role}</span>
                <span className="linkedin-review-meta">{review.date} · {review.relationship}</span>
              </div>
            </div>
            <p className="linkedin-review-quote">{review.excerpt}</p>
            <a className="linkedin-review-more" href={recommendationsUrl} target="_blank" rel="noreferrer" tabIndex={isClone ? -1 : undefined} aria-label={`Read ${review.name}'s full recommendation on my LinkedIn profile`}>Read full recommendation <ArrowUpRight size={14} /></a>
          </article>;
        })}
      </div>
    </div>
    <div className="linkedin-carousel-footer"><div className="linkedin-carousel-dots" role="tablist" aria-label="Choose recommendation"><span className="sr-only">Choose recommendation</span>{linkedInReviews.map((review, index) => <button type="button" key={review.id} role="tab" aria-selected={activeIndex === index} aria-label={`Show recommendation ${index + 1}: ${review.name}`} onClick={() => { const viewport = viewportRef.current; const step = stepSize(); if (viewport && step) viewport.scrollTo({ left: (reviewCount + index) * step, behavior: "smooth" }); }}><span /></button>)}</div></div>
  </div>;
}

export default function Home() {
  const [activeId, setActiveId] = useState(DEFAULT_PROJECT_ID);
  const [heroAnimationCycle, setHeroAnimationCycle] = useState(0);
  const [device, setDevice] = useState<DevicePreview>("iphone");
  const [appPath, setAppPath] = useState("/login");
  const [progress, setProgress] = useState(0);
  const [previewState, setPreviewState] = useState<PreviewState>("idle");
  const handlePreviewState = useCallback((state: PreviewState) => setPreviewState(state), []);
  const project = projectById(activeId);
  const focusLivePreview = useCallback(() => {
    document.querySelector<HTMLIFrameElement>(".connected-preview-frame")?.focus();
  }, []);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? window.scrollY / max : 0);
      });
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }, []);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("portfolio:project");
      if (saved && saved !== DEFAULT_PROJECT_ID && projects.some(project => project.id === saved)) {
        setActiveId(saved);
        setAppPath(startPathFor(saved));
      }
    } catch { /* private mode */ }
  }, []);
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    // Only on arrival from a link. A reload or back/forward keeps the hash in the URL, and the browser
    // restores where the visitor was; scrolling to the section then would yank them away from it.
    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigation && navigation.type !== "navigate") return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" as const : "smooth" as const;
    // The section above this one grows as the live preview loads, so a single
    // scroll on arrival lands short. Re-settle it a couple of times instead.
    const timers = [120, 600, 1400].map(delay => window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior, block: "start" });
    }, delay));
    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, []);
  const chooseProject = (id: string) => {
    setActiveId(id);
    setAppPath(startPathFor(id));
    try { sessionStorage.setItem("portfolio:project", id); } catch { /* private mode: selection just is not remembered */ }
  };
  const explore = (id = activeId) => { chooseProject(id); document.getElementById("workspace")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); };
  return <div className="site-shell" id="top">
    <a className="skip-link" href="#workspace">Skip to the live projects</a>
    <div className="reading-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
    <header className="site-header"><a className="wordmark" href="#top"><span className="wordmark-avatar"><img className="wordmark-photo" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" aria-hidden="true" /><span className="wordmark-presence" /></span><span className="wordmark-name">ANDREI<br /><b>TEKHTELEV</b></span></a><span className="header-role" aria-label="Full-stack engineer, agentic workflows, applied AI, quality engineering"><span className="header-role-item">FULL-STACK ENGINEER</span><span className="header-role-divider" aria-hidden="true" /><span className="header-role-item">AGENTIC WORKFLOWS</span><span className="header-role-divider" aria-hidden="true" /><span className="header-role-item">APPLIED AI</span><span className="header-role-divider" aria-hidden="true" /><span className="header-role-item">QUALITY ENGINEERING</span></span><nav className="header-contact" aria-label="Contact links"><a href={contactUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn"><BrandLogo brand="linkedin" /><span>LinkedIn</span></a><a href={emailUrl} aria-label="Email Andrei" title="Email Andrei"><Mail size={20} strokeWidth={2.1} aria-hidden="true" /><span>Email</span></a><a href={phoneUrl} aria-label="Call Andrei" title="Call Andrei"><Phone size={20} strokeWidth={2.1} aria-hidden="true" /><span>Call</span></a><a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub"><BrandLogo brand="github" /><span>GitHub</span></a></nav><PauseOffscreen /></header>
    <main>
    <section className="intro" aria-labelledby="hero-title">
      <div className="intro-main">
        <h1 key={heroAnimationCycle} id="hero-title" aria-label="From idea to production. Serious about quality.">
          From <span className="hero-compile-idea-token"><span className="hero-compile-idea">idea</span></span><span className="hero-compile-direction">to</span><span className="hero-compile-production" aria-hidden="true"><span className="hero-compile-production-sizer">production</span><span className="hero-compile-production-outline">production</span><span className="hero-compile-production-fill"><span className="hero-compile-production-first">p</span><span className="hero-compile-production-rest">roduction</span></span></span><span className="hero-compile-period" aria-hidden="true">.</span><br />
          <em>Serious about quality.</em>
        </h1>
        <p className="hero-description">I design and build web, mobile, and AI-powered products. My work spans architecture, implementation, testing, and production support, with AI integrated throughout the development process.</p>
      </div>
      <HeroExplore onExplore={explore} Logo={ProjectLogo} onTourCycle={() => setHeroAnimationCycle((cycle) => cycle + 1)} />
    </section>
    <NearSection id="stack-compare" section={StackCompareTeaser} />
    <NearSection id="performance-lab" section={PerformanceLabTeaser} />
    <NearSection id="technical-challenge" section={ChallengeTeaser} />
    <section className="workspace-section" id="workspace" aria-labelledby="lab-heading"><div className="workspace-section-heading"><div><div className="section-eyebrow"><Layers3 size={14} />Projects</div><h2 id="lab-heading">Explore my <em>projects.</em></h2><p className="workspace-heading-note">Products built for real users and teams—from the first workflow to a reliable production handoff.</p></div></div>
      <nav className="project-rail" aria-label="Choose a live project">{projects.map(item => <button key={item.id} aria-pressed={activeId === item.id} onClick={() => chooseProject(item.id)}><ProjectLogo id={item.id} /><span className="project-copy"><strong>{item.name}</strong><small>{item.summary}</small></span></button>)}</nav>
      <div className="workspace"><section className="workbench" aria-label="Live application preview"><ConnectedSourcePreview project={project} device={device} onDeviceChange={setDevice} onNavigate={setAppPath} onPreviewState={handlePreviewState} /></section><GuidePanel project={project} appPath={appPath} onCoreFlow={focusLivePreview} previewState={previewState} /></div>
    </section>
    {/* Temporarily hidden: AI with guardrails / Fun & magic sections. */}
    {/* <Architecture /> */}
    <NearSection id="engineering-work" section={EngineeringWorkSection} />
    <section className="case-study linkedin-reviews-section" id="recommendations" aria-labelledby="recommendations-heading"><div className="case-study-heading"><div className="section-eyebrow"><BrandLogo brand="linkedin" />What colleagues say</div><h2 id="recommendations-heading">People I’ve<br /><em>worked with.</em></h2><p>Recommendations from teammates and collaborators.</p></div><LinkedInReviewsCarousel /></section>
    <FinalCallToAction />
    </main>
    <footer className="site-footer"><span>© 2026 Andrei Tekhtelev</span><span>Real products. Visible decisions.</span></footer>
  </div>;
}
