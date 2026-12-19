#!/usr/bin/env bun
/**
 * Open Knowledge Format (OKF v0.2) utility for systems engineering artifacts across repositories.
 *
 * Capabilities:
 * - Validates OKF frontmatter compliance across docs/
 * - Lists live frontmatter catalogs for progressive disclosure via `ls [dir] [--status <s>] [--kind <k>]`
 * - Renders read-only Markdown corpus overview, compliance & conformance summaries via `overview [dir]`
 * - Evaluates trust tiers (unverified, machine-confirmed, human-reviewed)
 * - Displays corpus statistics and verification coverage
 * - Optionally generates static progressive disclosure index.md files for static/CI publishing (never required in PRs)
 */

import { spawnSync } from "node:child_process";
import { realpathSync, type Dirent } from "node:fs";
import { readdir, readFile, writeFile, stat } from "node:fs/promises";
import { join, relative, basename, dirname, resolve } from "node:path";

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
}

export const STAGE_CONFIGS: readonly StageConfig[] = [
  {
    dir: "proposals",
    name: "Layer 1: Proposals (Intent & RFCs)",
    desc: "Point-in-time problem framing, alternatives, and proposed direction (frozen once decided).",
  },
  {
    dir: "requirements",
    name: "Layer 2a: Requirements (Living Prescriptive Specs)",
    desc: "Prescriptive must/must-not behavioral rules and acceptance examples.",
  },
  {
    dir: "architecture",
    name: "Layer 2b: Architecture (Living System Design)",
    desc: "Subsystem boundaries, wire/IPC interfaces, internal seams, and N+1 architectural views.",
  },
  {
    dir: "contracts",
    name: "Optional: Standalone Contracts",
    desc: "Legacy/optional standalone external boundary contracts when maintained by a target repository.",
  },
  {
    dir: "decisions",
    name: "Layer 3: Decisions (Architecture Decision Records)",
    desc: "Concise, immutable decision log answering why X beat Y and binding invariants.",
  },
  {
    dir: "execution",
    name: "Layer 4: Execution (Per-Slice Plans)",
    desc: "Ephemeral, just-in-time per-slice builder plans and Stage 4 watchpoints.",
  },
  {
    dir: "verification",
    name: "Verification (Gate 2 / Stage 5 Qualification & Conformance)",
    desc: "Formal specification qualification audits, binding verdicts, and conformance records.",
  },
];

export const ACTOR_PATTERN = /^(human:[a-zA-Z0-9_.-]+|[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+|process:[a-zA-Z0-9_.-]+)$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?$/;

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
function toPosixPath(filePath: string): string {
  return filePath.replace(/\\/g, "/");
}

/**
 * Computes a POSIX-normalized relative path from `fromDir` to `targetPath`.
 */
export function toPosixRelative(fromDir: string, targetPath: string): string {
  return toPosixPath(relative(fromDir, targetPath));
}

function collapseNewlines(value: string): string {
  return value.replace(/\r\n|\r|\n/g, " ");
}

function formatYamlDoubleQuoted(value: string): string {
  return JSON.stringify(collapseNewlines(value));
}

function escapeMarkdownBody(value: string): string {
  return collapseNewlines(value)
    .replace(/\\/g, "\\\\")
    .replace(/</g, "\\<")
    .replace(/>/g, "\\>");
}

function escapeLinkLabel(value: string, inTableCell: boolean = false): string {
  const escaped = collapseNewlines(value)
    .replace(/\\/g, "\\\\")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/</g, "\\<")
    .replace(/>/g, "\\>")
    .replace(/`/g, "\\`");
  return inTableCell ? escaped.replace(/\|/g, "\\|") : escaped;
}

function encodeMarkdownLinkTarget(posixPath: string): string {
  return toPosixPath(posixPath).replace(/[ ()<>#|\r\n]/g, (ch: string): string => {
    switch (ch) {
      case " ":
        return "%20";
      case "(":
        return "%28";
      case ")":
        return "%29";
      case "<":
        return "%3C";
      case ">":
        return "%3E";
      case "#":
        return "%23";
      case "|":
        return "%7C";
      case "\r":
        return "%0D";
      case "\n":
        return "%0A";
      default:
        return encodeURIComponent(ch);
    }
  });
}

function formatInlineCode(content: string): string {
  const normalized = collapseNewlines(content);
  let maxRun = 0;
  const matches = normalized.match(/`+/g);
  if (matches) {
    for (const run of matches) {
      if (run.length > maxRun) {
        maxRun = run.length;
      }
    }
  }
  const fence = "`".repeat(maxRun + 1);
  const needsPadding =
    normalized.startsWith("`") ||
    normalized.endsWith("`") ||
    normalized.startsWith(" ") ||
    normalized.endsWith(" ");
  return needsPadding ? `${fence} ${normalized} ${fence}` : `${fence}${normalized}${fence}`;
}

/**
 * Extracts frontmatter and body from markdown content.
 */
export function parseFrontmatter(rawContent: string): { frontmatter: OkfFrontmatter | null; body: string } {
  const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: null, body: rawContent };
  }

  try {
    const parsed = Bun.YAML.parse(match[1]);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { frontmatter: null, body: rawContent };
    }
    return { frontmatter: parsed as OkfFrontmatter, body: match[2] };
  } catch {
    return { frontmatter: null, body: rawContent };
  }
}

/**
 * Validates an actor string adhering to OKF v0.2 conventions:
 * - human:<id>
 * - <producer>/<model>
 * - process:<id>
 */
export function isValidActor(actor: string): boolean {
  if (typeof actor !== "string" || !actor.trim()) return false;
  return ACTOR_PATTERN.test(actor.trim());
}

