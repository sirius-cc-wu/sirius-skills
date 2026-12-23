import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ALLOWED_STATUSES,
  STAGE_CONFIGS,
  compareDeterministic,
  formatBundleName,
  formatCatalogListing,
  formatMasterIndex,
  formatStageIndex,
  getTrustTier,
  normalizeStatus,
  parseFrontmatter,
  resolveBundleName,
  scanConcepts,
  toPosixRelative,
  toScalarString,
  validateConcept,
  type ConceptDocument,
  type OkfFrontmatter,
} from "../../scripts/okf";
import { OKF_SCRIPT, makeConcept, runOkfCli } from "./helpers";

describe("OKF Index Formatting", () => {
  test("formats stage index with progressive disclosure entries", () => {
    const mockDocs: ConceptDocument[] = [
      {
        filePath: "/path/to/docs/decisions/adr-008.md",
        relativePath: "adr-008.md",
        frontmatter: {
          id: "ADR-008",
          title: "ADR-008: OKF Adoption",
          description: "Adopts OKF progressive disclosure.",
          status: "accepted",
          verified: { by: "human:sirius" },
        },
        rawContent: "",
        body: "",
      },
    ];

    const output = formatStageIndex("Decisions", "Architecture Decision Records", mockDocs, ".", "Decision Records");
    expect(output.startsWith("# Decisions")).toBe(true);
    expect(output).toContain("## Decision Records");
    expect(output).not.toContain("---");
    expect(output).not.toContain("okf_version");
    expect(output).toContain("* [ADR-008: OKF Adoption](adr-008.md) - Adopts OKF progressive disclosure. `[accepted | human-reviewed]`");
  });

  test("formats master index linking stages", () => {
    const stages = [
      { name: "Stage 1", dir: "requirements", desc: "User stories", count: 2 },
      { name: "Stage 2", dir: "contracts", desc: "Operation contracts", count: 1 },
    ];
    const output = formatMasterIndex(stages);
    expect(output).toContain('okf_version: "0.2"');
    expect(output).toContain("* [**Stage 1**](requirements/index.md) (2 concepts) - User stories");
    expect(output).toContain("* [**Stage 2**](contracts/index.md) (1 concepts) - Operation contracts");
  });
});

