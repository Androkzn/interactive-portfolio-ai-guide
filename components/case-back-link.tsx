"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function CaseBackLink({ href, analyticsId = "back_to_portfolio" }: { href: string; analyticsId?: string }) {
  const slotRef = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    const slot = slotRef.current;
    if (!slot) return;

    const observer = new IntersectionObserver(([entry]) => {
      setFloating(entry.boundingClientRect.top < 0);
    }, { threshold: 1 });
    observer.observe(slot);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="case-back-slot" ref={slotRef}>
      <Link className="case-floating-back" data-floating={floating} href={href} data-analytics-id={analyticsId}>
        <ArrowLeft size={15} aria-hidden="true" /> Back to the portfolio
      </Link>
    </div>
  );
}