/**
 * Computes the trust tier of an OKF concept document.
 */
export function getTrustTier(frontmatter: OkfFrontmatter): TrustTier {
  const status = normalizeStatus(frontmatter.status);
  if (!frontmatter.verified || status === "draft") {
    return "unverified";
  }

  const verifications = Array.isArray(frontmatter.verified)
    ? frontmatter.verified
    : [frontmatter.verified];

  if (verifications.length === 0) {
    return "unverified";
  }

  let hasValidVerifier = false;

  // If any valid verifier is a human, it qualifies as human-reviewed
  for (const v of verifications) {
    if (v && typeof v === "object" && "by" in v) {
      const by = toScalarString((v as { by?: unknown }).by);
      if (isValidActor(by)) {
        if (by.startsWith("human:")) {
          return "human-reviewed";
        }
        hasValidVerifier = true;
      }
    }
  }

  return hasValidVerifier ? "machine-confirmed" : "unverified";
}

/**
 * Validates a single concept document against OKF v0.2 invariants.
 */
export function validateConcept(filePath: string, frontmatter: OkfFrontmatter | null): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!frontmatter) {
    issues.push({
      filePath,
      field: "frontmatter",
      message: "Missing or unparseable YAML frontmatter",
      severity: "error",
    });
    return issues;
  }

  // Required: type
  if (!frontmatter.type || typeof frontmatter.type !== "string" || !frontmatter.type.trim()) {
    issues.push({
      filePath,
      field: "type",
      message: "Missing required frontmatter field 'type'",
      severity: "error",
    });
  }

  // Required: status
  const rawStatus = toScalarString(frontmatter.status);
  const normalizedStatus = normalizeStatus(frontmatter.status);
  if (!rawStatus) {
    issues.push({
      filePath,
      field: "status",
      message: "Missing required frontmatter field 'status'",
      severity: "error",
    });
  } else if (!ALLOWED_STATUSES.has(normalizedStatus)) {
    issues.push({
      filePath,
      field: "status",
      message: `Invalid status '${rawStatus}'. Must be one of: ${Array.from(ALLOWED_STATUSES).join(", ")}`,
      severity: "error",
    });
  }

  // Recommended: title
  if (!frontmatter.title || typeof frontmatter.title !== "string" || !frontmatter.title.trim()) {
    issues.push({
      filePath,
      field: "title",
      message: "Missing recommended frontmatter field 'title'",
      severity: "warning",
    });
  }

  // Recommended: description (crucial for progressive disclosure via okf ls)
  if (!frontmatter.description || typeof frontmatter.description !== "string" || !frontmatter.description.trim()) {
    issues.push({
      filePath,
      field: "description",
      message: "Missing recommended frontmatter field 'description' (needed for progressive disclosure via okf ls)",
      severity: "warning",
    });
  }

  // Date format checks
  const dateVal = toScalarString(frontmatter.date);
  if (dateVal && !ISO_DATE_PATTERN.test(dateVal)) {
    issues.push({
      filePath,
      field: "date",
      message: `Invalid date format '${dateVal}'. Must be ISO-8601 (YYYY-MM-DD or full timestamp)`,
      severity: "error",
    });
  }

  const staleAfterVal = toScalarString(frontmatter.stale_after);
  if (staleAfterVal && !ISO_DATE_PATTERN.test(staleAfterVal)) {
    issues.push({
      filePath,
      field: "stale_after",
      message: `Invalid stale_after format '${staleAfterVal}'. Must be ISO-8601`,
      severity: "error",
    });
  }

  // Generated validation
  if (frontmatter.generated) {
    if (typeof frontmatter.generated !== "object") {
      issues.push({
        filePath,
        field: "generated",
        message: "'generated' must be an object with 'by' and optional 'at'",
        severity: "error",
      });
    } else {
      const genBy = toScalarString((frontmatter.generated as { by?: unknown }).by);
      if (!genBy || !isValidActor(genBy)) {
        issues.push({
          filePath,
          field: "generated.by",
          message: `Invalid actor format '${genBy}'. Expected human:<id>, <producer>/<model>, or process:<id>`,
          severity: "error",
        });
      }
      const genAt = toScalarString((frontmatter.generated as { at?: unknown }).at);
      if (genAt && !ISO_DATE_PATTERN.test(genAt)) {
        issues.push({
          filePath,
          field: "generated.at",
          message: `Invalid timestamp '${genAt}' in generated.at`,
          severity: "error",
        });
      }
    }
  }

  // Verified validation
  if (frontmatter.verified) {
    const list = Array.isArray(frontmatter.verified) ? frontmatter.verified : [frontmatter.verified];
    for (const v of list) {
      if (typeof v !== "object" || v === null) {
        issues.push({
          filePath,
          field: "verified",
          message: "Verification entry must be an object with 'by' and optional 'at'",
          severity: "error",
        });
      } else {
        const verBy = toScalarString((v as { by?: unknown }).by);
        if (!verBy || !isValidActor(verBy)) {
          issues.push({
            filePath,
            field: "verified.by",
            message: `Invalid actor format '${verBy}'. Expected human:<id>, <producer>/<model>, or process:<id>`,
            severity: "error",
          });
        }
        const verAt = toScalarString((v as { at?: unknown }).at);
        if (verAt && !ISO_DATE_PATTERN.test(verAt)) {
          issues.push({
            filePath,
            field: "verified.at",
            message: `Invalid timestamp '${verAt}' in verified.at`,
            severity: "error",
          });
        }
      }
    }
  }

  // Invariant: superseded status should point to successor
  if (
    rawStatus !== "" &&
    (normalizedStatus === "superseded" || normalizedStatus === "deprecated") &&
    !toScalarString(frontmatter.superseded_by)
  ) {
    issues.push({
      filePath,
      field: "superseded_by",
      message: `Document has status '${normalizedStatus}' but does not specify 'superseded_by'`,
      severity: "warning",
    });
  }

  return issues;
}

