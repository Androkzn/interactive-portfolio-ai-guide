import type { Metadata } from "next";
import Link from "next/link";
import { caseStudyById, type CaseStudyId } from "@/lib/engineering-work";

function getStudy(id: string) {
  try { return caseStudyById(id as CaseStudyId); } catch { return undefined; }
}
export function generateStaticParams() { return ["ai-assisted-plan-review", "step-social-platform", "step-ai-coach"].flatMap((caseId) => ["problem", "role", "decision", "how-it-works", "verification", "outcome", "sources"].map((section) => ({ caseId, section }))); }

export async function generateMetadata({ params }: { params: Promise<{ caseId: string; section: string }> }): Promise<Metadata> {
  const { caseId, section } = await params;
  const study = getStudy(caseId);
  const title = study ? `${study.title} · ${section.replaceAll("-", " ")}` : "Engineering case study";
  const description = study?.metaDescription ?? "A grounded engineering case study with decisions, trade-offs and evidence.";
  return { title, description, openGraph: { title, description, type: "article", images: [`/work/${caseId}/share/${section}/opengraph-image`] }, twitter: { card: "summary_large_image", title, description, images: [`/work/${caseId}/share/${section}/opengraph-image`] } };
}

export default async function ShareLanding({ params }: { params: Promise<{ caseId: string; section: string }> }) {
  const { caseId, section } = await params;
  const study = getStudy(caseId);
  const title = study?.title ?? "Engineering case study";
  return <main style={{ maxWidth: 720, margin: "15vh auto", padding: 24, fontFamily: "Arial, sans-serif" }}><p>Andrei Tekhtelev · shared case section</p><h1>{title}</h1><p style={{ fontSize: 22 }}>A grounded look at the decisions, trade-offs and proof behind the work.</p><Link href={`/work/${caseId}/#case-${section}`}>Open this section on the case study →</Link></main>;
}