describe("ADR-015 Four-Layer Taxonomy & Worktree-Safe Bundle Resolution", () => {
  test("accepts deferred and rejected statuses in ALLOWED_STATUSES and validation", () => {
    expect(ALLOWED_STATUSES.has("deferred")).toBe(true);
    expect(ALLOWED_STATUSES.has("rejected")).toBe(true);

    for (const status of ["deferred", "rejected"]) {
      const fm: OkfFrontmatter = {
        type: "Proposal",
        title: `Proposal (${status})`,
        description: "Test proposal status.",
        status,
      };
      const errors = validateConcept("docs/proposals/test.md", fm).filter((i) => i.severity === "error");
      expect(errors).toEqual([]);
    }
  });

  test("exports 4-layer STAGE_CONFIGS with proposals and optional contracts", () => {
    const dirs = STAGE_CONFIGS.map((s) => s.dir);
    expect(dirs).toEqual([
      "proposals",
      "requirements",
      "architecture",
      "contracts",
      "decisions",
      "execution",
      "verification",
    ]);
  });

  test("formatBundleName normalizes known bundle names", () => {
    expect(formatBundleName("thinker")).toBe("Thinker");
    expect(formatBundleName("thinker")).toBe("Thinker");
    expect(formatBundleName(".")).toBe("Knowledge Bundle");
    expect(formatBundleName("custom-repo")).toBe("Custom-repo");
  });

  test("resolveBundleName uses canonical git repository name inside a linked worktree and honors overrides", () => {
    const baseTmp = mkdtempSync(join(tmpdir(), "okf-worktree-test-"));
    try {
      const mainRepo = join(baseTmp, "thinker");
      const worktreeDir = join(baseTmp, "thinker.worktrees", "agent-test-branch");
      mkdirSync(join(mainRepo, "docs", "proposals"), { recursive: true });
      writeFileSync(join(mainRepo, "README.md"), "# Test\n");
      execSync("git init -b main", { cwd: mainRepo, stdio: "ignore" });
      execSync('git config user.email "test@example.com"', { cwd: mainRepo, stdio: "ignore" });
      execSync('git config user.name "Test User"', { cwd: mainRepo, stdio: "ignore" });
      execSync("git add README.md && git commit -m 'init'", { cwd: mainRepo, stdio: "ignore" });
      execSync(`git worktree add -b agent-test-branch "${worktreeDir}"`, { cwd: mainRepo, stdio: "ignore" });

      const wtDocs = join(worktreeDir, "docs");
      mkdirSync(wtDocs, { recursive: true });

      expect(resolveBundleName(wtDocs)).toBe("Thinker");
      expect(resolveBundleName(wtDocs, "CustomBundle")).toBe("CustomBundle");

      const nonGitDocs = join(baseTmp, "plain-project", "docs");
      mkdirSync(nonGitDocs, { recursive: true });
      expect(resolveBundleName(nonGitDocs)).toBe("Plain-project");
      expect(resolveBundleName(join(baseTmp, "custom-bundle-dir"))).toBe("Custom-bundle-dir");
    } finally {
      rmSync(baseTmp, { recursive: true, force: true });
    }
  });

  test("CLI index skips missing contracts/, indexes proposals/, and supports --bundle", () => {
    const baseTmp = mkdtempSync(join(tmpdir(), "okf-cli-test-"));
    try {
      const docsDir = join(baseTmp, "docs");
      mkdirSync(join(docsDir, "proposals"), { recursive: true });
      mkdirSync(join(docsDir, "requirements"), { recursive: true });
      writeFileSync(
        join(docsDir, "proposals", "p1.md"),
        `---
type: "Proposal"
title: "Proposal 1"
description: "First proposal."
status: "deferred"
---
# Proposal 1
`
      );

      execSync(`bun "${OKF_SCRIPT}" index "${docsDir}" --bundle DemoBundle`, { stdio: "pipe" });

      const masterIndex = readFileSync(join(docsDir, "index.md"), "utf-8");
      expect(masterIndex).toContain('title: "DemoBundle Systems Engineering Knowledge Bundle"');
      expect(masterIndex).toContain("proposals/index.md");
      expect(masterIndex).toContain("requirements/index.md");
      expect(masterIndex).not.toContain("contracts/index.md");
      expect(existsSync(join(docsDir, "proposals", "index.md"))).toBe(true);
      expect(readFileSync(join(docsDir, "proposals", "index.md"), "utf-8")).toContain("`[deferred | unverified]`");
    } finally {
      rmSync(baseTmp, { recursive: true, force: true });
    }
  });
});