/**
 * Scans a directory recursively for markdown concept documents (skipping README.md and index.md)
 * in deterministic POSIX relative-path order.
 */
export async function scanConcepts(dirPath: string): Promise<ConceptDocument[]> {
  const documents: ConceptDocument[] = [];

  async function walk(currentDir: string): Promise<void> {
    let entries: Dirent[];
    try {
      entries = await readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a: Dirent, b: Dirent): number => compareDeterministic(a.name, b.name));

    for (const entry of entries) {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        await walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        const lower = entry.name.toLowerCase();
        // Skip README and index when gathering primary concept items
        if (lower === "readme.md" || lower === "index.md") continue;

        const rawContent = await readFile(fullPath, "utf-8");
        const { frontmatter, body } = parseFrontmatter(rawContent);
        if (frontmatter) {
          documents.push({
            filePath: fullPath,
            relativePath: toPosixRelative(dirPath, fullPath),
            frontmatter,
            rawContent,
            body,
          });
        }
      }
    }
  }

  await walk(dirPath);
  documents.sort((a: ConceptDocument, b: ConceptDocument): number =>
    compareDeterministic(a.relativePath, b.relativePath)
  );
  return documents;
}

/**
 * Formats a live progressive-disclosure catalog listing from scanned OKF concepts.
 */
