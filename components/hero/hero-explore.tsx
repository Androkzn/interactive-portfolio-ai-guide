"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { AnimationEvent, ComponentType, CSSProperties } from "react";
import { ArrowRight, Check, GitCompareArrows } from "lucide-react";
import { projects } from "@/lib/content";
import type { Project } from "@/lib/content";
import { AngularLogo, AstroLogo, ClaudeLogo, CodexLogo, CursorLogo, GaugeIcon, IonicLogo, NextLogo, PhoneIcon, ReactLogo, SpringLogo, StopwatchIcon } from "./hero-explore-art";
import styles from "./hero-explore.module.css";

/** Rows in the order the spotlight visits them: stack compare, race, challenge, projects. */
const ROWS = 4;
const PROJECTS_ROW = 3;

const vars = (values: Record<string, number>) => values as CSSProperties;

type Props = {
  /** Scrolls to the live projects, opening one of them when given its id. */
  onExplore: (id?: Project["id"]) => void;
  /** The page's own project logo, so the hero and the project rail show the same files. */
  Logo: ComponentType<{ id: Project["id"] }>;
  /** Restarts the headline after the spotlight has visited all four rows. */
  onTourCycle: () => void;
};

/**
 * The hero's "Explore my work" column. Each link's icon plays a short scene about what is behind
 * it; one row plays at a time, in order, and the spotlight moves on when that row's clock (a CSS
 * animation, `--skit` long) completes a lap. The row under the pointer or keyboard focus plays at
 * once and keeps playing until it is left. Scenes run only while the column is on screen and the
 * tab is visible, and never under reduced motion; every scene ends on the row's resting look.
 * The markup is the same on the server and the client: state only switches data attributes.
 */
