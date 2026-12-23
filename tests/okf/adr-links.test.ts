import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildCorpusOverview,
  scanConcepts,
  validateArchitectureAdrLinks,
  type ConceptDocument,
} from "../../scripts/okf";
import { makeConcept, runOkfCli, withTempDocs, writeMarkdownDoc } from "./helpers";

/**
 * ADR-019 D3 / I2 / I3: Architecture -> ADR link validation, code block immunity,
 * disk fallback, CLI validate exit status, and corpus overview accounting.
 */
describe("Architecture-to-ADR Link Validation", () => {
  test("accepts links to accepted ADRs including anchors and queries", () => {
    const docs: ConceptDocument[] = [
      makeConcept(
        "architecture/core.md",
        { type: "Architecture", title: "Core", description: "Core arch", status: "accepted" },
        [
          "See [ADR-019](../decisions/adr-019-dependency.md).",
          "See [section](../decisions/adr-019-dependency.md#rules) and [query](../decisions/adr-019-dependency.md?v=1).",
          "See [title](../decisions/adr-019-dependency.md \"Rationale\").",
          "Ignore [external](https://example.com/decisions/adr-999-ext.md) and [anchor](#local).",
        ].join("\n")
      ),
      makeConcept("decisions/adr-019-dependency.md", {
        type: "Architecture Decision",
        title: "ADR-019",
        description: "Dependency rule",
        status: "accepted",
      }),
    ];

    expect(validateArchitectureAdrLinks(docs)).toEqual([]);
  });

  test("rejects links from architecture documents to non-accepted ADRs", () => {
    const invalidStatuses = ["superseded", "deprecated", "draft", "proposed"];
    for (const badStatus of invalidStatuses) {
      const docs: ConceptDocument[] = [
        makeConcept(
          "architecture/sub/subsystem.md",
          { type: "Architecture", title: "Sub", description: "Sub", status: "accepted" },
          `Rationale: [ADR](../../decisions/adr-010-old.md#details).`
        ),
        makeConcept("decisions/adr-010-old.md", {
          type: "Architecture Decision",
          title: "ADR-010",
          description: "Old decision",
          status: badStatus,
        }),
      ];

      const issues = validateArchitectureAdrLinks(docs);
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        filePath: docs[0].filePath,
        field: "adr_link",
        severity: "error",
      });
      expect(issues[0]?.message).toContain(`target status is '${badStatus}'`);
      expect(issues[0]?.message).toContain("../../decisions/adr-010-old.md#details");
    }
  });

  test("rejects broken or missing ADR links from architecture documents", () => {
    const docs: ConceptDocument[] = [
      makeConcept(
        "architecture/core.md",
        { type: "Architecture", title: "Core", description: "Core", status: "accepted" },
        "Missing [ADR-999](../decisions/adr-999-missing.md)."
      ),
    ];

    const issues = validateArchitectureAdrLinks(docs);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      filePath: docs[0].filePath,
      field: "adr_link",
      severity: "error",
      message: "Broken ADR link '../decisions/adr-999-missing.md': file not found",
    });
  });

  test("ignores ADR links inside fenced code blocks and inline code spans", () => {
    const docs: ConceptDocument[] = [
      makeConcept(
        "architecture/core.md",
        { type: "Architecture", title: "Core", description: "Core", status: "accepted" },
        [
          "Inline `[bad](../decisions/adr-999-inline.md)` and ``[bad2](../decisions/adr-998-inline.md)``.",
          "",
          "```markdown",
          "Do not follow [fenced](../decisions/adr-997-fenced.md).",
          "```",
          "",
          "~~~md",
          "Do not follow [tilde](../decisions/adr-996-tilde.md).",
          "~~~",
        ].join("\n")
      ),
    ];

    expect(validateArchitectureAdrLinks(docs)).toEqual([]);
  });

  test("falls back to reading ADR status from disk when decisions are absent from concepts", async () => {
    await withTempDocs(async (docsDir) => {
      writeMarkdownDoc(docsDir, {
        relPath: "architecture/net/gateway.md",
        status: "accepted",
        body: [
          "Good [ADR-019](../../decisions/adr-019-accepted.md).",
          "Bad [ADR-012](../../decisions/adr-012-superseded.md).",
          "Missing [ADR-404](../../decisions/adr-404-missing.md).",
        ].join("\n"),
      });
      writeMarkdownDoc(docsDir, {
        relPath: "decisions/adr-019-accepted.md",
        type: "Architecture Decision",
        status: "accepted",
      });
      writeMarkdownDoc(docsDir, {
        relPath: "decisions/adr-012-superseded.md",
        type: "Architecture Decision",
        status: "superseded",
      });

      const archConcepts = await scanConcepts(join(docsDir, "architecture"));
      expect(archConcepts).toHaveLength(1);

      const issues = validateArchitectureAdrLinks(archConcepts, { scopedArchitectureDir: true });
      expect(issues).toHaveLength(2);
      expect(issues.every((i) => i.field === "adr_link" && i.severity === "error")).toBe(true);
      expect(issues.some((i) => i.message.includes("target status is 'superseded'"))).toBe(true);
      expect(issues.some((i) => i.message.includes("file not found"))).toBe(true);
    });
  });

  test("completes quickly on pathological unclosed link syntax with repeated backslashes", () => {
    const hostileBody = `See [${"\\".repeat(40)}x`;
    const docs: ConceptDocument[] = [
      makeConcept(
        "architecture/core.md",
        { type: "Architecture", title: "Core", description: "Core", status: "accepted" },
        hostileBody
      ),
    ];

    const startMs = performance.now();
    const issues = validateArchitectureAdrLinks(docs);
    const elapsedMs = performance.now() - startMs;

    expect(issues).toEqual([]);
    expect(elapsedMs).toBeLessThan(100);
  });

  test("ignores non-architecture docs under an ancestor directory named architecture while enforcing scoped architecture scans", async () => {
    const baseTmp = mkdtempSync(join(tmpdir(), "sirius-okf-ancestor-arch-"));
    try {
      const docsDir = join(baseTmp, "architecture", "repo", "docs");
      writeMarkdownDoc(docsDir, {
        relPath: "decisions/adr-019.md",
        type: "Architecture Decision",
        status: "accepted",
        body: "See [ADR-010](./adr-010-old.md).",
      });
      writeMarkdownDoc(docsDir, {
        relPath: "proposals/prop-1.md",
        type: "Proposal",
        status: "proposed",
        body: "Compare [ADR-010](../decisions/adr-010-old.md).",
      });
      writeMarkdownDoc(docsDir, {
        relPath: "requirements/req-1.md",
        type: "Requirement",
        status: "accepted",
        body: "Context [ADR-010](../decisions/adr-010-old.md).",
      });
      writeMarkdownDoc(docsDir, {
        relPath: "decisions/adr-010-old.md",
        type: "Architecture Decision",
        status: "superseded",
        body: "Old decision.",
      });

      const concepts = await scanConcepts(docsDir);
      expect(validateArchitectureAdrLinks(concepts)).toEqual([]);
      expect(runOkfCli(["validate", docsDir]).exitCode).toBe(0);

      writeMarkdownDoc(docsDir, {
        relPath: "architecture/sub.md",
        type: "Architecture",
        status: "accepted",
        body: "Bad link [ADR-010](../decisions/adr-010-old.md).",
      });

      const scopedCli = runOkfCli(["validate", join(docsDir, "architecture")]);
      expect(scopedCli.exitCode).toBe(1);
      expect(scopedCli.stdout).toContain("[adr_link]");
      expect(scopedCli.stdout).toContain("target status is 'superseded'");
    } finally {
      rmSync(baseTmp, { recursive: true, force: true });
    }
  });

  test("reports broken adr_link instead of crashing when target path is a directory", async () => {
    await withTempDocs(async (docsDir) => {
      mkdirSync(join(docsDir, "decisions", "adr-directory.md"), { recursive: true });
      writeMarkdownDoc(docsDir, {
        relPath: "architecture/core.md",
        status: "accepted",
        body: "See [Dir ADR](../decisions/adr-directory.md).",
      });

      const concepts = await scanConcepts(docsDir);
      const issues = validateArchitectureAdrLinks(concepts);
      expect(issues).toHaveLength(1);
      expect(issues[0]).toMatchObject({
        field: "adr_link",
        severity: "error",
        message: "Broken ADR link '../decisions/adr-directory.md': file not found",
      });
    });
  });

  test("counts adr_link errors in buildCorpusOverview and fails okf validate CLI", async () => {
    await withTempDocs(async (docsDir) => {
      writeMarkdownDoc(docsDir, {
        relPath: "architecture/runtime.md",
        status: "accepted",
        body: "See [ADR-005](../decisions/adr-005-draft.md) and [ADR-404](../decisions/adr-404-none.md).",
      });
      writeMarkdownDoc(docsDir, {
        relPath: "decisions/adr-005-draft.md",
        type: "Architecture Decision",
        status: "draft",
      });

      const concepts = await scanConcepts(docsDir);
      const overview = buildCorpusOverview(concepts, ["architecture", "decisions"]);
      expect(overview.totalErrors).toBe(2);
      expect(overview.affectedFiles).toEqual([
        { relativePath: "architecture/runtime.md", errors: 2, warnings: 0 },
      ]);

      const cliRes = runOkfCli(["validate", docsDir]);
      expect(cliRes.exitCode).toBe(1);
      expect(cliRes.stdout).toContain("[adr_link]");
      expect(cliRes.stdout).toContain("2 errors");

      const archOnlyRes = runOkfCli(["validate", join(docsDir, "architecture")]);
      expect(archOnlyRes.exitCode).toBe(1);
      expect(archOnlyRes.stdout).toContain("[adr_link]");
    });
  });
});