describe("OKF Dynamic Catalog (okf ls)", () => {
  test("formatCatalogListing returns empty message when no concepts match", () => {
    expect(formatCatalogListing([])).toBe("_No matching concepts found._\n");
    const sample: ConceptDocument[] = [
      {
        filePath: "/docs/proposals/p1.md",
        relativePath: "proposals/p1.md",
        frontmatter: {
          type: "Proposal",
          kind: "intent",
          title: "Proposal 1",
          description: "First proposal.",
          status: "proposed",
        },
        rawContent: "",
        body: "",
      },
    ];
    expect(formatCatalogListing(sample, { status: "accepted" })).toBe("_No matching concepts found._\n");
  });

  test("formatCatalogListing sorts deterministically and formats optional kind badge", () => {
    const docs: ConceptDocument[] = [
      {
        filePath: "/docs/decisions/adr-002.md",
        relativePath: "decisions/adr-002.md",
        frontmatter: {
          id: "ADR-002",
          title: "ADR-002: Second",
          description: "Second ADR.",
          status: "accepted",
          verified: { by: "human:sirius", at: "2026-10-02" },
        },
        rawContent: "",
        body: "",
      },
      {
        filePath: "/docs/proposals/p1.md",
        relativePath: "proposals/p1.md",
        frontmatter: {
          id: "P-001",
          kind: "intent",
          title: "Proposal 1",
          description: "Exploratory intent.",
          status: "proposed",
        },
        rawContent: "",
        body: "",
      },
      {
        filePath: "/docs/decisions/adr-001.md",
        relativePath: "decisions/adr-001.md",
        frontmatter: {
          id: "ADR-001",
          title: "ADR-001: First",
          status: "accepted",
        },
        rawContent: "",
        body: "",
      },
    ];

    const output = formatCatalogListing(docs);
    expect(output).toBe(
      [
        "* [ADR-001: First](decisions/adr-001.md) `[accepted | unverified]` - No description provided.",
        "* [ADR-002: Second](decisions/adr-002.md) `[accepted | human-reviewed]` - Second ADR.",
        "* [Proposal 1](proposals/p1.md) `[intent | proposed | unverified]` - Exploratory intent.",
        "",
      ].join("\n")
    );
  });

  test("formatCatalogListing filters case-insensitively by status and kind", () => {
    const docs: ConceptDocument[] = [
      {
        filePath: "/docs/proposals/p1.md",
        relativePath: "proposals/p1.md",
        frontmatter: {
          id: "P-001",
          kind: "intent",
          title: "Intent Proposal",
          description: "Intent item.",
          status: "proposed",
        },
        rawContent: "",
        body: "",
      },
      {
        filePath: "/docs/proposals/p2.md",
        relativePath: "proposals/p2.md",
        frontmatter: {
          id: "P-002",
          kind: "rfc",
          title: "RFC Proposal",
          description: "RFC item.",
          status: "accepted",
          verified: { by: "process:gate1" },
        },
        rawContent: "",
        body: "",
      },
    ];

    const byStatus = formatCatalogListing(docs, { status: "PROPOSED" });
    expect(byStatus).toBe(
      "* [Intent Proposal](proposals/p1.md) `[intent | proposed | unverified]` - Intent item.\n"
    );

    const byKind = formatCatalogListing(docs, { kind: "RFC" });
    expect(byKind).toBe(
      "* [RFC Proposal](proposals/p2.md) `[rfc | accepted | machine-confirmed]` - RFC item.\n"
    );

    const byBoth = formatCatalogListing(docs, { status: "accepted", kind: "rfc" });
    expect(byBoth).toBe(
      "* [RFC Proposal](proposals/p2.md) `[rfc | accepted | machine-confirmed]` - RFC item.\n"
    );
  });

  test("CLI ls prints live frontmatter catalog with --status/--kind filters and writes zero index.md files", () => {
    const baseTmp = mkdtempSync(join(tmpdir(), "okf-ls-cli-test-"));
    try {
      const docsDir = join(baseTmp, "docs");
      mkdirSync(join(docsDir, "proposals"), { recursive: true });
      mkdirSync(join(docsDir, "requirements"), { recursive: true });

      writeFileSync(
        join(docsDir, "proposals", "p1.md"),
        `---
type: "Proposal"
kind: "intent"
id: "P-001"
title: "Dynamic Catalog Proposal"
description: "Replace committed per-stage index files with okf ls."
status: "proposed"
---
# Dynamic Catalog Proposal
`
      );

      writeFileSync(
        join(docsDir, "requirements", "r1.md"),
        `---
type: "Requirement"
id: "REQ-001"
title: "Catalog Requirement"
description: "Must list concepts without disk writes."
status: "accepted"
verified: { by: "human:sirius", at: "2026-12-02" }
---
# Catalog Requirement
`
      );

      const allOut = execSync(`bun "${OKF_SCRIPT}" ls "${docsDir}"`, { encoding: "utf-8" });
      expect(allOut).toBe(
        [
          "* [Dynamic Catalog Proposal](proposals/p1.md) `[intent | proposed | unverified]` - Replace committed per-stage index files with okf ls.",
          "* [Catalog Requirement](requirements/r1.md) `[accepted | human-reviewed]` - Must list concepts without disk writes.",
          "",
        ].join("\n")
      );

      const filteredOut = execSync(`bun "${OKF_SCRIPT}" ls "${docsDir}" --status=PROPOSED --kind intent`, {
        encoding: "utf-8",
      });
      expect(filteredOut).toBe(
        "* [Dynamic Catalog Proposal](proposals/p1.md) `[intent | proposed | unverified]` - Replace committed per-stage index files with okf ls.\n"
      );

      expect(existsSync(join(docsDir, "index.md"))).toBe(false);
      expect(existsSync(join(docsDir, "proposals", "index.md"))).toBe(false);
      expect(existsSync(join(docsDir, "requirements", "index.md"))).toBe(false);
    } finally {
      rmSync(baseTmp, { recursive: true, force: true });
    }
  });

  test("handles non-string scalars, R1 escaping, and malformed verified actors in formatCatalogListing", () => {
    const items = [
      makeConcept("architecture/net/my doc (1).md", {
        type: "Architecture",
        id: 42 as unknown as string,
        title: "A [B] \\",
        description: "Desc <script>\nline2",
        status: "draft`x",
        verified: { by: "bad actor" } as unknown as OkfFrontmatter["verified"],
      }),
    ];

    const output = formatCatalogListing(items);
    expect(output).toBe(
      "* [A \\[B\\] \\\\](architecture/net/my%20doc%20%281%29.md) ``[draft`x | unverified]`` - Desc \\<script\\> line2\n"
    );
  });
});

