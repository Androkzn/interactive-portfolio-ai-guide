"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  analyticsIdentifier,
  portfolioAnalyticsEnabled,
  portfolioPageFeature,
  trackPortfolioEvent,
} from "@/lib/portfolio-analytics";

const controlSelector = [
  "button", "a[href]", "summary",
  'input:is([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"])',
  '[role="button"], [role="link"], [role="tab"], [role="switch"], [role="menuitem"]',
].join(", ");

const sectionSelector = [
  "[data-analytics-feature]", "section[id]", "section[aria-labelledby]", "#guide",
  ".workbench", ".site-header", ".site-footer", "article[id]",
].join(", ");

const sectionFeatures = new Map([
  ["hero-title", "hero"],
  ["stack-compare", "stack_comparison"],
  ["technical-challenge", "technical_challenge"],
  ["performance-lab", "performance_lab"],
  ["workspace", "projects"],
  ["guide", "project_guide"],
  ["recommendations", "recommendations"],
  ["engineering-work", "engineering_work"],
  ["race", "performance_race"],
  ["lab-visit", "race_case_study"],
  ["timelapse", "challenge_replay"],
  ["final-cta-title", "contact"],
]);

function sectionFeature(element: Element): string | undefined {
  const explicit = element.getAttribute("data-analytics-feature");
  if (explicit && analyticsIdentifier.test(explicit)) return explicit;
  if (element.matches(".workbench")) return "project_preview";
  if (element.matches(".site-header")) return "header";
  if (element.matches(".site-footer")) return "footer";
  return sectionFeatures.get(element.id) ??
    sectionFeatures.get(element.getAttribute("aria-labelledby") ?? "");
}

function interactionScope(element: Element): { root: Element; feature: string } {
  for (let section = element.closest(sectionSelector); section; section = section.parentElement?.closest(sectionSelector) ?? null) {
    const feature = sectionFeature(section);
    if (feature) return { root: section, feature };
  }
  return { root: document.body, feature: portfolioPageFeature(window.location.pathname) };
}

function linkDestination(control: Element): string | undefined {
  if (!(control instanceof HTMLAnchorElement)) return;
  let url: URL;
  try {
    url = new URL(control.href);
  } catch {
    return "other_link";
  }
  if (url.protocol === "mailto:") return "email";
  if (url.protocol === "tel:") return "phone";
  if (!["https:", "http:"].includes(url.protocol)) return "other_link";
  if (url.origin === window.location.origin) {
    return sectionFeatures.get(url.hash.slice(1)) ?? portfolioPageFeature(url.pathname);
  }
  if (url.hostname === "github.com") return "github";
  if (["linkedin.com", "www.linkedin.com"].includes(url.hostname)) return "linkedin";
  return "external";
}

function controlType(element: Element): string {
  const role = element.getAttribute("role");
  if (role && ["tab", "switch", "menuitem", "button", "link"].includes(role)) return role;
  if (element instanceof HTMLAnchorElement) return "link";
  if (element instanceof HTMLInputElement) return element.type;
  return element.tagName.toLowerCase();
}

function trackControl(name: string, element: Element, selector: string): void {
  const { root, feature } = interactionScope(element);
  const kind = controlType(element);
  const explicit = element.getAttribute("data-analytics-id");
  const destination = linkDestination(element);
  let controlId = explicit;
  if (!controlId || !analyticsIdentifier.test(controlId)) {
    const peers = Array.from(root.querySelectorAll(selector)).filter(control =>
      controlType(control) === kind && linkDestination(control) === destination,
    );
    controlId = [kind, destination, peers.indexOf(element) + 1].filter(Boolean).join("_");
  }

  trackPortfolioEvent(name, {
    feature,
    control_id: controlId,
    control_type: kind,
    ...(destination ? { destination } : {}),
  });
}