export function formatCatalogListing(
  concepts: ConceptDocument[],
  options?: { status?: string; kind?: string }
): string {
  const statusFilter = options?.status?.trim().toLowerCase();
  const kindFilter = options?.kind?.trim().toLowerCase();

  const filtered = concepts.filter((doc) => {
    if (statusFilter && normalizeStatus(doc.frontmatter.status) !== statusFilter) {
      return false;
    }
    if (kindFilter && toScalarString(doc.frontmatter.kind).toLowerCase() !== kindFilter) {
      return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    return "_No matching concepts found._\n";
  }

  const sorted = [...filtered].sort((a, b) => {
    const relA = toPosixPath(a.relativePath);
    const relB = toPosixPath(b.relativePath);
    const idA = toScalarString(a.frontmatter.id) || toScalarString(a.frontmatter.title) || relA;
    const idB = toScalarString(b.frontmatter.id) || toScalarString(b.frontmatter.title) || relB;
    const primary = compareDeterministic(idA, idB);
    return primary !== 0 ? primary : compareDeterministic(relA, relB);
  });

  const lines = sorted.map((doc) => {
    const relPosix = toPosixPath(doc.relativePath);
    const title =
      toScalarString(doc.frontmatter.title) ||
      toScalarString(doc.frontmatter.id) ||
      basename(relPosix, ".md");
    const desc = toScalarString(doc.frontmatter.description) || "No description provided.";
    const status = normalizeStatus(doc.frontmatter.status);
    const tier = getTrustTier(doc.frontmatter);
    const kind = toScalarString(doc.frontmatter.kind);
    const badge = formatInlineCode(`[${kind ? `${kind} | ` : ""}${status} | ${tier}]`);
    return `* [${escapeLinkLabel(title)}](${encodeMarkdownLinkTarget(relPosix)}) ${badge} - ${escapeMarkdownBody(desc)}`;
  });

  return lines.join("\n") + "\n";
}

function resolveStageRelativePath(doc: ConceptDocument, stageDir: string): string {
  const relPosix = toPosixPath(doc.relativePath);
  if (stageDir && stageDir !== ".") {
    const fromStage = toPosixRelative(resolve(stageDir), resolve(doc.filePath));
    if (fromStage && fromStage !== ".." && !fromStage.startsWith("../")) {
      return fromStage;
    }
    const normStage = toPosixPath(stageDir).replace(/^\/+|\/+$/g, "");
    if (normStage && relPosix.startsWith(`${normStage}/`)) {
      return relPosix.slice(normStage.length + 1);
    }
  }
  return relPosix || basename(doc.filePath);
}

/**
 * Generates an index.md file for a stage directory using OKF progressive disclosure.
 */
export function formatStageIndex(
  stageName: string,
  stageDescription: string,
  concepts: ConceptDocument[],
  stageDir: string = "."
): string {
  const header = [
    "---",
    'okf_version: "0.2"',
    `title: ${formatYamlDoubleQuoted(stageName)}`,
    `description: ${formatYamlDoubleQuoted(stageDescription)}`,
    "---",
    "",
    `# ${escapeMarkdownBody(stageName)}`,
    "",
    escapeMarkdownBody(stageDescription),
    "",
    "## Concepts",
    "",
    "",
  ].join("\n");

  if (concepts.length === 0) {
    return header + "_No active concept documents recorded in this stage._\n";
  }

  const withStageRel = concepts.map((doc: ConceptDocument) => ({
    doc,
    stageRelPath: resolveStageRelativePath(doc, stageDir),
  }));

  withStageRel.sort((a, b): number => {
    const idA = toScalarString(a.doc.frontmatter.id) || toScalarString(a.doc.frontmatter.title) || a.stageRelPath;
    const idB = toScalarString(b.doc.frontmatter.id) || toScalarString(b.doc.frontmatter.title) || b.stageRelPath;
    const primary = compareDeterministic(idA, idB);
    return primary !== 0 ? primary : compareDeterministic(a.stageRelPath, b.stageRelPath);
  });

  const lines = withStageRel.map(({ doc, stageRelPath }): string => {
    const title =
      toScalarString(doc.frontmatter.title) ||
      toScalarString(doc.frontmatter.id) ||
      basename(stageRelPath, ".md");
    const desc = toScalarString(doc.frontmatter.description) || "No description provided.";
    const status = normalizeStatus(doc.frontmatter.status);
    const tier = getTrustTier(doc.frontmatter);
    const badge = formatInlineCode(`[${status} | ${tier}]`);

    const metadataTags: string[] = [];
    const supersededBy = toScalarString(doc.frontmatter.superseded_by);
    if (supersededBy) {
      metadataTags.push(`superseded_by: ${escapeMarkdownBody(supersededBy)}`);
    }
    const staleAfter = toScalarString(doc.frontmatter.stale_after);
    if (staleAfter) {
      metadataTags.push(`stale_after: ${escapeMarkdownBody(staleAfter)}`);
    }

    const suffix = metadataTags.length > 0 ? ` — ${metadataTags.join(", ")}` : "";
    return `* [${escapeLinkLabel(title)}](${encodeMarkdownLinkTarget(stageRelPath)}) - ${escapeMarkdownBody(desc)} ${badge}${suffix}`;
  });

  return header + lines.join("\n") + "\n";
}

/**
 * Formats a display-friendly bundle name from raw name.
 */
export function formatBundleName(raw: string): string {
  if (!raw || raw === ".") return "Knowledge Bundle";
  if (raw.toLowerCase() === "foxpilot") return "FoxPilot";
  if (raw.toLowerCase() === "thinker") return "Thinker";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function canonicalPath(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

function cleanGitEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.GIT_DIR;
  delete env.GIT_WORK_TREE;
  return env;
}

function resolveLinkedWorktreeMainRepoName(parentDir: string): string | null {
  const gitResult = spawnSync(
    "git",
    ["-C", parentDir, "rev-parse", "--git-dir", "--git-common-dir", "--show-toplevel"],
    {
      encoding: "utf-8",
      env: cleanGitEnv(),
    }
  );
  if (gitResult.status !== 0 || !gitResult.stdout) {
    return null;
  }

  const lines = gitResult.stdout
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 3) {
    return null;
  }

  const [rawGitDir, rawCommonDir, rawTopLevel] = lines;
  const resolvedGitDir = canonicalPath(resolve(parentDir, rawGitDir));
  const resolvedCommonDir = canonicalPath(resolve(parentDir, rawCommonDir));
  if (
    resolvedGitDir === resolvedCommonDir ||
    basename(resolvedCommonDir) !== ".git" ||
    canonicalPath(parentDir) !== canonicalPath(rawTopLevel)
  ) {
    return null;
  }

  return basename(dirname(resolvedCommonDir));
}

/**
 * Resolves the display bundle name from a target docs directory and optional override,
 * normalizing linked git worktree checkout root `docs/` paths back to the main repository name.
 */
export function resolveBundleName(targetDir: string, bundleOverride?: string | null): string {
  if (bundleOverride && bundleOverride.trim()) {
    return bundleOverride.trim();
  }

  const resolvedTarget = resolve(targetDir);
  if (basename(resolvedTarget) !== "docs") {
    return formatBundleName(basename(resolvedTarget));
  }

  const parentDir = dirname(resolvedTarget);
  return formatBundleName(resolveLinkedWorktreeMainRepoName(parentDir) ?? basename(parentDir));
}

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

const RULE_ID_HEADERS = new Set(["rule", "id", "rule #", "rule id"]);

function stripNonTableBlocks(markdownBody: string): string[] {
  const rawLines = markdownBody.split(/\r?\n/);
  const cleanedLines: string[] = [];
  let fenceChar: "`" | "~" | null = null;
  let fenceLen = 0;
  let inComment = false;

  for (const rawLine of rawLines) {
    if (fenceChar !== null) {
      const closeMatch = rawLine.match(/^[ ]{0,3}(`+|~+)[ \t]*$/);
      if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
        fenceChar = null;
        fenceLen = 0;
      }
      continue;
    }

    let line = rawLine;
    if (inComment) {
      const endIdx = line.indexOf("-->");
      if (endIdx === -1) {
        continue;
      }
      line = line.slice(endIdx + 3);
      inComment = false;
    }

    const fenceMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      const info = fenceMatch[2];
      if (marker[0] === "~" || !info.includes("`")) {
        fenceChar = marker[0] as "`" | "~";
        fenceLen = marker.length;
        continue;
      }
    }

    if (/^(?: {4}|\t)/.test(line)) {
      continue;
    }

    while (true) {
      const startIdx = line.indexOf("<!--");
      if (startIdx === -1) break;
      const endIdx = line.indexOf("-->", startIdx + 4);
      if (endIdx === -1) {
        line = line.slice(0, startIdx);
        inComment = true;
        break;
      }
      line = line.slice(0, startIdx) + line.slice(endIdx + 3);
    }

    cleanedLines.push(line);
  }

  return cleanedLines;
}

function splitGfmTableRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const cells: string[] = [];
  let current = "";
  let hasUnescapedPipe = false;
  let endedWithUnescapedPipe = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\" && i + 1 < trimmed.length) {
      const next = trimmed[i + 1];
      if (next === "|" || next === "\\") {
        current += next;
        i += 1;
        endedWithUnescapedPipe = false;
        continue;
      }
    }
    if (ch === "|") {
      hasUnescapedPipe = true;
      cells.push(current);
      current = "";
      endedWithUnescapedPipe = true;
      continue;
    }
    current += ch;
    endedWithUnescapedPipe = false;
  }

  if (!hasUnescapedPipe) {
    return null;
  }

  cells.push(current);
  if (trimmed.startsWith("|")) {
    cells.shift();
  }
  if (endedWithUnescapedPipe) {
    cells.pop();
  }

  return cells.map((cell) => cell.trim());
}

