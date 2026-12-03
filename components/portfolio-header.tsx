import Link from "next/link";
import { FileDown } from "lucide-react";
import { contactUrl, githubUrl } from "@/lib/site-links";
import { HeaderContactMenu } from "./header-contact-menu";
import { PauseOffscreen } from "./pause-offscreen";

export function PortfolioHeader({ home = false }: { home?: boolean }) {
  return (
    <header className={home ? "site-header" : "case-page-header"} data-analytics-feature={home ? undefined : "site_header"}>
      <Link className="wordmark" href={home ? "#top" : "/"} data-analytics-id={home ? "header-back-to-top" : "home_wordmark"}>
        <span className="wordmark-avatar">
          <img className="wordmark-photo" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" aria-hidden="true" />
          <span className="wordmark-presence" />
        </span>
        <span className="wordmark-name">ANDREI<br /><b>TEKHTELEV</b></span>
      </Link>

      {home && (
        <span className="header-role" aria-label="Full-stack engineer, agentic workflows, applied AI, quality engineering">
          <span className="header-role-item">FULL-STACK ENGINEER</span>
          <span className="header-role-divider" aria-hidden="true" />
          <span className="header-role-item">AGENTIC WORKFLOWS</span>
          <span className="header-role-divider" aria-hidden="true" />
          <span className="header-role-item">APPLIED AI</span>
          <span className="header-role-divider" aria-hidden="true" />
          <span className="header-role-item">QUALITY ENGINEERING</span>
        </span>
      )}

      <nav className="header-contact" aria-label="Contact and résumé">
        <a className="header-social" href={contactUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" data-analytics-id={home ? "header-contact-linkedin" : "contact_linkedin"}>
          <img className="brand-logo brand-logo-linkedin" src="/images/brand/linkedin.svg" alt="" aria-hidden="true" />
          <span>LinkedIn</span>
        </a>
        <a className="header-social" href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" data-analytics-id={home ? "header-github" : "open_github"}>
          <img className="brand-logo brand-logo-github" src="/images/brand/github.svg" alt="" aria-hidden="true" />
          <span>GitHub</span>
        </a>
        <HeaderContactMenu home={home} />
        <a className="header-resume" data-analytics-id="header-download-resume" href="/resume.pdf" download="Andrei-Tekhtelev-Resume.pdf" aria-label="Download Resume (PDF)" title="Download Resume (PDF)">
          <FileDown size={18} aria-hidden="true" />
          <span>Resume</span>
        </a>
      </nav>
      <PauseOffscreen />
    </header>
  );
}
