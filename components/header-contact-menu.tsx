"use client";

import { useEffect, useRef } from "react";
import { ChevronDown, Mail, Phone } from "lucide-react";
import { emailUrl, phoneUrl } from "@/lib/site-links";

export function HeaderContactMenu({ home }: { home: boolean }) {
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;

    const dismissOutside = (event: PointerEvent) => {
      if (menu.open && !event.composedPath().includes(menu)) menu.open = false;
    };

    document.addEventListener("pointerdown", dismissOutside, true);
    return () => document.removeEventListener("pointerdown", dismissOutside, true);
  }, []);

  return (
    <details ref={menuRef} className="header-contact-menu">
      <summary data-analytics-id="header-contact-menu">
        Contact Me <ChevronDown size={14} aria-hidden="true" />
      </summary>
      <div className="header-contact-links">
        <a href={emailUrl} aria-label="Email Andrei" data-analytics-id={home ? "header-contact-email" : "contact_email"}>
          <Mail size={18} aria-hidden="true" /> Email
        </a>
        <a href={phoneUrl} aria-label="Call Andrei" data-analytics-id={home ? "header-contact-phone" : "contact_call"}>
          <Phone size={18} aria-hidden="true" /> Call
        </a>
      </div>
    </details>
  );
}