function stripCellMarkers(raw: string): string {
  let value = raw.trim();
  let previous: string;
  do {
    previous = value;
    if (value.startsWith("**") && value.endsWith("**") && value.length >= 4) {
      value = value.slice(2, -2).trim();
    } else if (value.startsWith("`") && value.endsWith("`") && value.length >= 2) {
      value = value.slice(1, -1).trim();
    }
  } while (value !== previous);
  return value;
}

function isGfmSeparatorRow(cells: string[], expectedLength: number): boolean {
  if (cells.length !== expectedLength || cells.length === 0) {
    return false;
  }
  return cells.every((cell) => /^:?-{1,}:?$/.test(cell));
}

function matchConformanceStatus(rawStatus: string): keyof ConformanceCounts | null {
  const normalized = stripCellMarkers(rawStatus).replace(/\s+/g, " ").toLowerCase();
  switch (normalized) {
    case "conforms":
      return "conforms";
    case "partial":
      return "partial";
    case "gap":
      return "gap";
    case "not verified":
      return "notVerified";
    default:
      return null;
  }
}

/**
 * Parses ADR-004 conformance status counts from a verification document's Markdown body,
 * ignoring fenced/indented code blocks, HTML comments, and non-conformance tables,
 * and deduplicating unique normalized rule IDs across the document.
 */
export function parseConformanceCounts(markdownBody: string): ConformanceCounts {
  const counts: ConformanceCounts = {
    conforms: 0,
    partial: 0,
    gap: 0,
    notVerified: 0,
  };
  const seenRuleIds = new Set<string>();
  const lines = stripNonTableBlocks(markdownBody);

  let i = 0;
  while (i + 1 < lines.length) {
    const headerCells = splitGfmTableRow(lines[i]);
    if (!headerCells) {
      i += 1;
      continue;
    }

    const sepCells = splitGfmTableRow(lines[i + 1]);
    if (!sepCells || !isGfmSeparatorRow(sepCells, headerCells.length)) {
      i += 1;
      continue;
    }

    const normalizedHeaders = headerCells.map((h) => stripCellMarkers(h).toLowerCase());
    const statusColIdx = normalizedHeaders.findIndex((h) => h === "status");
    const ruleColIdx = normalizedHeaders.findIndex((h) => RULE_ID_HEADERS.has(h));

    i += 2;
    if (statusColIdx === -1 || ruleColIdx === -1) {
      continue;
    }

    while (i < lines.length) {
      const rowLine = lines[i];
      if (!rowLine.trim()) break;
      const rowCells = splitGfmTableRow(rowLine);
      if (!rowCells) break;

      const rawRuleId = stripCellMarkers(rowCells[ruleColIdx] ?? "");
      const normalizedRuleId = rawRuleId.replace(/\s+/g, " ").trim().toLowerCase();
      const matchedStatus = matchConformanceStatus(rowCells[statusColIdx] ?? "");

      if (normalizedRuleId && matchedStatus && !seenRuleIds.has(normalizedRuleId)) {
        seenRuleIds.add(normalizedRuleId);
        counts[matchedStatus] += 1;
      }
      i += 1;
    }
  }

  return counts;
}

function isConformanceFile(relPosix: string): boolean {
  if (!relPosix.startsWith("verification/")) {
    return false;
  }
  const fileName = relPosix.slice(relPosix.lastIndexOf("/") + 1);
  return /^conformance-.*\.md$/i.test(fileName);
}

function createEmptyTrustBreakdown(): TrustBreakdown {
  return {
    concepts: 0,
    humanReviewed: 0,
    machineConfirmed: 0,
    unverified: 0,
  };
}

function recordTrustTier(target: TrustBreakdown, tier: TrustTier): void {
  target.concepts += 1;
  if (tier === "human-reviewed") {
    target.humanReviewed += 1;
  } else if (tier === "machine-confirmed") {
    target.machineConfirmed += 1;
  } else {
    target.unverified += 1;
  }
}

