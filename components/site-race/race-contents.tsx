"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import styles from "./lab-page.module.css";

const sections = [
  { id: "race", label: "Live race" },
  { id: "challenge-your-website", label: "Compare your site" },
  { id: "race-results", label: "Race results" },
  { id: "case-study", label: "Astro optimization" },
  { id: "migration", label: "Next.js rebuild" },
  { id: "challenge", label: "Performance gate" },
  { id: "lab-visit", label: "Methodology" },
] as const;
type SectionId = (typeof sections)[number]["id"];

export function RaceContents() {
  const [active, setActive] = useState<SectionId>("race");
  const menuRef = useRef<HTMLDetailsElement>(null);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const targets = sections.map(({ id }) => document.getElementById(id));
    let frame = 0;

    function update() {
      frame = 0;
      const readingLine = Math.min(120, innerHeight * 0.28);
      let current: SectionId = sections[0].id;

      for (const [index, target] of targets.entries()) {
        if (target && target.getBoundingClientRect().top <= readingLine) {
          current = sections[index].id;
        }
      }

      if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
        current = sections[sections.length - 1].id;
      }

      setActive(current);
    }

    function scheduleUpdate() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    const size = new ResizeObserver(scheduleUpdate);
    const page = menuRef.current?.closest("main");
    if (page) size.observe(page);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("hashchange", scheduleUpdate);
    scheduleUpdate();

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("hashchange", scheduleUpdate);
    };
  }, []);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;

    function closeOutside(event: PointerEvent) {
      if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !menu?.open) return;
      menu.open = false;
      if (menu.contains(document.activeElement) || document.activeElement === document.body) {
        summaryRef.current?.focus({ preventScroll: true });
      }
    }

    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const links = (close?: () => void) => (
    <ul className={styles.contentsLinks}>
      {sections.map(({ id, label }) => (
        <li key={id}>
          <a href={`#${id}`} aria-current={active === id ? "location" : undefined} onClick={close}>{label}</a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className={styles.contents}>
      <nav className={styles.contentsSidebar} aria-label="On this page">
        <p className={styles.contentsTitle}><List size={17} aria-hidden="true" /> On this page</p>
        {links()}
      </nav>
      <details ref={menuRef} className={styles.contentsMenu}>
        <summary ref={summaryRef}>
          <span className={styles.contentsTitle}><List size={17} aria-hidden="true" /> On this page</span>
          <span className={styles.contentsCurrent} aria-hidden="true">{sections.find(({ id }) => id === active)?.label}</span>
          <ChevronDown className={styles.contentsChevron} size={17} aria-hidden="true" />
        </summary>
        <nav aria-label="On this page">
          {links(() => { if (menuRef.current) menuRef.current.open = false; })}
        </nav>
      </details>
    </div>
  );
}
