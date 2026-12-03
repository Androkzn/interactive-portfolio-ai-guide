"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

type Props = { path: string; section?: string; label?: string };

export function ShareSection({ path, section, label = "Share" }: Props) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = new URL(section ? `${path.replace(/\/$/, "")}/share/${section}` : path, window.location.origin).href;
    const shareData = {
      title: document.title,
      text: "A useful, honest look at how the work was built — with the decisions and proof included.",
      url,
    };
    try {
      if (navigator.share) await navigator.share(shareData);
      else await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // The user dismissed the native share sheet.
    }
  }

  return (
    <button type="button" className="section-share" onClick={share} aria-label={`${label} this section`}>
      {copied ? <Check size={14} aria-hidden="true" /> : <Share2 size={14} aria-hidden="true" />}
      {copied ? "Link copied" : label}
    </button>
  );
}