function formatCountWord(count: number, singular: string, plural: string = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Pure aggregation over already-scanned OKF concepts and verified 4-layer stage directories.
 */
export function buildCorpusOverview(
  concepts: readonly ConceptDocument[],
  existingStageDirs: ReadonlySet<string> | readonly string[]
): CorpusOverview {
  const stageDirSet =
    existingStageDirs instanceof Set ? existingStageDirs : new Set<string>(existingStageDirs);

  const stageBuckets = new Map<string, StageOverview>();
  const stages: StageOverview[] = [];
  for (const stage of STAGE_CONFIGS) {
    if (!stageDirSet.has(stage.dir)) continue;
    const entry: StageOverview = {
      dir: stage.dir,
      name: stage.name,
      desc: stage.desc,
      ...createEmptyTrustBreakdown(),
    };
    stageBuckets.set(stage.dir, entry);
    stages.push(entry);
  }

  const other = createEmptyTrustBreakdown();
  const totals = createEmptyTrustBreakdown();
  const statusMap = new Map<string, number>();
  const affectedFiles: AffectedConceptValidation[] = [];
  const attentionItems: AttentionItem[] = [];
  const conformanceSummaries: ConformanceFileSummary[] = [];
  const conformanceTotals: ConformanceCounts = {
    conforms: 0,
    partial: 0,
    gap: 0,
    notVerified: 0,
  };
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const doc of concepts) {
    const relPosix = toPosixPath(doc.relativePath);
    const slashIdx = relPosix.indexOf("/");
    const topSegment = slashIdx === -1 ? "" : relPosix.slice(0, slashIdx);
    const stageBucket = topSegment ? stageBuckets.get(topSegment) : undefined;

    const tier = getTrustTier(doc.frontmatter);
    recordTrustTier(stageBucket ?? other, tier);
    recordTrustTier(totals, tier);

    const status = normalizeStatus(doc.frontmatter.status);
    statusMap.set(status, (statusMap.get(status) ?? 0) + 1);

    const issues = validateConcept(doc.filePath, doc.frontmatter);
    let docErrors = 0;
    let docWarnings = 0;
    for (const issue of issues) {
      if (issue.severity === "error") {
        docErrors += 1;
      } else {
        docWarnings += 1;
      }
    }
    totalErrors += docErrors;
    totalWarnings += docWarnings;

    if (docErrors > 0 || docWarnings > 0) {
      affectedFiles.push({
        relativePath: relPosix,
        errors: docErrors,
        warnings: docWarnings,
      });
    }

    const isRetired = status === "superseded" || status === "deprecated";
    const attentionReasons: string[] = [];
    if (!isRetired && status === "draft") {
      attentionReasons.push("draft");
    }
    if (!isRetired && tier === "unverified") {
      attentionReasons.push("unverified");
    }
    if (docErrors > 0) {
      attentionReasons.push(formatCountWord(docErrors, "error"));
    }
    if (docWarnings > 0) {
      attentionReasons.push(formatCountWord(docWarnings, "warning"));
    }
    if (attentionReasons.length > 0) {
      attentionItems.push({
        relativePath: relPosix,
        reasons: attentionReasons,
      });
    }

    if (isConformanceFile(relPosix)) {
      const counts = parseConformanceCounts(doc.body);
      const totalRows = counts.conforms + counts.partial + counts.gap + counts.notVerified;
      if (totalRows > 0) {
        conformanceSummaries.push({
          relativePath: relPosix,
          verificationRelPath: relPosix.slice("verification/".length),
          counts,
        });
        conformanceTotals.conforms += counts.conforms;
        conformanceTotals.partial += counts.partial;
        conformanceTotals.gap += counts.gap;
        conformanceTotals.notVerified += counts.notVerified;
      }
    }
  }

  const statusCounts = Array.from(statusMap.entries())
    .sort(([a], [b]) => compareDeterministic(a, b))
    .map(([status, count]) => ({ status, count }));

  affectedFiles.sort((a, b) => compareDeterministic(a.relativePath, b.relativePath));
  attentionItems.sort((a, b) => compareDeterministic(a.relativePath, b.relativePath));
  conformanceSummaries.sort((a, b) => compareDeterministic(a.relativePath, b.relativePath));

  return {
    totalConcepts: concepts.length,
    stages,
    other,
    totals,
    statusCounts,
    totalErrors,
    totalWarnings,
    affectedFiles,
    attentionItems,
    conformanceSummaries,
    conformanceTotals,
  };
}

interface BundleRenderOptions {
  includeFrontmatterAndNav: boolean;
  stageLinkSuffix: "/" | "/index.md";
}

