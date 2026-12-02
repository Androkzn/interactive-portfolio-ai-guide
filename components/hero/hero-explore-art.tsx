import type { CSSProperties, ReactNode } from "react";
import styles from "./hero-explore.module.css";

/*
 * Icons for the hero's "Explore my work" column, drawn for this site as small inline SVG.
 * The outline icons use a 24-unit box and 2-unit round strokes.
 */

const origin = (x: number, y: number) => ({ transformOrigin: `${x}px ${y}px` }) as CSSProperties;

/** Lucide "gauge", with a needle that can swing between the ends of its dial. */
export function GaugeIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.34 19a10 10 0 1 1 17.32 0" />
      <path className={styles.needle} style={origin(12, 14)} d="m12 14 4-4" />
    </svg>
  );
}

/** Lucide "timer": a hand that sweeps a full hour and a dial that fills behind it. */
export function StopwatchIcon() {
  return (
    <>
      {/* The elapsed time, a pie of radius 8 behind the dial that fills clockwise and turns green:
          two half-discs turning behind half windows, on the compositor (see the CSS). */}
      <span className={styles.pie} aria-hidden="true">
        <span className={styles.pieHalf}><i className={styles.pieWedge} /></span>
        <span className={styles.pieHalf}><i className={styles.pieWedge} /></span>
        <i className={styles.pieGreen} />
      </span>
      <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line className={styles.crown} x1="10" x2="14" y1="2" y2="2" />
        <circle cx="12" cy="14" r="8" />
        <line className={styles.hand} style={origin(12, 14)} x1="12" x2="15" y1="14" y2="11" />
      </svg>
    </>
  );
}

/** A cropped board showing a knight's opening move and a bishop's reply. */
export function ChallengeBoard() {
  const tokens = [
    { position: styles.knight, Mark: CodexLogo },
    { position: styles.bishop, Mark: ClaudeLogo },
    { position: styles.cursorPiece, Mark: CursorLogo },
    { position: styles.geminiPiece, Mark: GeminiLogo },
  ];
  return (
    <span className={styles.chessboard} aria-hidden="true">
      <span className={styles.chessSurface}>
        {Array.from({ length: 4 * 5 }, (_, square) => <span key={square} />)}
      </span>
      <span className={styles.knightLanding} />
      <span className={styles.bishopLanding} />
      <svg className={styles.chessTrail} viewBox="0 0 150 120" fill="none">
        <path d="M75 104Q77 68 103 48M92 49l11-1-4 10" />
      </svg>
      {tokens.map(({ position, Mark }) => (
        <span key={position} className={`${styles.chessToken} ${position}`}><Mark /></span>
      ))}
    </span>
  );
}

/** Lucide "smartphone". The screen it lights up is HTML laid over it (see the row). */
export function PhoneIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
      <path d="M12 18h.01" />
    </svg>
  );
}

/** Lucide "file-check-2", with two more case files behind it and lines that write themselves. */
export function CaseFileIcon() {
  const page = "M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z";
  const svg = (child: ReactNode) => <svg viewBox="0 0 24 24">{child}</svg>;
  return (
    <>
      <svg className={styles.icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className={`${styles.sheet} ${styles.sheetBack}`} style={origin(4, 22)} d={page} />
        <path className={`${styles.sheet} ${styles.sheetMid}`} style={origin(4, 22)} d={page} />
        {/* The front page hides the others: filled with the badge colour, outlined as Lucide draws it. */}
        <path className={styles.sheetFill} d={page} stroke="none" />
        <path d="M4 22h14a2 2 0 0 0 2-2V7l-5-5H6a2 2 0 0 0-2 2v4" />
        <path d="M14 2v4a2 2 0 0 0 2 2h4" />
        <path className={styles.tick} d="m3 15 2 2 4-4" pathLength="10" />
      </svg>
      {/* While the scene plays, the lines write themselves and the check is drawn again on the
          compositor: each stroke whole in its own <svg>, clipped square at the pen, with a disc at
          the pen for the round cap (see the CSS). */}
      <span className={styles.ink} aria-hidden="true">
        {["M12 12.5h4", "M12 15.5h4", "M10.5 18.5h5.5"].map((d, i) => (
          <span key={d} className={styles.line} style={{ "--l": i } as CSSProperties}>{svg(<path d={d} />)}{svg(<circle r=".8" />)}</span>
        ))}
        <span className={styles.tickDraw}>{svg(<path d="M3 15l2 2" />)}{svg(<path d="M5 17l4-4" />)}{svg(<circle r="1" />)}</span>
      </span>
    </>
  );
}

/* ── Framework marks for the "Explore my work" rows (simplified, 16 px, brand colours). ── */

export function ReactLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="none" stroke="#149eca" strokeWidth="1.3">
        <ellipse cx="12" cy="12" rx="10" ry="3.9" />
        <ellipse cx="12" cy="12" rx="10" ry="3.9" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="10" ry="3.9" transform="rotate(120 12 12)" />
      </g>
      <circle cx="12" cy="12" r="2" fill="#149eca" />
    </svg>
  );
}

