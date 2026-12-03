import type { Metadata } from "next";
import Link from "next/link";

const sections: Record<string, { title: string; hook: string }> = {
  replay: { title: "From the opening move to the deadline", hook: "See the decisions behind a one-hour AI build." },
  rules: { title: "Strict rules, a hard clock", hook: "The constraints that make an AI demo trustworthy." },
  contrast: { title: "The difference is the process", hook: "Same brief. Same AI. A very different outcome." },
  traceability: { title: "Follow one requirement to its proof", hook: "Every claim connected to a test and evidence." },
  stack: { title: "Every choice written down", hook: "Architecture decisions, trade-offs and the reasoning behind them." },
  quality: { title: "How quality is proved", hook: "The cheapest reliable check comes first." },
  extras: { title: "Beyond the brief", hook: "What I built after the sprint — and why it mattered." },
  outcome: { title: "Measured, not claimed", hook: "The result, with the limits left visible." },
};
export function generateStaticParams() { return Object.keys(sections).map((section) => ({ section })); }

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  const item = sections[section] ?? sections.replay;
  return { title: `${item.title} · Technical Challenge`, description: item.hook, openGraph: { title: item.title, description: item.hook, type: "article", images: [`/work/technical-challenge/share/${section}/opengraph-image`] }, twitter: { card: "summary_large_image", title: item.title, description: item.hook, images: [`/work/technical-challenge/share/${section}/opengraph-image`] } };
}

export default async function ShareLanding({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = sections[section] ?? sections.replay;
  return <main style={{ maxWidth: 720, margin: "15vh auto", padding: 24, fontFamily: "Arial, sans-serif" }}><p>Technical Challenge · shared section</p><h1>{item.title}</h1><p style={{ fontSize: 22 }}>{item.hook}</p><Link href={`/work/technical-challenge/#${section}`}>Open this section on the case study →</Link></main>;
}