export function HeroExplore({ onExplore, Logo, onTourCycle }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLElement | null>>([]);
  const held = useRef<number | null>(null);
  const motionOk = useRef(false);
  const [playing, setPlaying] = useState<number | null>(null);
  const [paused, setPaused] = useState(true);
  const [app, setApp] = useState<number | null>(null);
  const [spotlight, setSpotlight] = useState({ top: 0, height: 0, visible: false });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let onScreen = false;
    let started = false;
    let timer = 0;
    const sync = () => {
      motionOk.current = !reduce.matches;
      const run = onScreen && !reduce.matches && document.visibilityState === "visible";
      setPaused(!run);
      if (reduce.matches) {
        started = false;
        window.clearTimeout(timer);
        setPlaying(null);
      } else if (run && !started) {
        // The tour starts a beat after the column first shows, once the headline has been seen.
        started = true;
        timer = window.setTimeout(() => setPlaying((current) => current ?? 0), 900);
      }
    };
    const observer = new IntersectionObserver(([entry]) => { onScreen = Boolean(entry?.isIntersecting); sync(); }, { threshold: 0.2 });
    observer.observe(root);
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduce.removeEventListener("change", sync);
      window.clearTimeout(timer);
    };
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const target = playing === null ? null : rowRefs.current[playing];
    if (!root || !target) {
      setSpotlight((current) => current.visible ? { ...current, visible: false } : current);
      return;
    }
    const measure = () => {
      const rootRect = root.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const next = { top: targetRect.top - rootRect.top, height: targetRect.height, visible: true };
      setSpotlight((current) => current.top === next.top && current.height === next.height && current.visible
        ? current
        : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    observer.observe(target);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [playing]);

  const onLap = (event: AnimationEvent<HTMLDivElement>) => {
    const clock = (event.target as HTMLElement).dataset.clock;
    if (clock === undefined) return;
    const row = Number(clock);
    if (row !== playing || held.current === row) return;
    if (row === ROWS - 1) onTourCycle();
    setPlaying((row + 1) % ROWS);
  };
  const hold = (row: number) => {
    held.current = row;
    if (motionOk.current) setPlaying(row);
  };
  const release = (row: number) => {
    if (held.current === row) held.current = null;
  };
  const row = (index: number) => ({
    "data-playing": playing === index ? "" : undefined,
    onPointerEnter: () => hold(index),
    onPointerLeave: () => release(index),
    onFocus: () => hold(index),
    onBlur: () => release(index),
  });
  const clock = (index: number) => <i className={styles.clock} data-clock={index} aria-hidden="true" />;
  // The playing badge's shadow, first so the icon and its parts paint over it (see the CSS).
  const lift = <i className={styles.lift} />;

  return (
    <div ref={rootRef} className={`hero-stats ${styles.root}`} data-paused={paused ? "" : undefined} onAnimationIteration={onLap}>
      <i className={styles.spotlight} aria-hidden="true" data-visible={spotlight.visible ? "" : undefined}
        style={{ height: `${spotlight.height}px`, transform: `translate3d(0, ${spotlight.top}px, 0)` }} />
      <span className="section-eyebrow"><ArrowRight size={15} aria-hidden="true" />Explore my work</span>
      <a ref={(element) => { rowRefs.current[0] = element; }} href="#stack-compare" className={styles.compare} {...row(0)}>
        <span className={`stat-symbol ${styles.symbol}`} aria-hidden="true">{lift}<span className={styles.compareMark}><GitCompareArrows size={22} strokeWidth={2.2} /></span></span>
        <span><strong>100% UI and functionality on a new stack in about 20 hours</strong><small>How one product specification let me direct AI agents and preserve the product exactly.</small>
          <span className={styles.stack} aria-label="React Native to Ionic, Angular and Spring Boot">
            <span className={styles.chip}><ReactLogo />React Native</span><span className={styles.to} aria-hidden="true">→</span>
            <span className={styles.chip}><IonicLogo />Ionic</span><span className={styles.chip}><AngularLogo />Angular</span><span className={styles.chip}><SpringLogo />Spring Boot</span>
          </span>
        </span>
        {clock(0)}
      </a>
      <a ref={(element) => { rowRefs.current[1] = element; }} href="#performance-lab" className={styles.race} {...row(1)}>
        <span className={`stat-symbol ${styles.symbol}`} aria-hidden="true">{lift}<GaugeIcon /></span>
        <span><strong>Watch two performance challenges</strong><small>First diagnose and optimize an unexpectedly slow Astro product. Then make a faithful Next.js rebuild meet that result.</small>
          <span className={styles.stack} aria-label="Astro to Next.js">
            <span className={styles.chip}><AstroLogo />Astro</span><span className={styles.to} aria-hidden="true">→</span><span className={styles.chip}><NextLogo />Next.js</span>
          </span>
        </span>
        {clock(1)}
      </a>
      <a ref={(element) => { rowRefs.current[2] = element; }} href="/work/technical-challenge/" className={styles.challenge} {...row(2)}>
        <span className={`stat-symbol ${styles.symbol}`} aria-hidden="true">{lift}<StopwatchIcon /><span className={styles.done}><Check size={10} strokeWidth={3.6} /></span></span>
        <span><strong>Ship an AI product in one hour</strong><small>A timed technical challenge, step by step: requirements, tests, code, proof — and every decision.</small>
          <span className={styles.stack} aria-label="Built with Claude Code, Codex and Cursor">
            <span className={styles.chip}><ClaudeLogo />Claude Code</span><span className={styles.chip}><CodexLogo />Codex</span><span className={styles.chip}><CursorLogo />Cursor</span>
          </span>
        </span>
        {clock(2)}
      </a>
      <button ref={(element) => { rowRefs.current[PROJECTS_ROW] = element; }} className={styles.projects} onClick={() => onExplore()} data-app={app ?? undefined} {...row(PROJECTS_ROW)}>
        <span className={`stat-symbol ${styles.symbol}`} aria-hidden="true">
          {lift}
          <span className={styles.phone}>
            <PhoneIcon />
            <span className={styles.screen}>{projects.map((item, i) => <span key={item.id} className={styles.app} data-shown={app === i ? "" : undefined} style={vars({ "--n": i })}><Logo id={item.id} /></span>)}</span>
          </span>
        </span>
        <span><strong>Explore my personal projects</strong><small>See the products and engineering decisions behind them.</small></span>
        {clock(PROJECTS_ROW)}
      </button>
      <nav className={`hero-app-logos ${styles.logos}`} aria-label="Open a project directly" data-playing={playing === PROJECTS_ROW && app === null ? "" : undefined} onPointerEnter={() => hold(PROJECTS_ROW)} onPointerLeave={() => release(PROJECTS_ROW)}>
        {projects.map((item, i) => (
          <button key={item.id} className="hero-app-logo" title={item.name} aria-label={`Open ${item.name}`} style={vars({ "--n": i })} onClick={() => onExplore(item.id)}
            onPointerEnter={() => setApp(i)} onPointerLeave={() => setApp(null)} onFocus={() => { setApp(i); hold(PROJECTS_ROW); }} onBlur={() => { setApp(null); release(PROJECTS_ROW); }}>
            <Logo id={item.id} />
          </button>
        ))}
      </nav>
    </div>
  );
}
