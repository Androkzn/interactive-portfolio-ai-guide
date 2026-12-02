import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Github, Mail, Phone } from "lucide-react";
import { PauseOffscreen } from "@/components/pause-offscreen";
import { DeviceStatusBar } from "@/components/device-preview/device-status-bar";
import { contactUrl, emailUrl, githubUrl, phoneUrl } from "@/lib/site-links";
import { acceptanceExamples, automatedTestRuns, deploy, financialStorageFlow, implementationNotes, ionicAdditions, IONIC_EMBED_URL, IONIC_LIVE_URL, migration, next, numbers, productComplexity, productScale, RN_LIVE_URL, security, stacks, systemBoundaryScale } from "@/lib/ionic-comparison/content";
import styles from "@/components/technical-challenge/challenge-page.module.css";
import own from "@/components/ionic-comparison/ionic.module.css";

const title = "Specification-driven development in practice: React Native to Ionic — Symply Budget";
const description =
  "How I reused product requirements, technical contracts and acceptance cases to preserve 68 screens and 100% UI and functional parity in a live Ionic rebuild completed in about 20 hours.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/work/ionic-vs-react-native/" },
  openGraph: { type: "article", url: "/work/ionic-vs-react-native/", title, description },
};

export default function Page() {
  return (
    <div className="case-page" id="top">
      <header className="case-page-header" data-analytics-feature="site_header">
        <Link className="wordmark" href="/" data-analytics-id="home_wordmark">
          <span className="wordmark-avatar">
            <img className="wordmark-photo" src="/images/andrei-tekhtelev-avatar-240.webp" alt="" aria-hidden="true" />
            <span className="wordmark-presence" />
          </span>
          <span className="wordmark-name">ANDREI<br /><b>TEKHTELEV</b></span>
        </Link>
        <nav className="header-contact" aria-label="Contact links">
          <a href={contactUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" data-analytics-id="contact_linkedin"><img className="brand-logo brand-logo-linkedin" src="/images/brand/linkedin.svg" alt="" aria-hidden="true" /><span>LinkedIn</span></a>
          <a href={emailUrl} aria-label="Email Andrei" title="Email Andrei" data-analytics-id="contact_email"><Mail size={20} strokeWidth={2.1} aria-hidden="true" /><span>Email</span></a>
          <a href={phoneUrl} aria-label="Call Andrei" title="Call Andrei" data-analytics-id="contact_call"><Phone size={20} strokeWidth={2.1} aria-hidden="true" /><span>Call</span></a>
          <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub" data-analytics-id="open_github"><img className="brand-logo brand-logo-github" src="/images/brand/github.svg" alt="" aria-hidden="true" /><span>GitHub</span></a>
        </nav>
        <PauseOffscreen />
      </header>

      <main className={styles.main} data-analytics-feature="stack_compare">
        <Link className={styles.back} href="/#engineering-work" data-analytics-id="back_to_portfolio"><ArrowLeft size={15} aria-hidden="true" /> Back to the portfolio</Link>

        <section className={styles.hero} aria-labelledby="ionic-title">
          <p className={styles.eyebrow}>Specification-driven development (SDD) · React Native to Ionic</p>
          <h1 id="ionic-title">One specification. <em>100% UI and functional parity in about 20 hours.</em></h1>
          <p className={styles.lede}>
            I reused 37 established product requirements, shared acceptance criteria, and existing technical and
            security contracts as the delivery contract for an Ionic and Angular client with a Spring Boot API. I gave
            AI agents bounded tasks and reviewed every result against the original product’s behavior. The deployed build
            preserved the same screens and functionality within the migration scope.
          </p>
          <div className={styles.links}>
            <a className={styles.primary} href={IONIC_LIVE_URL} target="_blank" rel="noreferrer" data-analytics-id="open_ionic_demo_intro">Open the Ionic app <ArrowUpRight size={16} aria-hidden="true" /></a>
            <a className={styles.secondary} href={RN_LIVE_URL} target="_blank" rel="noreferrer" data-analytics-id="open_react_native_demo">Open the React Native version <ArrowUpRight size={16} aria-hidden="true" /></a>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="scale-title">
          <p className={styles.eyebrow}>01 · Product scale</p>
          <h2 id="scale-title">Not a prototype. A mature financial system.</h2>
          <p className={styles.lede}>
            The parity claim covers a 68-screen product with interdependent financial domains, offline behavior,
            encrypted multi-device state and native extensions. These figures describe the system the specification
            had to preserve—not just the amount of UI generated in 20 hours.
          </p>
          <ul className={own.scaleGrid} aria-label="Symply Budget product scale">
            {productScale.map(({ value, label }) => <li key={label}><b>{value}</b><span>{label}</span></li>)}
          </ul>
          <div className={own.systemBoundary} aria-label="Server data boundary">
            {systemBoundaryScale.map(({ value, label, detail }) => (
              <article key={label}>
                <b>{value}</b>
                <div><h3>{label}</h3><p>{detail}</p></div>
              </article>
            ))}
          </div>
          <h3 className={styles.subhead}>Where the financial data lives</h3>
          <ol className={own.storageFlow} aria-label="Financial data storage and sync flow">
            {financialStorageFlow.map(({ step, title, detail }) => (
              <li key={step}>
                <span>{step}</span>
                <div><h3>{title}</h3><p>{detail}</p></div>
              </li>
            ))}
          </ol>
          <h3 className={styles.subhead}>Complexity beyond the screen count</h3>
          <ul className={styles.moreExtras} aria-label="Product complexity represented by the specification">
            {productComplexity.map(({ title, detail }) => <li key={title}><h3>{title}</h3><p>{detail}</p></li>)}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="live-title">
          <div className={own.demo}>
            <div>
              <p className={styles.eyebrow}>02 · Try it</p>
              <h2 id="live-title">The real build, against the real API.</h2>
              <ol className={own.steps}>
                <li><b>Sign in as the guest</b>The form arrives pre-filled with the same guest login as the React Native demo. It signs in through the Spring Boot API and opens the same Ocean Park household, month for month, so the two apps can be compared screen by screen.</li>
                <li><b>Add an expense</b>Save it from the entry form and it appears in Spending, on Home and in Planning: every screen reads one persisted collection.</li>
                <li><b>Or create your own account</b>Sign up with any email and a 12+ character password. Wrong passwords, rate limits and expired sessions all come back as plain sentences.</li>
                <li><b>Sign out</b>More → Sign out revokes the session on the server; the next request with the old token is rejected.</li>
              </ol>
              <p className={styles.fine}>The guest household is rebuilt in your browser on every visit and never synced. Real accounts sync end to end encrypted: the server stores only ciphertext.</p>
            </div>
            <div className={own.phoneStage}>
              <div className="device-shell device-shell-iphone device-theme-dark" style={{ width: 538 }}>
                <div className="device-live-screen">
                  <DeviceStatusBar device="iphone" />
                  <div className="device-app-viewport">
                    <iframe src={IONIC_EMBED_URL} title="Symply Budget (Ionic) live demo" loading="lazy" allow="clipboard-write" />
                  </div>
                </div>
                <img
                  loading="lazy"
                  decoding="async"
                  className="device-frame-art"
                  src="/images/device-frames/iphone-16-pro-black-titanium.webp"
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                />
                <span className="sr-only">Previewed in an iPhone 16 Pro Max frame.</span>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="method-title">
          <p className={styles.eyebrow}>03 · The migration method</p>
          <h2 id="method-title">How specification-driven, AI-assisted delivery worked</h2>
          <p className={styles.lede}>
            The original product had already absorbed months of discovery, refinement and real-world debugging. The
            migration carried that knowledge into the new stack. I remained responsible for the target architecture,
            task boundaries, review and acceptance decisions. AI agents implemented the client and API in parallel
            against the shared product specification and technical contracts.
          </p>
          <div className={styles.contrast} role="table" aria-label="Specification-driven development stages">
            <div className={styles.contrastHead} role="row">
              <span role="columnheader" />
              <span role="columnheader" className={styles.pasteHead}>Engineering responsibility</span>
              <span role="columnheader" className={styles.mineHead}>How it worked in this migration</span>
            </div>
            {migration.map((row) => (
              <div key={row.topic} className={styles.contrastRow} role="row">
                <span role="rowheader" className={styles.topic}>{row.topic}</span>
                <span role="cell" className={styles.paste}>{row.responsibility}</span>
                <span role="cell" className={styles.mine}>{row.inPractice}</span>
              </div>
            ))}
          </div>
          <h3 className={styles.subhead}>How I scoped encrypted sync</h3>
          <p className={styles.lede}>
            The specification allows the server to store encrypted budget records and the metadata needed to sync them.
            The client handles encryption and decryption. The shared acceptance case requires a database and log scan
            after sync for readable amounts, payees, notes, categories or secret keys. That gives an agent a concrete
            boundary to implement and gives me a concrete outcome to review even when the storage and API code change.
          </p>
          <h3 className={styles.subhead}>Why the approach transfers across stacks</h3>
          <p className={styles.lede}>
            The product contract stays stable while the implementation changes. On a less familiar framework, I learn
            its conventions for navigation, storage and native integrations, choose an architecture that fits them,
            and verify the result against the same business rules and acceptance cases.
          </p>
        </section>

        <section className={styles.section} aria-labelledby="stacks-title">
          <p className={styles.eyebrow}>04 · 100% parity, new delivery options</p>
          <h2 id="stacks-title">One product across two implementations.</h2>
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
          <h3 className={styles.subhead}>What the new implementation added in 20 hours</h3>
          <p className={styles.lede}>
            The new implementation reproduces 100% of the original UI and specified product behavior. The web-first
            stack adds delivery and development capabilities around that unchanged product experience.
          </p>
          <ul className={styles.moreExtras} aria-label="Capabilities added by the Ionic implementation">
            {ionicAdditions.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.detail}</p></li>)}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="numbers-title">
          <p className={styles.eyebrow}>05 · Implementation metrics</p>
          <h2 id="numbers-title">About 20 hours to a working Ionic build.</h2>
          <p className={styles.lede}>
            The 20 hours are elapsed time for turning a mature product contract into a second, deployed implementation.
            Agents worked in parallel while I reviewed the architecture and behavior. The other metrics describe the
            resulting implementation and its web delivery.
          </p>
          <ul className={own.numbers}>
            {numbers.map(({ value, label }) => <li key={label}><b>{value}</b><span>{label}</span></li>)}
          </ul>
          <ul className={styles.moreExtras}>
            {implementationNotes.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.why}</p></li>)}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="security-title">
          <p className={styles.eyebrow}>06 · Backend architecture</p>
          <h2 id="security-title">How Spring Boot enforces the security requirements.</h2>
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

        <section className={styles.section} id="acceptance-cases" aria-labelledby="verified-title">
          <p className={styles.eyebrow}>07 · Acceptance evidence</p>
          <h2 id="verified-title">The contract behind 100% parity</h2>
          <p className={styles.lede}>
            Each of the 29 shared acceptance cases defines a scenario, an expected outcome and the evidence needed to
            accept it. Together they define the UI and functional parity reproduced by the Ionic implementation. They
            also give AI agents a concrete target and engineers the same release criteria across stacks.
          </p>
          <ul className={styles.moreExtras} aria-label="Examples from the shared acceptance matrix">
            {acceptanceExamples.map(({ id, title, expected, evidence }) => (
              <li key={id}>
                <code className={own.caseId}>{id}</code>
                <h3>{title}</h3>
                <p>{expected}</p>
                <div className={styles.fine}><b>Required evidence</b> · {evidence}</div>
              </li>
            ))}
          </ul>
          <h3 className={styles.subhead}>Recorded automated test results</h3>
          <p className={styles.lede}>
            These suites record automated evidence for UI and functional parity across the migration scope. Signed-device,
            two-installation and provider-sandbox checks provide additional platform-specific evidence.
          </p>
          <ul className={styles.after}>
            {automatedTestRuns.flatMap(({ suites }) => suites.map(({ passed, total, label }) => (
              <li key={label}><b>{passed.toLocaleString("en-US")} / {total.toLocaleString("en-US")}</b><span>{label}</span></li>
            )))}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="next-title">
          <p className={styles.eyebrow}>08 · Platform-specific verification</p>
          <h2 id="next-title">Additional device and provider evidence.</h2>
          <ul className={styles.moreExtras}>
            {next.map((item) => <li key={item.title}><h3>{item.title}</h3><p>{item.why}</p></li>)}
          </ul>
          <div className={styles.links}>
            <a className={styles.primary} href={IONIC_LIVE_URL} target="_blank" rel="noreferrer" data-analytics-id="open_ionic_demo_conclusion">Try the Ionic app <ArrowUpRight size={16} aria-hidden="true" /></a>
            <a className={styles.secondary} href={githubUrl} target="_blank" rel="noreferrer" data-analytics-id="open_github_conclusion"><Github size={16} aria-hidden="true" /> GitHub</a>
          </div>
        </section>
      </main>
    </div>
  );
}