describe("okf Phase 2: normalization, determinism, escaping, and stage index", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "sirius-okf-p2-s1-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test("coerces scalars safely without throwing on non-string YAML values", () => {
    expect(toScalarString("  hello  ")).toBe("hello");
    expect(toScalarString(42)).toBe("42");
    expect(toScalarString(true)).toBe("true");
    expect(toScalarString(false)).toBe("false");
    expect(toScalarString(Number.NaN)).toBe("");
    expect(toScalarString(Number.POSITIVE_INFINITY)).toBe("");
    expect(toScalarString(null)).toBe("");
    expect(toScalarString(undefined)).toBe("");
    expect(toScalarString(["a", "b"])).toBe("");
    expect(toScalarString({ nested: 1 })).toBe("");
  });

  test("aligns normalizeStatus, getTrustTier, and validateConcept on mixed-case, padded, and numeric statuses", () => {
    expect(normalizeStatus(undefined)).toBe("draft");
    expect(normalizeStatus("")).toBe("draft");
    expect(normalizeStatus("   ")).toBe("draft");
    expect(normalizeStatus(" Accepted ")).toBe("accepted");
    expect(normalizeStatus(" Draft ")).toBe("draft");
    expect(normalizeStatus(2024)).toBe("2024");

    const draftFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Draft Req",
      status: " Draft ",
      verified: { by: "human:sirius" },
    };
    expect(getTrustTier(draftFm)).toBe("unverified");
    const draftIssues = validateConcept("requirements/draft.md", draftFm);
    expect(draftIssues.filter((i) => i.severity === "error")).toHaveLength(0);
    expect(draftIssues.filter((i) => i.severity === "warning")).toHaveLength(1);
    expect(draftIssues[0]?.message).toBe(
      "Missing recommended frontmatter field 'description' (needed for progressive disclosure via okf ls)"
    );

    const acceptedFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Accepted Req",
      description: "Valid description",
      status: " Accepted ",
      verified: { by: "human:sirius" },
    };
    expect(getTrustTier(acceptedFm)).toBe("human-reviewed");
    expect(validateConcept("requirements/accepted.md", acceptedFm)).toHaveLength(0);

    const supersededFm: OkfFrontmatter = {
      type: "ADR",
      title: "Old ADR",
      description: "Old desc",
      status: " Superseded ",
    };
    const supersededIssues = validateConcept("decisions/old.md", supersededFm);
    expect(supersededIssues.some((i) => i.field === "superseded_by" && i.severity === "warning")).toBe(true);

    const numericStatusFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Numeric status",
      description: "Desc",
      status: 2024 as unknown as string,
    };
    const numericIssues = validateConcept("requirements/num.md", numericStatusFm);
    expect(numericIssues.some((i) => i.field === "status" && i.severity === "error")).toBe(true);
  });

  test("compares deterministically by UTF-16 code units and computes POSIX relative paths", () => {
    expect(compareDeterministic("a", "b")).toBe(-1);
    expect(compareDeterministic("b", "a")).toBe(1);
    expect(compareDeterministic("a", "a")).toBe(0);
    expect(compareDeterministic("Z", "a")).toBe(-1);
    expect(toPosixRelative("/tmp/docs/architecture", "/tmp/docs/architecture/net/runtime.md")).toBe(
      "net/runtime.md"
    );
  });

  test("scans concepts deterministically in POSIX relativePath order", async () => {
    mkdirSync(join(tempDir, "architecture", "z-sub"), { recursive: true });
    mkdirSync(join(tempDir, "architecture", "a-sub"), { recursive: true });

    const mkDoc = (title: string): string =>
      `---\ntype: "Architecture"\ntitle: "${title}"\ndescription: "Desc"\nstatus: "accepted"\n---\nBody\n`;

    writeFileSync(join(tempDir, "architecture", "z-sub", "b.md"), mkDoc("B"));
    writeFileSync(join(tempDir, "architecture", "a-sub", "a.md"), mkDoc("A"));
    writeFileSync(join(tempDir, "architecture", "README.md"), "# Ignore");
    writeFileSync(join(tempDir, "architecture", "index.md"), mkDoc("Index"));

    const docs = await scanConcepts(tempDir);
    expect(docs.map((d) => d.relativePath)).toEqual([
      "architecture/a-sub/a.md",
      "architecture/z-sub/b.md",
    ]);
  });

  test("formats stage index with nested POSIX links, R1 escaping, dynamic code spans, non-empty metadata tags, and zero YAML frontmatter", () => {
    const stageDir = join(tempDir, "architecture");
    const concepts: ConceptDocument[] = [
      {
        filePath: join(stageDir, "net", "my doc (1).md"),
        relativePath: "net/my doc (1).md",
        frontmatter: {
          type: "Architecture",
          title: "A [B] \\",
          description: "Desc with <script>\nand newline",
          status: "draft`x",
          superseded_by: "",
          stale_after: "  ",
        },
        rawContent: "",
        body: "",
      },
      {
        filePath: join(stageDir, "legacy.md"),
        relativePath: "legacy.md",
        frontmatter: {
          type: "ADR",
          title: "Legacy",
          description: "Old design",
          status: "superseded",
          superseded_by: "ADR-002 <next>",
          stale_after: "2027-01-01",
          verified: { by: "human:sirius" },
        },
        rawContent: "",
        body: "",
      },
    ];

    const md = formatStageIndex(
      "Layer 2b: Architecture <Arch>\nTitle",
      "Desc <tag>\nline2",
      concepts,
      stageDir,
      "Architecture Specifications"
    );
    expect(parseFrontmatter(md).frontmatter).toBeNull();
    expect(md.startsWith("# Layer 2b: Architecture \\<Arch\\> Title")).toBe(true);
    expect(md).toContain("## Architecture Specifications");
    expect(md).toContain("Desc \\<tag\\> line2");
    expect(md).not.toContain("<script>");

    expect(md).toContain("[A \\[B\\] \\\\](net/my%20doc%20%281%29.md)");
    expect(md).toContain("``[draft`x | unverified]``");
    const lineA = md.split("\n").find((l) => l.includes("net/my%20doc"));
    expect(lineA).toBeDefined();
    expect(lineA).not.toContain("superseded_by:");
    expect(lineA).not.toContain("stale_after:");

    expect(md).toContain("`[superseded | human-reviewed]`");
    expect(md).toContain("superseded_by: ADR-002 \\<next\\>");
    expect(md).toContain("stale_after: 2027-01-01");
  });

  test("executes CLI okf index for stage directories with nested links and empty stage fallback", () => {
    mkdirSync(join(tempDir, "architecture", "net"), { recursive: true });
    mkdirSync(join(tempDir, "decisions"), { recursive: true });
    mkdirSync(join(tempDir, "contracts"), { recursive: true });

    writeFileSync(
      join(tempDir, "architecture", "net", "runtime.md"),
      `---\ntype: "Architecture"\ntitle: "Runtime"\ndescription: "Net runtime"\nstatus: "accepted"\nverified: { by: "process:ci" }\n---\nBody\n`
    );
    writeFileSync(
      join(tempDir, "decisions", "adr-001.md"),
      `---\ntype: "ADR"\ntitle: "ADR 001"\ndescription: "Superseded ADR"\nstatus: "superseded"\nsuperseded_by: "ADR-002"\nverified: { by: "human:sirius" }\n---\nBody\n`
    );
    writeFileSync(
      join(tempDir, "decisions", "adr-002.md"),
      `---\ntype: "ADR"\ntitle: "ADR 002"\ndescription: "Active ADR"\nstatus: "accepted"\nsuperseded_by: ""\nverified: { by: "human:sirius" }\n---\nBody\n`
    );

    const res = runOkfCli(["index", tempDir]);
    expect(res.exitCode).toBe(0);

    const archIndex = readFileSync(join(tempDir, "architecture", "index.md"), "utf-8");
    expect(parseFrontmatter(archIndex).frontmatter).toBeNull();
    expect(archIndex).toContain("## Architecture Specifications");
    expect(archIndex).toContain("[Runtime](net/runtime.md)");
    expect(archIndex).toContain("`[accepted | machine-confirmed]`");

    const decIndex = readFileSync(join(tempDir, "decisions", "index.md"), "utf-8");
    expect(parseFrontmatter(decIndex).frontmatter).toBeNull();
    expect(decIndex).toContain("`[superseded | human-reviewed]`");
    expect(decIndex).toContain("superseded_by: ADR-002");
    const adr2Line = decIndex.split("\n").find((l) => l.includes("adr-002.md"));
    expect(adr2Line).not.toContain("superseded_by:");

    const contractsIndex = readFileSync(join(tempDir, "contracts", "index.md"), "utf-8");
    expect(parseFrontmatter(contractsIndex).frontmatter).toBeNull();
    expect(contractsIndex).toContain("_No active behavioral contracts recorded in this stage._");
  });
});