function renderBundleDocument(
  overview: CorpusOverview,
  bundleName: string,
  options: BundleRenderOptions
): string {
  const safeBundle = collapseNewlines(bundleName).trim() || "Knowledge Bundle";
  const escapedBundle = escapeMarkdownBody(safeBundle);
  const lines: string[] = [];

  if (options.includeFrontmatterAndNav) {
    const displayTitle =
      safeBundle === "Knowledge Bundle"
        ? "Systems Engineering Knowledge Bundle"
        : `${safeBundle} Systems Engineering Knowledge Bundle`;
    lines.push(
      "---",
      'okf_version: "0.2"',
      `title: ${formatYamlDoubleQuoted(displayTitle)}`,
      `description: ${formatYamlDoubleQuoted(`Authoritative proposals, living requirements & architecture, architecture decisions, execution plans, and qualification records for ${safeBundle}.`)}`,
      "---",
      "",
      `# ${escapedBundle} Knowledge Bundle (OKF v0.2)`,
      "",
      `This directory contains the authoritative 4-layer systems engineering artifacts (plus post-execution verification) for ${escapedBundle}, structured according to Google Cloud's [Open Knowledge Format (OKF v0.2)](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md).`
    );
  } else {
    lines.push(
      `# ${escapedBundle} Knowledge Bundle Overview (OKF v0.2)`,
      "",
      `Live read-only overview of the 4-layer systems engineering artifacts (plus post-execution verification) for ${escapedBundle}, structured according to Google Cloud's [Open Knowledge Format (OKF v0.2)](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md).`
    );
  }

  lines.push(
    "",
    "## Corpus Overview",
    "",
    "| Stage | Concepts | Human-Reviewed | Machine-Confirmed | Unverified |",
    "| --- | ---: | ---: | ---: | ---: |"
  );

  for (const stage of overview.stages) {
    const stageLink = `[${escapeLinkLabel(stage.name, true)}](${encodeMarkdownLinkTarget(`${stage.dir}${options.stageLinkSuffix}`)})`;
    lines.push(
      `| ${stageLink} | ${stage.concepts} | ${stage.humanReviewed} | ${stage.machineConfirmed} | ${stage.unverified} |`
    );
  }

  if (overview.other.concepts > 0) {
    lines.push(
      `| Other | ${overview.other.concepts} | ${overview.other.humanReviewed} | ${overview.other.machineConfirmed} | ${overview.other.unverified} |`
    );
  }

  lines.push(
    `| **Total** | ${overview.totals.concepts} | ${overview.totals.humanReviewed} | ${overview.totals.machineConfirmed} | ${overview.totals.unverified} |`
  );

  lines.push("", "## Lifecycle & Compliance", "");

  if (overview.statusCounts.length === 0) {
    lines.push("- **Lifecycle Statuses**: _None_");
  } else {
    const statusSummary = overview.statusCounts
      .map((item) => `${escapeMarkdownBody(item.status)}: ${item.count}`)
      .join(", ");
    lines.push(`- **Lifecycle Statuses**: ${statusSummary}`);
  }

  lines.push(
    `- **Validation Health**: ${formatCountWord(overview.totalErrors, "error")}, ${formatCountWord(overview.totalWarnings, "warning")} across ${formatCountWord(overview.totalConcepts, "concept")}`
  );

  if (overview.affectedFiles.length > 0) {
    lines.push("- **Affected Files**:");
    for (const file of overview.affectedFiles) {
      const link = `[${escapeLinkLabel(file.relativePath)}](${encodeMarkdownLinkTarget(file.relativePath)})`;
      lines.push(
        `  * ${link} — ${formatCountWord(file.errors, "error")}, ${formatCountWord(file.warnings, "warning")}`
      );
    }
  }

  if (overview.attentionItems.length > 0) {
    lines.push("", "## Attention Needed", "");
    for (const item of overview.attentionItems) {
      const link = `[${escapeLinkLabel(item.relativePath)}](${encodeMarkdownLinkTarget(item.relativePath)})`;
      lines.push(`* ${link} — ${formatInlineCode(item.reasons.join(" | "))}`);
    }
  }

  if (overview.conformanceSummaries.length > 0) {
    lines.push(
      "",
      "## Conformance Summary",
      "",
      "| Document | Conforms | Partial | Gap | Not verified |",
      "| --- | ---: | ---: | ---: | ---: |"
    );
    for (const summary of overview.conformanceSummaries) {
      const link = `[${escapeLinkLabel(summary.verificationRelPath, true)}](${encodeMarkdownLinkTarget(summary.relativePath)})`;
      const { conforms, partial, gap, notVerified } = summary.counts;
      lines.push(`| ${link} | ${conforms} | ${partial} | ${gap} | ${notVerified} |`);
    }
    const totals = overview.conformanceTotals;
    lines.push(
      `| **Total** | ${totals.conforms} | ${totals.partial} | ${totals.gap} | ${totals.notVerified} |`
    );
  }

  if (options.includeFrontmatterAndNav) {
    lines.push(
      "",
      "## Progressive Disclosure & Navigation",
      "",
      "To minimize cognitive load and conserve AI agent context windows, explore stage directories via their `index.md` catalogs before reading full specifications:",
      ""
    );

    for (const stage of overview.stages) {
      const stageLink = `[**${escapeLinkLabel(stage.name)}**](${encodeMarkdownLinkTarget(`${stage.dir}/index.md`)})`;
      lines.push(
        `* ${stageLink} (${formatCountWord(stage.concepts, "concept")}) - ${escapeMarkdownBody(stage.desc)}`
      );
    }
  }

  lines.push(
    "",
    "## Trust Tiers",
    "",
    "* **Human-Reviewed**: Explicitly signed off by a human authority (`human:<id>`).",
    "* **Machine-Confirmed**: Verified by automated test suites or compiler receipts (`process:<id>`).",
    "* **Unverified**: Draft proposals or specifications pending verification.",
    ""
  );

  return lines.join("\n");
}

/**
 * Renders the pure-Markdown read-only corpus overview report (no YAML frontmatter, no index.md links).
 */
export function formatCorpusOverview(
  overview: CorpusOverview,
  bundleName: string = "Knowledge Bundle"
): string {
  return renderBundleDocument(overview, bundleName, {
    includeFrontmatterAndNav: false,
    stageLinkSuffix: "/",
  });
}

/**
 * Generates the master root docs/index.md for the entire knowledge bundle.
 */
export function formatMasterIndex(
  overview: CorpusOverview,
  bundleName: string = "Knowledge Bundle"
): string {
  return renderBundleDocument(overview, bundleName, {
    includeFrontmatterAndNav: true,
    stageLinkSuffix: "/index.md",
  });
}

async function detectExistingStageDirs(targetDir: string): Promise<string[]> {
  const existingStageDirs: string[] = [];
  for (const stage of STAGE_CONFIGS) {
    const fullStageDir = join(targetDir, stage.dir);
    try {
      if ((await stat(fullStageDir)).isDirectory()) {
        existingStageDirs.push(stage.dir);
      }
    } catch {
      continue;
    }
  }
  return existingStageDirs;
}

/**
 * Main execution dispatcher for CLI.
 */