function trackClick(event: MouseEvent): void {
  if (!event.isTrusted || !(event.target instanceof Element) || (event.type === "auxclick" && event.button !== 1)) return;
  const control = event.target.closest(controlSelector);
  if (control && !control.closest('[data-analytics-ignore], [aria-disabled="true"], [disabled], [inert]')) {
    trackControl("portfolio_click", control, controlSelector);
  }
}

function trackSubmit(event: SubmitEvent): void {
  if (event.isTrusted && event.target instanceof HTMLFormElement) {
    trackControl("portfolio_submit", event.target, "form");
  }
}

function trackChange(event: Event): void {
  const controls = 'select, input[type="range"]';
  if (event.isTrusted && event.target instanceof Element && event.target.matches(controls)) {
    trackControl("portfolio_change", event.target, controls);
  }
}

function observeReading(): () => void {
  const visible = new Map<Element, string>();
  const pending = new Map<Element, number>();
  const seen = new Set<string>();

  const cancel = (section: Element) => {
    window.clearTimeout(pending.get(section));
    pending.delete(section);
  };
  const watch = (section: Element, feature: string) => {
    if (pending.has(section) || seen.has(feature) || document.visibilityState !== "visible") return;
    pending.set(section, window.setTimeout(() => {
      pending.delete(section);
      if (!section.isConnected || !visible.has(section) || seen.has(feature) || document.visibilityState !== "visible") return;
      seen.add(feature);
      trackPortfolioEvent("portfolio_section_view", { feature });
    }, 1000));
  };

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const feature = sectionFeature(target);
      if (isIntersecting && feature) {
        visible.set(target, feature);
        watch(target, feature);
      } else {
        visible.delete(target);
        cancel(target);
      }
    }
  }, { rootMargin: "-15% 0px -28% 0px" });

  const register = (element: Element) => {
    if (element.matches(sectionSelector) && sectionFeature(element)) observer.observe(element);
    for (const section of element.querySelectorAll(sectionSelector)) {
      if (sectionFeature(section)) observer.observe(section);
    }
  };
  register(document.body);

  const addedContent = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node instanceof Element) register(node);
      }
    }
  });
  addedContent.observe(document.body, { childList: true, subtree: true });

  const visibilityChanged = () => {
    if (document.visibilityState === "visible") visible.forEach((feature, section) => watch(section, feature));
    else pending.forEach((_, section) => cancel(section));
  };
  document.addEventListener("visibilitychange", visibilityChanged);
  return () => {
    document.removeEventListener("visibilitychange", visibilityChanged);
    addedContent.disconnect();
    observer.disconnect();
    pending.forEach((_, section) => cancel(section));
  };
}

function observeScrollDepth(): () => void {
  let next = 0;
  let frame = 0;
  const milestones = [25, 50, 75, 90];
  const onScroll = () => {
    if (frame || next === milestones.length) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const range = document.documentElement.scrollHeight - window.innerHeight;
      if (range <= 0 || document.visibilityState !== "visible") return;
      const percent = 100 * window.scrollY / range;
      while (next < milestones.length && percent >= milestones[next]) {
        trackPortfolioEvent("portfolio_scroll_depth", { scroll_percent: String(milestones[next++]) });
      }
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", onScroll);
  };
}

export function PortfolioAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!portfolioAnalyticsEnabled()) return;
    document.addEventListener("click", trackClick, true);
    document.addEventListener("auxclick", trackClick, true);
    document.addEventListener("submit", trackSubmit, true);
    document.addEventListener("change", trackChange, true);
    return () => {
      document.removeEventListener("click", trackClick, true);
      document.removeEventListener("auxclick", trackClick, true);
      document.removeEventListener("submit", trackSubmit, true);
      document.removeEventListener("change", trackChange, true);
    };
  }, []);

  useEffect(() => {
    if (!portfolioAnalyticsEnabled()) return;
    const stopReading = observeReading();
    const stopScrollDepth = observeScrollDepth();
    return () => {
      stopReading();
      stopScrollDepth();
    };
  }, [pathname]);

  return null;
}