export function IonicLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.6 6.3A9.3 9.3 0 1 1 17.7 4.4" fill="none" stroke="#3880ff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="4.4" fill="#3880ff" />
      <circle cx="19" cy="5" r="2.3" fill="#3880ff" />
    </svg>
  );
}

export function AngularLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.5 2.4 5l1.5 12.6L12 22.5l8.1-4.9L21.6 5z" fill="#dd0031" />
      <path d="M12 1.5v21l8.1-4.9L21.6 5z" fill="#c3002f" />
      <path d="M12 4.3 6.2 17.4h2.2l1.2-2.9h4.8l1.2 2.9h2.2zm-1.6 8.3L12 8.7l1.6 3.9z" fill="#fff" />
    </svg>
  );
}

export function SpringLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="#6db33f" />
      <path d="M17.6 6.2c-1.3 2-3.6 3-6 3.1-2.7.1-4.6 2.1-4.6 4.8 0 1 .3 1.9.8 2.6.6-1.9 2.6-3.6 5.2-4.4-2.1 1.2-3.6 2.9-4.1 4.9 3.6 1.6 8-.7 8.8-4.7.4-2.2.2-4.4-.1-6.3z" fill="#fff" />
    </svg>
  );
}

export function AstroLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9.4 3.2c.3-.6 1-.9 1.6-.9h2c.6 0 1.3.3 1.6.9l4.5 12.7c-1.8-1-4.1-1.6-7.1-1.6s-5.3.6-7.1 1.6z" fill="#17191e" />
      <path d="M8.3 17.1c.6 1.6 1.8 2.6 3.3 3.6 0-1.3.6-1.9 1.4-1.9.9 0 1.3.7 1.2 1.9 1.6-.8 2.5-2.1 2.4-3.6-1.4.6-3 .9-4.3.9-1.4 0-2.8-.3-4-.9z" fill="#ff5d01" />
    </svg>
  );
}

export function NextLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#111" />
      <path d="M8.2 7.5v9M8.7 7.5l8 11.2M15.4 7.5v6.3" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/* ── Agent marks for the one-hour challenge row (simplified, 16 px). ── */

export function ClaudeLogo() {
  const rays = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="#d97757">
        {rays.map((deg) => <rect key={deg} x="11" y="1.6" width="2" height="9.4" rx="1" transform={`rotate(${deg} 12 12)`} />)}
      </g>
    </svg>
  );
}

export function CodexLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#111" />
      <g fill="none" stroke="#fff" strokeWidth="1.4">
        <ellipse cx="12" cy="12" rx="6.2" ry="2.9" />
        <ellipse cx="12" cy="12" rx="6.2" ry="2.9" transform="rotate(60 12 12)" />
        <ellipse cx="12" cy="12" rx="6.2" ry="2.9" transform="rotate(120 12 12)" />
      </g>
    </svg>
  );
}

export function CursorLogo() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 1.8 21 7v10l-9 5.2L3 17V7z" fill="#111" />
      <path d="M12 12 3 7l9-5.2L21 7z" fill="#4a4a4a" />
      <path d="M12 12v10.2L3 17V7z" fill="#262626" />
      <path d="M12 4.6 18.6 8.4 12 18.8z" fill="#fff" />
    </svg>
  );
}

export function GeminiLogo() {
  return <span className={styles.geminiMark} aria-hidden="true" />;
}
