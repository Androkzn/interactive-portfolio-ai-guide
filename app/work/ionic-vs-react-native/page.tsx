import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Github, Mail, Phone } from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { contactUrl, emailUrl, githubUrl, phoneUrl } from "@/lib/site-links";
import { deploy, implementationNotes, IONIC_EMBED_URL, IONIC_LIVE_URL, migration, next, numbers, RN_LIVE_URL, security, stacks, verified } from "@/lib/ionic-comparison/content";
import styles from "@/components/technical-challenge/challenge-page.module.css";
import own from "@/components/ionic-comparison/ionic.module.css";

const title = "A specification-driven React Native to Ionic migration — Symply Budget";
const description =
  "How one framework-neutral product specification, 37 requirements and 29 acceptance cases produced an AI-assisted Ionic migration in about 20 hours.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/work/ionic-vs-react-native/" },
  openGraph: { type: "article", url: "/work/ionic-vs-react-native/", title, description },
};

export default function Page() {
  return (
    <div className="case-page" id="top">
      <header className="case-page-header">
        <Link className="wordmark" href="/">
          <span className="wordmark-avatar">
            <img className="wordmark-photo" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" aria-hidden="true" />
            <span className="wordmark-presence" />
          </span>
          <span className="wordmark-name">ANDREI<br /><b>TEKHTELEV</b></span>
        </Link>
        <nav className="header-contact" aria-label="Contact links">
          <a href={contactUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn"><img className="brand-logo brand-logo-linkedin" src="/images/brand/linkedin.svg" alt="" aria-hidden="true" /><span>LinkedIn</span></a>
          <a href={emailUrl} aria-label="Email Andrei" title="Email Andrei"><Mail size={20} strokeWidth={2.1} aria-hidden="true" /><span>Email</span></a>
          <a href={phoneUrl} aria-label="Call Andrei" title="Call Andrei"><Phone size={20} strokeWidth={2.1} aria-hidden="true" /><span>Call</span></a>
          <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub"><img className="brand-logo brand-logo-github" src="/images/brand/github.svg" alt="" aria-hidden="true" /><span>GitHub</span></a>
        </nav>
        <PauseOffscreen />
      </header>

      <main className={styles.main}>
        <Link className={styles.back} href="/#engineering-work"><ArrowLeft size={15} aria-hidden="true" /> Back to the portfolio</Link>

        <section className={styles.hero} aria-labelledby="ionic-title">
          <p className={styles.eyebrow}>Specification-driven migration · AI-assisted · ~20 hours</p>
          <h1 id="ionic-title">The product took months to discover. <em>The framework migration took 20 hours.</em></h1>
          <p className={styles.lede}>
            I did not ask AI to copy React Native components into Angular. I first turned the working product into a
            framework-neutral contract: 37 requirements, 29 shared acceptance cases and explicit data, security and native
            behavior. AI agents then built an independent Ionic 8 + Angular 21 client and Spring Boot 3 API against that
            baseline. The result is functional equivalence by specification, not visual similarity by accident.
          </p>
          <div className={styles.links}>
            <a className={styles.primary} href={IONIC_LIVE_URL} target="_blank" rel="noreferrer">Open the Ionic app <ArrowUpRight size={16} aria-hidden="true" /></a>
            <a className={styles.secondary} href={RN_LIVE_URL} target="_blank" rel="noreferrer">Open the React Native version <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="live-title">
          <p className={styles.eyebrow}>01 · Try it</p>
          <h2 id="live-title">The real build, against the real API.</h2>
          <div className={own.demo}>
            <div>
              <ol className={own.steps}>
                <li><b>Sign in as the guest</b>The form arrives pre-filled with the same guest login as the React Native demo. It signs in through the Spring Boot API and opens the same Ocean Park household, month for month, so the two apps can be compared screen by screen.</li>
                <li><b>Add an expense</b>Save it from the entry form and it appears in Spending, on Home and in Planning: every screen reads one persisted collection.</li>
                <li><b>Or create your own account</b>Sign up with any email and a 12+ character password. Wrong passwords, rate limits and expired sessions all come back as plain sentences.</li>
                <li><b>Sign out</b>More → Sign out revokes the session on the server; the next request with the old token is rejected.</li>
              </ol>
              <p className={styles.fine}>The guest household is rebuilt in your browser on every visit and never synced. Real accounts sync end to end encrypted: the server stores only ciphertext.</p>
            </div>
            <div className={own.phone}>
              <iframe src={IONIC_EMBED_URL} title="Symply Budget (Ionic) live demo" loading="lazy" allow="clipboard-write" />
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="method-title">
          <p className={styles.eyebrow}>02 · The migration method</p>
          <h2 id="method-title">One baseline. Two implementations. One definition of done.</h2>
          <p className={styles.lede}>
            The first build absorbed product uncertainty: discovery, redesigns, real users and edge cases. The migration did
            not repeat that work. It converted what was already known into executable acceptance criteria, letting AI work
            quickly without deciding what the product should be.
          </p>
          <div className={styles.contrast} role="table" aria-label="Specification-driven migration stages">
            <div className={styles.contrastHead} role="row">
              <span role="columnheader" />
              <span role="columnheader" className={styles.pasteHead}>Reference product</span>
              <span role="columnheader" className={styles.mineHead}>Framework-neutral delivery contract</span>
            </div>
            {migration.map((row) => (
              <div key={row.topic} className={styles.contrastRow} role="row">
                <span role="rowheader" className={styles.topic}>{row.topic}</span>
                <span role="cell" className={styles.paste}>{row.rn}</span>
                <span role="cell" className={styles.mine}>{row.ionic}</span>
              </div>
            ))}
          </div>
          <p className={styles.fine}>
            The same method can target Flutter, native Swift/Kotlin or another web stack: preserve the product requirements
            and acceptance matrix, then replace only the technical implementation and stack-specific evidence.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="stacks-title">
          <p className={styles.eyebrow}>03 · Same behavior, different stacks</p>
          <h2 id="stacks-title">What changed, layer by layer.</h2>
          <div className={styles.contrast} role="table" aria-label="React Native stack compared with the Ionic stack">
            <div className={styles.contrastHead} role="row">
              <span role="columnheader" />
              <span role="columnheader" className={styles.pasteHead}>React Native + Expo</span>
              <span role="columnheader" className={styles.mineHead}>Ionic + Angular + Spring Boot</span>
            </div>
            {stacks.map((row) => (
              <div key={row.topic} className={styles.contrastRow} role="row">
                <span role="rowheader" className={styles.topic}>{row.topic}</span>
                <span role="cell" className={styles.paste}>{row.rn}</span>
                <span role="cell" className={styles.mine}>{row.ionic}</span>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="numbers-title">
          <p className={styles.eyebrow}>04 · Measured outcome</p>
          <h2 id="numbers-title">Twenty hours to a second implementation.</h2>
          <p className={styles.lede}>
            The headline result is migration throughput under a stable specification, not which framework wins a line-count
            contest. Repository size, dependencies and bundle output are secondary implementation observations: Metro and
            Angular package responsibilities differently, so none of them is a standalone measure of functional parity.
          </p>
          <ul className={own.numbers}>
            {numbers.map(({ value, label }) => <li key={label}><b>{value}</b><span>{label}</span></li>)}
          </ul>
          <ul className={styles.moreExtras}>
            {implementationNotes.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.why}</p></li>)}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="security-title">
          <p className={styles.eyebrow}>05 · A finance-grade backend</p>
          <h2 id="security-title">Spring Boot, designed to survive a bank&apos;s review.</h2>
          <div className={styles.split}>
            <div className={styles.adr} role="table" aria-label="Security decisions">
              <div className={styles.adrHead} role="row"><span role="columnheader">Area</span><span role="columnheader">Chose · over</span><span role="columnheader">Why</span></div>
              {security.map((row) => (
                <div key={row.area} className={styles.adrRow} role="row">
                  <span role="rowheader" className={styles.adrArea}>{row.area}</span>
                  <span role="cell"><b>{row.choice}</b><small>over {row.over}</small></span>
                  <span role="cell" className={styles.adrWhy}>{row.why}</span>
                </div>
              ))}
            </div>
            <figure className={styles.tree}>
              <figcaption>Where it runs</figcaption>
              <ul>
                {deploy.map((row) => <li key={row.path}><code>{row.path}</code><span>{row.role}</span></li>)}
              </ul>
              <p>The API is specified first in an OpenAPI contract; a conformance test fails the build if a controller or DTO drifts from it.</p>
            </figure>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="verified-title">
          <p className={styles.eyebrow}>06 · Acceptance evidence</p>
          <h2 id="verified-title">The requirements—not the framework—decide whether it is done.</h2>
          <p className={styles.lede}>
            Both products are judged against the same 29 cases. The automated implementation suites below are deliberately
            different in size; they support their stacks, while the shared acceptance matrix protects business equivalence.
          </p>
          <ul className={styles.after}>
            {verified.map(({ value, label }) => <li key={label}><b>{value}</b><span>{label}</span></li>)}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="next-title">
          <p className={styles.eyebrow}>07 · Remaining evidence</p>
          <h2 id="next-title">Parity assumed; device proof is next.</h2>
          <ul className={styles.moreExtras}>
            {next.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.why}</p></li>)}
          </ul>
          <div className={styles.links}>
            <a className={styles.primary} href={IONIC_LIVE_URL} target="_blank" rel="noreferrer">Try the Ionic app <ArrowUpRight size={16} aria-hidden="true" /></a>
            <a className={styles.secondary} href={githubUrl} target="_blank" rel="noreferrer"><Github size={16} aria-hidden="true" /> GitHub</a>
          </div>
        </section>
      </main>
    </div>
  );
}
