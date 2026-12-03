"use client";

import { useEffect, useId, useRef, useState } from "react";
import { showcaseTagDescriptions, type ShowcaseTagName } from "@/lib/showcase-tags";
import styles from "./showcase-tags.module.css";

function ShowcaseTag({ name }: { name: ShowcaseTagName }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const dismissTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pinned = useRef(false);
  const [open, setOpen] = useState(false);

  const cancelDismissal = () => clearTimeout(dismissTimer.current);
  const show = () => {
    cancelDismissal();
    const anchor = trigger.current;
    const explanation = tip.current;
    if (!anchor || !explanation || explanation.matches(":popover-open")) return;
    explanation.showPopover();
    const button = anchor.getBoundingClientRect();
    const { width, height } = explanation.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const left = Math.min(Math.max(12, button.left + (button.width - width) / 2), viewportWidth - width - 12);
    const below = button.bottom + 6;
    const above = button.top - height - 6;
    const top = below + height <= window.innerHeight - 12 || above < 12 ? below : above;
    explanation.style.left = `${left}px`;
    explanation.style.top = `${Math.max(12, Math.min(top, window.innerHeight - height - 12))}px`;
  };
  const close = () => {
    cancelDismissal();
    pinned.current = false;
    tip.current?.hidePopover();
  };

  useEffect(() => {
    if (!open) return;
    const explanation = tip.current;
    const dismiss = () => {
      clearTimeout(dismissTimer.current);
      explanation?.hidePopover();
    };
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [open]);
  useEffect(() => () => clearTimeout(dismissTimer.current), []);

  return (
    <li onPointerEnter={cancelDismissal} onPointerLeave={() => {
      cancelDismissal();
      if (!pinned.current && !trigger.current?.matches(":focus-visible")) {
        dismissTimer.current = setTimeout(close, 160);
      }
    }}>
      <button
        ref={trigger}
        type="button"
        className={styles.tag}
        popoverTarget={id}
        aria-describedby={id}
        aria-expanded={open}
        data-analytics-id={`showcase-tag-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") show(); }}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) show(); }}
        onBlur={close}
        onClick={(event) => {
          event.preventDefault();
          if (pinned.current) close();
          else {
            pinned.current = true;
            show();
          }
        }}
      >{name}</button>
      <span ref={tip} id={id} role="tooltip" popover="auto" className={styles.explanation} onToggle={(event) => {
        const visible = event.currentTarget.matches(":popover-open");
        if (!visible) {
          cancelDismissal();
          pinned.current = false;
        }
        setOpen(visible);
      }}>{showcaseTagDescriptions[name]}</span>
    </li>
  );
}

export function ShowcaseTags({ tags, dark = false, compact = false }: {
  tags: readonly ShowcaseTagName[];
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <ul className={styles.tags} data-dark={dark || undefined} data-compact={compact || undefined} role="list" aria-label="Key engineering decisions and technologies">
      {tags.map((tag) => <ShowcaseTag key={tag} name={tag} />)}
    </ul>
  );
}