async function main(): Promise<void> {
  const rawArgs = process.argv.slice(2);
  let bundleOverride: string | null = null;
  let statusFilter: string | undefined;
  let kindFilter: string | undefined;
  const filteredArgs: string[] = [];

  for (let i = 0; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (arg === "--bundle" || arg === "-b") {
      bundleOverride = rawArgs[++i] || null;
    } else if (arg.startsWith("--bundle=")) {
      bundleOverride = arg.slice("--bundle=".length) || null;
    } else if (arg === "--status") {
      statusFilter = rawArgs[++i] || undefined;
    } else if (arg.startsWith("--status=")) {
      statusFilter = arg.slice("--status=".length) || undefined;
    } else if (arg === "--kind") {
      kindFilter = rawArgs[++i] || undefined;
    } else if (arg.startsWith("--kind=")) {
      kindFilter = arg.slice("--kind=".length) || undefined;
    } else {
      filteredArgs.push(arg);
    }
  }

  const command = filteredArgs[0] || "help";
  const targetDir = filteredArgs[1] || "docs";

  if (command === "ls") {
    const concepts = await scanConcepts(targetDir);
    process.stdout.write(formatCatalogListing(concepts, { status: statusFilter, kind: kindFilter }));
  } else if (command === "overview") {
    const bundleName = resolveBundleName(targetDir, bundleOverride);
    const existingStageDirs = await detectExistingStageDirs(targetDir);
    const allConcepts = await scanConcepts(targetDir);
    const overview = buildCorpusOverview(allConcepts, existingStageDirs);
    process.stdout.write(formatCorpusOverview(overview, bundleName));
  } else if (command === "validate") {
    const concepts = await scanConcepts(targetDir);
    let totalErrors = 0;
    let totalWarnings = 0;

    console.log(`Auditing ${concepts.length} concept documents in '${targetDir}' for OKF compliance...\n`);

    for (const doc of concepts) {
      const issues = validateConcept(doc.filePath, doc.frontmatter);
      const errors = issues.filter((i) => i.severity === "error");
      const warnings = issues.filter((i) => i.severity === "warning");

      if (errors.length > 0 || warnings.length > 0) {
        console.log(`📄 ${doc.relativePath}:`);
        for (const issue of errors) {
          console.log(`   ❌ [${issue.field}]: ${issue.message}`);
          totalErrors++;
        }
        for (const issue of warnings) {
          console.log(`   ⚠️  [${issue.field}]: ${issue.message}`);
          totalWarnings++;
        }
      }
    }

    console.log(`\nOKF Validation Summary: ${concepts.length} checked, ${totalErrors} errors, ${totalWarnings} warnings.`);
    if (totalErrors > 0) {
      process.exit(1);
    }
  } else if (command === "index") {
    const bundleName = resolveBundleName(targetDir, bundleOverride);
    console.log(`Updating OKF progressive disclosure indexes in '${targetDir}' for ${bundleName}...`);

    const existingStageDirs: string[] = [];

    for (const stage of STAGE_CONFIGS) {
      const fullStageDir = join(targetDir, stage.dir);
      try {
        if (!(await stat(fullStageDir)).isDirectory()) {
          continue;
        }
      } catch {
        continue;
      }

      existingStageDirs.push(stage.dir);
      const concepts = await scanConcepts(fullStageDir);
      const indexContent = formatStageIndex(stage.name, stage.desc, concepts, fullStageDir);
      const indexPath = join(fullStageDir, "index.md");
      await writeFile(indexPath, indexContent, "utf-8");
      console.log(`  ✓ Generated ${indexPath} (${concepts.length} concepts)`);
    }

    // Generate root docs/index.md from full corpus scan
    const allConcepts = await scanConcepts(targetDir);
    const overview = buildCorpusOverview(allConcepts, existingStageDirs);
    const masterIndexContent = formatMasterIndex(overview, bundleName);
    const masterIndexPath = join(targetDir, "index.md");
    await writeFile(masterIndexPath, masterIndexContent, "utf-8");
    console.log(`  ✓ Generated master index at ${masterIndexPath}`);
    console.log(`\nOKF indexing complete.`);
  } else if (command === "stats") {
    const bundleName = resolveBundleName(targetDir, bundleOverride);
    const concepts = await scanConcepts(targetDir);
    const byType = new Map<string, number>();
    const byStatus = new Map<string, number>();
    const byTrust = new Map<string, number>();

    for (const doc of concepts) {
      const type = toScalarString(doc.frontmatter.type) || "unknown";
      const status = normalizeStatus(doc.frontmatter.status);
      const trust = getTrustTier(doc.frontmatter);

      byType.set(type, (byType.get(type) || 0) + 1);
      byStatus.set(status, (byStatus.get(status) || 0) + 1);
      byTrust.set(trust, (byTrust.get(trust) || 0) + 1);
    }

    console.log(`\n${bundleName} OKF Knowledge Corpus Statistics (${concepts.length} total concepts):`);
    console.log(`\nBy Concept Type:`);
    for (const [type, count] of byType.entries()) {
      console.log(`  - ${type}: ${count}`);
    }
    console.log(`\nBy Lifecycle Status:`);
    for (const [status, count] of byStatus.entries()) {
      console.log(`  - ${status}: ${count}`);
    }
    console.log(`\nBy Trust Tier:`);
    for (const [trust, count] of byTrust.entries()) {
      console.log(`  - ${trust}: ${count}`);
    }
    console.log();
  } else {
    console.log(`Usage: bun scripts/okf.ts <command> [dir] [options]

Commands:
  ls [dir]         List live frontmatter catalog for progressive disclosure (default: docs; read-only)
  overview [dir]   Print read-only Markdown corpus overview, compliance & conformance summary (default: docs)
  validate [dir]   Validate OKF frontmatter compliance across documents (default: docs)
  stats [dir]      Display concept types, lifecycle status, and trust tier metrics
  index [dir]      [Optional] Generate static index.md files for static/CI publishing (never required in PRs)
  help             Show this help message

Options:
  --status <status>    Filter \`ls\` output by lifecycle status (case-insensitive)
  --kind <kind>        Filter \`ls\` output by frontmatter kind (case-insensitive)
  -b, --bundle <name>  Override the knowledge bundle display name (e.g. "Thinker")
`);
  }
}

if (import.meta.main) {
  main().catch((err: unknown) => {
    console.error("Fatal error:", err);
    process.exit(1);
  });
}
