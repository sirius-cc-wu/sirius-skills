import { basename, resolve } from "node:path";
import { getTrustTier, validateConcept } from "./frontmatter";
import { parseConformanceCounts, validateArchitectureAdrLinks } from "./markdown";
import {
  STAGE_CONFIGS,
  compareDeterministic,
  groupIssuesByFile,
  normalizeStatus,
  toPosixPath,
  toPosixRelative,
  toScalarString,
  type AffectedConceptValidation,
  type ArchitectureAdrLinkValidationOptions,
  type AttentionItem,
  type ConceptDocument,
  type ConformanceCounts,
  type ConformanceFileSummary,
  type CorpusOverview,
  type LegacyStageStat,
  type StageOverview,
  type TrustBreakdown,
  type TrustTier,
} from "./types";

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
 * Formats a live progressive-disclosure catalog listing from parsed concept documents.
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
    const badgeParts = [kind, status, tier].filter(Boolean);
    const badge = formatInlineCode(`[${badgeParts.join(" | ")}]`);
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
 * Per OKF v0.2 §8, subdirectory index files contain no YAML frontmatter.
 */
export function formatStageIndex(
  stageName: string,
  stageDescription: string,
  concepts: ConceptDocument[],
  stageDir: string = ".",
  sectionHeading: string = "Documents"
): string {
  const header = [
    `# ${escapeMarkdownBody(stageName)}`,
    "",
    escapeMarkdownBody(stageDescription),
    "",
    `## ${escapeMarkdownBody(sectionHeading)}`,
    "",
    "",
  ].join("\n");

  if (concepts.length === 0) {
    return header + `_No active ${escapeMarkdownBody(sectionHeading.toLowerCase())} recorded in this stage._\n`;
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
  existingStageDirs: ReadonlySet<string> | readonly string[],
  options?: ArchitectureAdrLinkValidationOptions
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
  const adrLinkIssuesByFile = groupIssuesByFile(
    validateArchitectureAdrLinks(concepts, {
      scopedArchitectureDir: options?.scopedArchitectureDir,
    })
  );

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

    const issues = [
      ...validateConcept(doc.filePath, doc.frontmatter),
      ...(adrLinkIssuesByFile.get(doc.filePath) ?? []),
    ];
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

function formatLegacyMasterIndex(stages: LegacyStageStat[], bundleName: string = "Knowledge Bundle"): string {
  const safeBundle = collapseNewlines(bundleName).trim() || "Knowledge Bundle";
  const escapedBundle = escapeMarkdownBody(safeBundle);
  const displayTitle =
    safeBundle === "Knowledge Bundle"
      ? "Systems Engineering Knowledge Bundle"
      : `${safeBundle} Systems Engineering Knowledge Bundle`;

  const lines = [
    "---",
    'okf_version: "0.2"',
    `title: ${formatYamlDoubleQuoted(displayTitle)}`,
    `description: ${formatYamlDoubleQuoted(`Authoritative proposals, living requirements & architecture, architecture decisions, execution plans, and qualification records for ${safeBundle}.`)}`,
    "---",
    "",
    `# ${escapedBundle} Knowledge Bundle (OKF v0.2)`,
    "",
    `This directory contains the authoritative 4-layer systems engineering artifacts (plus post-execution verification) for ${escapedBundle}, structured according to Google Cloud's [Open Knowledge Format (OKF v0.2)](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md).`,
    "",
    "## Progressive Disclosure & Navigation",
    "",
    "To minimize cognitive load and conserve AI agent context windows, explore stage directories via their `index.md` catalogs before reading full specifications:",
    "",
  ];

  for (const stage of stages) {
    lines.push(
      `* [**${escapeLinkLabel(stage.name)}**](${encodeMarkdownLinkTarget(`${stage.dir}/index.md`)}) (${stage.count} concepts) - ${escapeMarkdownBody(stage.desc)}`
    );
  }

  lines.push(
    "",
    "## Trust Tiers",
    "* **Human-Reviewed**: Explicitly signed off by a human authority (`human:<id>`).",
    "* **Machine-Confirmed**: Verified by automated test suites or compiler receipts (`process:<id>`).",
    "* **Unverified**: Draft proposals or specifications pending verification.",
    ""
  );

  return lines.join("\n");
}

/**
 * Generates the master root docs/index.md for the entire knowledge bundle.
 * Supports both `CorpusOverview` (Phase 2) and legacy `LegacyStageStat[]` callers.
 */
export function formatMasterIndex(
  overviewOrStages: CorpusOverview | LegacyStageStat[],
  bundleName?: string
): string {
  if (Array.isArray(overviewOrStages)) {
    return formatLegacyMasterIndex(overviewOrStages, bundleName ?? "Knowledge Bundle");
  }
  return renderBundleDocument(overviewOrStages, bundleName ?? "Knowledge Bundle", {
    includeFrontmatterAndNav: true,
    stageLinkSuffix: "/index.md",
  });
}
