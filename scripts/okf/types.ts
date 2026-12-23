import { relative } from "node:path";

export interface OkfActor {
  by: string;
  at?: string;
}

export interface OkfSource {
  id?: string;
  resource?: string;
  title?: string;
  last_modified?: string;
}

export interface OkfFrontmatter {
  type?: string;
  kind?: string;
  title?: string;
  description?: string;
  status?: string;
  id?: string;
  date?: string;
  tags?: string[];
  generated?: OkfActor;
  verified?: OkfActor | OkfActor[];
  sources?: (string | OkfSource)[];
  stale_after?: string;
  supersedes?: string;
  superseded_by?: string;
  amends?: string | string[];
  amended_by?: string | string[];
  okf_version?: string;
  [key: string]: unknown;
}

export interface ConceptDocument {
  filePath: string;
  relativePath: string;
  frontmatter: OkfFrontmatter;
  rawContent: string;
  body: string;
}

export interface ValidationIssue {
  filePath: string;
  field: string;
  message: string;
  severity: "error" | "warning";
}

export type TrustTier = "unverified" | "machine-confirmed" | "human-reviewed";

export const ALLOWED_STATUSES = new Set([
  "deferred",
  "draft",
  "proposed",
  "accepted",
  "rejected",
  "stable",
  "superseded",
  "deprecated",
  "completed",
  "implemented",
]);

export interface StageConfig {
  dir: string;
  name: string;
  desc: string;
  sectionHeading: string;
}

export const STAGE_CONFIGS: readonly StageConfig[] = [
  {
    dir: "proposals",
    name: "Layer 1: Proposals (Intent & RFCs)",
    desc: "Point-in-time problem framing, alternatives, and proposed direction (frozen once decided).",
    sectionHeading: "Proposals",
  },
  {
    dir: "requirements",
    name: "Layer 2a: Requirements (Living Prescriptive Specs)",
    desc: "Prescriptive must/must-not behavioral rules and acceptance examples.",
    sectionHeading: "Requirements",
  },
  {
    dir: "architecture",
    name: "Layer 2b: Architecture (Living System Design)",
    desc: "Subsystem boundaries, wire/IPC interfaces, internal seams, and N+1 architectural views.",
    sectionHeading: "Architecture Specifications",
  },
  {
    dir: "contracts",
    name: "Optional: Standalone Contracts",
    desc: "Legacy/optional standalone external boundary contracts when maintained by a target repository.",
    sectionHeading: "Behavioral Contracts",
  },
  {
    dir: "decisions",
    name: "Layer 3: Decisions (Architecture Decision Records)",
    desc: "Concise, immutable decision log answering why X beat Y and binding invariants.",
    sectionHeading: "Decision Records",
  },
  {
    dir: "execution",
    name: "Layer 4: Execution (Per-Slice Plans)",
    desc: "Ephemeral, just-in-time per-slice builder plans and Stage 4 watchpoints.",
    sectionHeading: "Execution Plans",
  },
  {
    dir: "verification",
    name: "Verification (Gate 2 / Stage 5 Qualification & Conformance)",
    desc: "Formal specification qualification audits, binding verdicts, and conformance records.",
    sectionHeading: "Qualification Reports",
  },
];

export const ACTOR_PATTERN =
  /^(human:[a-zA-Z0-9_.-]+|[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+|process:[a-zA-Z0-9_.-]+)$/;
export const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

export interface TrustBreakdown {
  concepts: number;
  humanReviewed: number;
  machineConfirmed: number;
  unverified: number;
}

export interface StageOverview extends TrustBreakdown {
  dir: string;
  name: string;
  desc: string;
}

export interface AffectedConceptValidation {
  relativePath: string;
  errors: number;
  warnings: number;
}

export interface AttentionItem {
  relativePath: string;
  reasons: string[];
}

export interface ConformanceCounts {
  conforms: number;
  partial: number;
  gap: number;
  notVerified: number;
}

export interface ConformanceFileSummary {
  relativePath: string;
  verificationRelPath: string;
  counts: ConformanceCounts;
}

export interface CorpusOverview {
  totalConcepts: number;
  stages: StageOverview[];
  other: TrustBreakdown;
  totals: TrustBreakdown;
  statusCounts: Array<{ status: string; count: number }>;
  totalErrors: number;
  totalWarnings: number;
  affectedFiles: AffectedConceptValidation[];
  attentionItems: AttentionItem[];
  conformanceSummaries: ConformanceFileSummary[];
  conformanceTotals: ConformanceCounts;
}

export interface LegacyStageStat {
  name: string;
  dir: string;
  desc: string;
  count: number;
}

export interface ArchitectureAdrLinkValidationOptions {
  scopedArchitectureDir?: boolean;
}

/**
 * Safely coerces an arbitrary YAML frontmatter scalar value to a trimmed string.
 * Returns "" for null, undefined, arrays, objects, or non-finite numbers.
 */
export function toScalarString(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") {
    return String(value);
  }
  return "";
}

/**
 * Normalizes a scalar, comma-separated string, or array frontmatter field into
 * a list of trimmed non-empty strings.
 */
export function toStringList(value: unknown): string[] {
  if (typeof value === "string") {
    return value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toScalarString(entry)).filter((entry) => entry.length > 0);
  }
  return [];
}

/**
 * Normalizes a concept lifecycle status using safe scalar coercion and lowercase,
 * defaulting missing or empty values to "draft".
 */
export function normalizeStatus(status: unknown): string {
  const raw = toScalarString(status);
  return raw ? raw.toLowerCase() : "draft";
}

/**
 * Locale-independent UTF-16 code-unit lexicographic comparator.
 */
export function compareDeterministic(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Converts a path to POSIX separators.
 */
export function toPosixPath(filePath: string): string {
  return filePath.replace(/\\/g, "/");
}

/**
 * Computes a POSIX-normalized relative path from `fromDir` to `targetPath`.
 */
export function toPosixRelative(fromDir: string, targetPath: string): string {
  return toPosixPath(relative(fromDir, targetPath));
}

export function groupIssuesByFile(issues: readonly ValidationIssue[]): Map<string, ValidationIssue[]> {
  const byFile = new Map<string, ValidationIssue[]>();
  for (const issue of issues) {
    const existing = byFile.get(issue.filePath);
    if (existing) {
      existing.push(issue);
    } else {
      byFile.set(issue.filePath, [issue]);
    }
  }
  return byFile;
}
