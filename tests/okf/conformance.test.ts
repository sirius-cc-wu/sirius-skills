import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildCorpusOverview,
  formatCorpusOverview,
  formatMasterIndex,
  parseConformanceCounts,
  type ConceptDocument,
} from "../../scripts/okf";
import { collectFilesRecursive, makeConcept, runOkfCli } from "./helpers";

describe("okf Phase 2: Attention Needed, Conformance Summary, and read-only okf overview CLI", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "sirius-okf-s3-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test("parses conformance tables with deduplication, escaped pipes, inline formatting, and code/comment immunity", () => {
    const body = [
      "# Conformance Audit",
      "",
      "Legend table that must be ignored:",
      "| Status | Meaning |",
      "| --- | --- |",
      "| Gap | Missing implementation |",
      "",
      "Non-status table that must be ignored:",
      "| Item | Notes |",
      "| --- | --- |",
      "| X | Gap here |",
      "",
      "```markdown",
      "| Rule | Status |",
      "| --- | --- |",
      "| R9 | Gap |",
      "<!-- unclosed inside code fence",
      "```",
      "",
      "~~~",
      "| Rule | Status |",
      "| --- | --- |",
      "| R10 | Gap |",
      "~~~",
      "",
      "    | Rule | Status |",
      "    | --- | --- |",
      "    | R11 | Gap |",
      "",
      "\t| Rule | Status |",
      "\t| --- | --- |",
      "\t| R12 | Gap |",
      "",
      "<!-- | Rule | Status | -->",
      "<!--",
      "| Rule | Status |",
      "| --- | --- |",
      "| R13 | Gap |",
      "-->",
      "",
      "| Rule ID | Status | Notes |",
      "| --- | --- | --- |",
      "| `R1` | **Conforms** | ok \\| verified |",
      "| R2 | `Gap` | todo \\| fix |",
      "| R3 | **`Partial`** | half |",
      "| R4 | not verified | pending |",
      "",
      "Follow-up table must not double-count R2:",
      "| Rule | Status | Owner |",
      "| --- | --- | --- |",
      "| r2 | Gap | @dev |",
      "| R5 | Conforms | @qa |",
    ].join("\n");

    expect(parseConformanceCounts(body)).toEqual({
      conforms: 2,
      partial: 1,
      gap: 1,
      notVerified: 1,
    });
  });

  test("applies Attention Needed inclusion/exclusion rules and reason ordering", () => {
    const concepts: ConceptDocument[] = [
      makeConcept("requirements/req-draft.md", {
        type: "Requirement",
        title: "Draft",
        description: "Desc",
        status: "draft",
      }),
      makeConcept("decisions/adr-superseded-clean.md", {
        type: "ADR",
        title: "Superseded Clean",
        description: "Desc",
        status: "superseded",
        superseded_by: "ADR-002",
      }),
      makeConcept("decisions/adr-deprecated-clean.md", {
        type: "ADR",
        title: "Deprecated Clean",
        description: "Desc",
        status: "deprecated",
        superseded_by: "ADR-002",
      }),
      makeConcept("decisions/adr-superseded-warn.md", {
        type: "ADR",
        title: "Superseded No Link",
        description: "Desc",
        status: "superseded",
      }),
      makeConcept("contracts/api.md", {
        type: "Contract",
        title: "API",
        description: "Desc",
        status: "accepted",
        stale_after: "2020-01-01",
        verified: { by: "human:sirius" },
      }),
      makeConcept("architecture/core.md", {
        type: "Architecture",
        title: "Core",
        description: "Desc",
        status: "accepted",
      }),
    ];

    const overview = buildCorpusOverview(concepts, [
      "requirements",
      "contracts",
      "architecture",
      "decisions",
    ]);

    for (const md of [formatCorpusOverview(overview, "Demo"), formatMasterIndex(overview, "Demo")]) {
      expect(md).toContain("## Attention Needed");
      const attentionSection = md.split("## Attention Needed")[1].split("\n## ")[0];

      expect(attentionSection).toContain("[architecture/core.md](architecture/core.md)");
      expect(attentionSection).toContain("`unverified`");
      expect(attentionSection).toContain("[decisions/adr-superseded-warn.md](decisions/adr-superseded-warn.md)");
      expect(attentionSection).toContain("`1 warning`");
      expect(attentionSection).toContain("[requirements/req-draft.md](requirements/req-draft.md)");
      expect(attentionSection).toContain("`draft | unverified`");

      expect(attentionSection).not.toContain("adr-superseded-clean.md");
      expect(attentionSection).not.toContain("adr-deprecated-clean.md");
      expect(attentionSection).not.toContain("contracts/api.md");
    }
  });

  test("renders Conformance Summary and omits empty sections in read-only okf overview and optional okf index", () => {
    mkdirSync(join(tempDir, "proposals"), { recursive: true });
    mkdirSync(join(tempDir, "decisions"), { recursive: true });
    mkdirSync(join(tempDir, "verification", "sub"), { recursive: true });

    writeFileSync(
      join(tempDir, "proposals", "prop-rejected.md"),
      `---\ntype: "Proposal"\nkind: "rfc"\ntitle: "Rejected Prop"\ndescription: "Rejected"\nstatus: "rejected"\nverified: { by: "human:sirius" }\n---\nBody\n`
    );
    writeFileSync(
      join(tempDir, "decisions", "adr-1.md"),
      `---\ntype: "ADR"\ntitle: "ADR 1"\ndescription: "Desc"\nstatus: "accepted"\nstale_after: "2030-01-01"\nverified: { by: "human:sirius" }\n---\nBody\n`
    );
    writeFileSync(
      join(tempDir, "decisions", "adr-2.md"),
      `---\ntype: "ADR"\ntitle: "ADR 2"\ndescription: "Desc"\nstatus: "superseded"\nsuperseded_by: "ADR-1"\n---\nBody\n`
    );

    writeFileSync(
      join(tempDir, "verification", "conformance-api.md"),
      [
        "---",
        'type: "Verification"',
        'title: "API Conformance"',
        'description: "API audit"',
        'status: "accepted"',
        'verified: { by: "human:sirius" }',
        "---",
        "",
        "| Rule | Status | Notes |",
        "| --- | --- | --- |",
        "| R1 | Conforms | ok |",
        "| R2 | Gap | todo |",
        "",
        "| Rule | Status | Owner |",
        "| --- | --- | --- |",
        "| R2 | Gap | @dev |",
        "",
        "| Item | Notes |",
        "| --- | --- |",
        "| X | Gap |",
        "",
        "    | Rule | Status |",
        "    | --- | --- |",
        "    | R9 | Gap |",
        "",
        "<!-- | R9 | Gap | -->",
        "",
        "```",
        "| Rule | Status |",
        "| --- | --- |",
        "| R9 | Gap |",
        "```",
      ].join("\n")
    );

    writeFileSync(
      join(tempDir, "verification", "sub", "conformance-nested|pipe.md"),
      [
        "---",
        'type: "Verification"',
        'title: "Nested Conformance"',
        'description: "Nested audit"',
        'status: "accepted"',
        'verified: { by: "process:ci" }',
        "---",
        "",
        "| Rule # | Status |",
        "| --- | --- |",
        "| R10 | Partial |",
      ].join("\n")
    );

    writeFileSync(
      join(tempDir, "verification", "conformance-empty.md"),
      `---\ntype: "Verification"\ntitle: "Empty"\ndescription: "No tables"\nstatus: "accepted"\nverified: { by: "human:sirius" }\n---\nNo conformance tables yet.\n`
    );

    const filesBefore = collectFilesRecursive(tempDir);
    const overviewRes = runOkfCli(["overview", tempDir, "-b", "Demo"]);
    expect(overviewRes.exitCode).toBe(0);
    expect(collectFilesRecursive(tempDir)).toEqual(filesBefore);
    expect(overviewRes.stdout).not.toContain("index.md");
    expect(overviewRes.stdout).toContain("(proposals/)");
    expect(overviewRes.stdout).not.toContain("## Attention Needed");
    expect(overviewRes.stdout).toContain("## Conformance Summary");
    expect(overviewRes.stdout).toContain("| Document | Conforms | Partial | Gap | Not verified |");
    expect(overviewRes.stdout).toContain(
      "| [conformance-api.md](verification/conformance-api.md) | 1 | 0 | 1 | 0 |"
    );
    expect(overviewRes.stdout).toContain(
      "| [sub/conformance-nested\\|pipe.md](verification/sub/conformance-nested%7Cpipe.md) | 0 | 1 | 0 | 0 |"
    );
    expect(overviewRes.stdout).toContain("| **Total** | 1 | 1 | 1 | 0 |");
    expect(overviewRes.stdout).not.toContain("conformance-empty.md");

    const res = runOkfCli(["index", tempDir, "-b", "Demo"]);
    expect(res.exitCode).toBe(0);
    const masterMd = readFileSync(join(tempDir, "index.md"), "utf-8");
    expect(masterMd).not.toContain("## Attention Needed");
    expect(masterMd).toContain("## Conformance Summary");
    expect(masterMd).toContain("| **Total** | 1 | 1 | 1 | 0 |");

    rmSync(join(tempDir, "verification"), { recursive: true, force: true });
    const cleanOverviewRes = runOkfCli(["overview", tempDir, "-b", "Demo"]);
    expect(cleanOverviewRes.exitCode).toBe(0);
    expect(cleanOverviewRes.stdout).not.toContain("## Attention Needed");
    expect(cleanOverviewRes.stdout).not.toContain("## Conformance Summary");

    expect(runOkfCli(["index", tempDir, "-b", "Demo"]).exitCode).toBe(0);
    const cleanMaster = readFileSync(join(tempDir, "index.md"), "utf-8");
    expect(cleanMaster).not.toContain("## Attention Needed");
    expect(cleanMaster).not.toContain("## Conformance Summary");
  });

  test("documents overview, ls, validate, stats, and optional index in CLI help", () => {
    const res = runOkfCli(["help"]);
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain("overview [dir]");
    expect(res.stdout).toContain("ls [dir]");
    expect(res.stdout).toContain("validate [dir]");
    expect(res.stdout).toContain("stats [dir]");
    expect(res.stdout).toContain("index [dir]");
  });
});
