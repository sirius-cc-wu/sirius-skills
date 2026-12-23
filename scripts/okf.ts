#!/usr/bin/env bun
/**
 * Open Knowledge Format (OKF v0.2) utility for systems engineering artifacts.
 *
 * Capabilities:
 * - Lists live frontmatter catalogs for progressive disclosure via `ls [dir] [--status <s>] [--kind <k>]` (zero disk writes)
 * - Renders read-only Markdown corpus overview, compliance & conformance summaries via `overview [dir]` (zero disk writes)
 * - Validates OKF frontmatter compliance across docs/
 * - Evaluates trust tiers (unverified, machine-confirmed, human-reviewed)
 * - Displays corpus statistics and verification coverage
 * - Optionally generates static index.md files (for static/CI publishing; never required in PRs)
 */

import { stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { getTrustTier, isValidActor, parseFrontmatter, validateConcept } from "./okf/frontmatter";
import { parseConformanceCounts, validateArchitectureAdrLinks } from "./okf/markdown";
import {
  buildCorpusOverview,
  formatCatalogListing,
  formatCorpusOverview,
  formatMasterIndex,
  formatStageIndex,
} from "./okf/render";
import { detectExistingStageDirs, formatBundleName, resolveBundleName, scanConcepts } from "./okf/scanner";
import {
  ACTOR_PATTERN,
  ALLOWED_STATUSES,
  ISO_DATE_PATTERN,
  STAGE_CONFIGS,
  compareDeterministic,
  groupIssuesByFile,
  normalizeStatus,
  toPosixRelative,
  toScalarString,
  toStringList,
} from "./okf/types";

export type {
  AffectedConceptValidation,
  ArchitectureAdrLinkValidationOptions,
  AttentionItem,
  ConceptDocument,
  ConformanceCounts,
  ConformanceFileSummary,
  CorpusOverview,
  LegacyStageStat,
  OkfActor,
  OkfFrontmatter,
  OkfSource,
  StageConfig,
  StageOverview,
  TrustBreakdown,
  TrustTier,
  ValidationIssue,
} from "./okf/types";

export {
  ACTOR_PATTERN,
  ALLOWED_STATUSES,
  ISO_DATE_PATTERN,
  STAGE_CONFIGS,
  buildCorpusOverview,
  compareDeterministic,
  formatBundleName,
  formatCatalogListing,
  formatCorpusOverview,
  formatMasterIndex,
  formatStageIndex,
  getTrustTier,
  isValidActor,
  normalizeStatus,
  parseConformanceCounts,
  parseFrontmatter,
  resolveBundleName,
  scanConcepts,
  toPosixRelative,
  toScalarString,
  toStringList,
  validateArchitectureAdrLinks,
  validateConcept,
};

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
  const bundleName = resolveBundleName(targetDir, bundleOverride);

  if (command === "ls") {
    const concepts = await scanConcepts(targetDir);
    process.stdout.write(formatCatalogListing(concepts, { status: statusFilter, kind: kindFilter }));
  } else if (command === "overview") {
    const existingStageDirs = await detectExistingStageDirs(targetDir);
    const allConcepts = await scanConcepts(targetDir);
    const overview = buildCorpusOverview(allConcepts, existingStageDirs, {
      scopedArchitectureDir: basename(resolve(targetDir)) === "architecture",
    });
    process.stdout.write(formatCorpusOverview(overview, bundleName));
  } else if (command === "validate") {
    const concepts = await scanConcepts(targetDir);
    const adrLinkIssuesByFile = groupIssuesByFile(
      validateArchitectureAdrLinks(concepts, {
        scopedArchitectureDir: basename(resolve(targetDir)) === "architecture",
      })
    );
    let totalErrors = 0;
    let totalWarnings = 0;

    console.log(`Auditing ${concepts.length} concept documents in '${targetDir}' for OKF compliance...\n`);

    for (const doc of concepts) {
      const issues = [
        ...validateConcept(doc.filePath, doc.frontmatter),
        ...(adrLinkIssuesByFile.get(doc.filePath) ?? []),
      ];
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
      const indexContent = formatStageIndex(
        stage.name,
        stage.desc,
        concepts,
        fullStageDir,
        stage.sectionHeading
      );
      const indexPath = join(fullStageDir, "index.md");
      await writeFile(indexPath, indexContent, "utf-8");
      console.log(`  ✓ Generated ${indexPath} (${concepts.length} concepts)`);
    }

    const allConcepts = await scanConcepts(targetDir);
    const overview = buildCorpusOverview(allConcepts, existingStageDirs, {
      scopedArchitectureDir: basename(resolve(targetDir)) === "architecture",
    });
    const masterIndexContent = formatMasterIndex(overview, bundleName);
    const masterIndexPath = join(targetDir, "index.md");
    await writeFile(masterIndexPath, masterIndexContent, "utf-8");
    console.log(`  ✓ Generated master index at ${masterIndexPath}`);
    console.log(`\nOKF indexing complete.`);
  } else if (command === "stats") {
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
