import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ALLOWED_STATUSES,
  STAGE_CONFIGS,
  buildCorpusOverview,
  compareDeterministic,
  formatCatalogListing,
  formatCorpusOverview,
  formatMasterIndex,
  formatStageIndex,
  getTrustTier,
  normalizeStatus,
  parseConformanceCounts,
  parseFrontmatter,
  resolveBundleName,
  scanConcepts,
  toPosixRelative,
  toScalarString,
  validateConcept,
  type ConceptDocument,
  type OkfFrontmatter,
} from "../scripts/okf.ts";

const REPO_ROOT = join(import.meta.dir, "..");
const OKF_SCRIPT = join(REPO_ROOT, "scripts", "okf.ts");

function runOkfCli(args: string[]): { exitCode: number; stdout: string; stderr: string } {
  const proc = Bun.spawnSync(["bun", OKF_SCRIPT, ...args], {
    cwd: REPO_ROOT,
    stdout: "pipe",
    stderr: "pipe",
  });
  return {
    exitCode: proc.exitCode,
    stdout: new TextDecoder().decode(proc.stdout),
    stderr: new TextDecoder().decode(proc.stderr),
  };
}

function sha256(text: string): string {
  return createHash("sha256").update(text, "utf-8").digest("hex");
}

function collectFilesRecursive(dir: string, base: string = dir): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(full, base));
    } else {
      results.push(full.slice(base.length + 1).replace(/\\/g, "/"));
    }
  }
  return results.sort();
}

function makeConcept(
  relativePath: string,
  frontmatter: ConceptDocument["frontmatter"],
  body: string = ""
): ConceptDocument {
  return {
    filePath: `/tmp/docs/${relativePath}`,
    relativePath,
    frontmatter,
    rawContent: "",
    body,
  };
}

describe("okf 4-layer taxonomy", () => {
  it("supports deferred and rejected statuses alongside accepted", () => {
    for (const status of ["deferred", "draft", "proposed", "accepted", "rejected", "superseded"]) {
      expect(ALLOWED_STATUSES.has(status)).toBe(true);
    }
  });

  it("validates proposal frontmatter with deferred and accepted statuses cleanly", () => {
    const deferredIssues = validateConcept("docs/proposals/example.md", {
      type: "Proposal",
      title: "Deferred Proposal",
      description: "Point-in-time deferred proposal.",
      status: "deferred",
      date: "2026-12-01",
      generated: { by: "agent/thinker", at: "2026-12-01T00:50:00+08:00" },
    });
    expect(deferredIssues).toEqual([]);

    const acceptedIssues = validateConcept("docs/proposals/example.md", {
      type: "Proposal",
      title: "Accepted Proposal",
      description: "Frozen accepted proposal.",
      status: "accepted",
      date: "2026-12-01",
      generated: { by: "agent/thinker", at: "2026-12-01T00:50:00+08:00" },
      verified: { by: "human:sirius", at: "2026-12-01T00:50:00+08:00" },
    });
    expect(acceptedIssues).toEqual([]);
  });

  it("orders Layer 1 proposals first in STAGE_CONFIGS and formats the 4-layer master index", () => {
    expect(STAGE_CONFIGS[0]?.dir).toBe("proposals");
    const overview = buildCorpusOverview(
      [
        makeConcept("proposals/p1.md", {
          type: "Proposal",
          title: "Proposal 1",
          description: "Point-in-time proposal.",
          status: "proposed",
        }),
      ],
      ["proposals", "requirements"]
    );
    const master = formatMasterIndex(overview, "Thinker");
    expect(master).toContain("authoritative 4-layer systems engineering artifacts");
    expect(master).toContain(
      `| [${STAGE_CONFIGS[0].name}](proposals/index.md) | 1 | 0 | 0 | 1 |`
    );
    expect(master).toContain("(proposals/index.md) (1 concept)");
  });
});

describe("formatCatalogListing", () => {
  it("returns empty notice when no concepts match", () => {
    expect(formatCatalogListing([])).toBe("_No matching concepts found._\n");
    const items = [
      makeConcept("proposals/a.md", {
        type: "Proposal",
        title: "Alpha",
        status: "draft",
        description: "Draft item.",
      }),
    ];
    expect(formatCatalogListing(items, { status: "accepted" })).toBe(
      "_No matching concepts found._\n"
    );
  });

  it("sorts deterministically by id, then title, then relativePath", () => {
    const items = [
      makeConcept("requirements/z.md", {
        type: "Requirement",
        title: "Zulu Req",
        status: "accepted",
        description: "Zulu description.",
      }),
      makeConcept("proposals/b.md", {
        id: "002-beta",
        type: "Proposal",
        title: "Beta Proposal",
        status: "proposed",
        description: "Beta description.",
      }),
      makeConcept("decisions/a.md", {
        id: "001-alpha",
        type: "ADR",
        title: "Alpha ADR",
        status: "accepted",
        description: "Alpha description.",
      }),
      makeConcept("architecture/c.md", {
        type: "Architecture",
        status: "draft",
      }),
    ];

    const output = formatCatalogListing(items);
    expect(output).toBe(
      [
        "* [Alpha ADR](decisions/a.md) `[accepted | unverified]` - Alpha description.",
        "* [Beta Proposal](proposals/b.md) `[proposed | unverified]` - Beta description.",
        "* [Zulu Req](requirements/z.md) `[accepted | unverified]` - Zulu description.",
        "* [c](architecture/c.md) `[draft | unverified]` - No description provided.",
      ].join("\n") + "\n"
    );
  });

  it("includes kind badge when kind is set and omits it when absent", () => {
    const items = [
      makeConcept("proposals/p1.md", {
        id: "p1",
        type: "Proposal",
        kind: "intent",
        title: "Intent Proposal",
        description: "Has kind.",
        status: "proposed",
      }),
      makeConcept("decisions/d1.md", {
        id: "d1",
        type: "ADR",
        title: "Reviewed Decision",
        description: "No kind.",
        status: "accepted",
        verified: { by: "human:sirius", at: "2026-12-01" },
      }),
    ];

    const output = formatCatalogListing(items);
    expect(output).toBe(
      [
        "* [Reviewed Decision](decisions/d1.md) `[accepted | human-reviewed]` - No kind.",
        "* [Intent Proposal](proposals/p1.md) `[intent | proposed | unverified]` - Has kind.",
      ].join("\n") + "\n"
    );
  });

  it("filters case-insensitively by status and kind and normalizes status display", () => {
    const items = [
      makeConcept("proposals/p1.md", {
        id: "p1",
        type: "Proposal",
        kind: "Intent",
        title: "Intent Proposal",
        description: "Matches both.",
        status: "Proposed",
      }),
      makeConcept("proposals/p2.md", {
        id: "p2",
        type: "Proposal",
        kind: "spike",
        title: "Spike Proposal",
        description: "Different kind.",
        status: "proposed",
      }),
      makeConcept("requirements/r1.md", {
        id: "r1",
        type: "Requirement",
        kind: "intent",
        title: "Accepted Intent",
        description: "Different status.",
        status: "accepted",
      }),
    ];

    expect(formatCatalogListing(items, { status: "PROPOSED", kind: "intent" })).toBe(
      "* [Intent Proposal](proposals/p1.md) `[Intent | proposed | unverified]` - Matches both.\n"
    );
  });

  it("handles non-string scalars, R1 escaping, and malformed verified actors in formatCatalogListing", () => {
    const items = [
      makeConcept("architecture/net/my doc (1).md", {
        type: "Architecture",
        id: 42 as unknown as string,
        title: "A [B] \\",
        description: "Desc <script>\nline2",
        status: "draft`x",
        verified: { by: "bad actor" },
      }),
    ];

    const output = formatCatalogListing(items);
    expect(output).toBe(
      "* [A \\[B\\] \\\\](architecture/net/my%20doc%20%281%29.md) ``[draft`x | unverified]`` - Desc \\<script\\> line2\n"
    );
  });
});

describe("okf ls CLI", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "thinker-okf-ls-test-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("lists concepts to stdout with --status and --kind filters without writing index.md", () => {
    const proposalsDir = join(tempDir, "proposals");
    const decisionsDir = join(tempDir, "decisions");
    mkdirSync(proposalsDir, { recursive: true });
    mkdirSync(decisionsDir, { recursive: true });

    writeFileSync(
      join(proposalsDir, "p1.md"),
      `---
type: "Proposal"
kind: "intent"
id: "p1"
title: "Dynamic Catalog"
description: "Live okf ls catalog."
status: "proposed"
---
# Dynamic Catalog
`,
      "utf-8"
    );

    writeFileSync(
      join(decisionsDir, "adr-001.md"),
      `---
type: "ADR"
id: "adr-001"
title: "Use Bun"
description: "Standardize on Bun."
status: "accepted"
verified: { by: "human:sirius", at: "2026-12-01" }
---
# Use Bun
`,
      "utf-8"
    );

    const allRes = runOkfCli(["ls", tempDir]);
    expect(allRes.exitCode).toBe(0);
    expect(allRes.stdout).toBe(
      [
        "* [Use Bun](decisions/adr-001.md) `[accepted | human-reviewed]` - Standardize on Bun.",
        "* [Dynamic Catalog](proposals/p1.md) `[intent | proposed | unverified]` - Live okf ls catalog.",
      ].join("\n") + "\n"
    );

    const filteredRes = runOkfCli(["ls", tempDir, "--status", "proposed", "--kind=INTENT"]);
    expect(filteredRes.exitCode).toBe(0);
    expect(filteredRes.stdout).toBe(
      "* [Dynamic Catalog](proposals/p1.md) `[intent | proposed | unverified]` - Live okf ls catalog.\n"
    );

    expect(existsSync(join(tempDir, "index.md"))).toBe(false);
    expect(existsSync(join(proposalsDir, "index.md"))).toBe(false);
    expect(existsSync(join(decisionsDir, "index.md"))).toBe(false);

    const emptyFilterRes = runOkfCli(["ls", tempDir, "--status=", "--kind="]);
    expect(emptyFilterRes.exitCode).toBe(0);
    expect(emptyFilterRes.stdout).toBe(allRes.stdout);
  });
});

describe("resolveBundleName", () => {
  let tempRoot: string;

  beforeEach(() => {
    tempRoot = mkdtempSync(join(tmpdir(), "thinker-okf-bundle-"));
  });

  afterEach(() => {
    if (tempRoot && existsSync(tempRoot)) {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  it("prefers explicit trimmed bundleOverride over directory or git detection", () => {
    expect(resolveBundleName(join(tempRoot, "my-repo", "docs"), "  Custom Bundle  ")).toBe(
      "Custom Bundle"
    );
  });

  it("resolves parent directory name for plain non-git docs/ and target basename otherwise", () => {
    const plainDocs = join(tempRoot, "plain-project", "docs");
    mkdirSync(plainDocs, { recursive: true });
    expect(resolveBundleName(plainDocs)).toBe("Plain-project");
    expect(resolveBundleName(join(tempRoot, "thinker"))).toBe("Thinker");
  });

  const runGit = (args: string[], cwd: string) => {
    const res = spawnSync("git", args, { cwd, encoding: "utf-8" });
    if (res.status !== 0) {
      throw new Error(`git ${args.join(" ")} failed: ${res.stderr}`);
    }
  };

  it("resolves main repository name instead of worktree branch dir for linked git worktree docs/", () => {
    const mainRepo = join(tempRoot, "my-repo");
    const worktreeDir = join(tempRoot, "my-repo.worktrees", "feat-x");
    mkdirSync(mainRepo, { recursive: true });
    mkdirSync(join(tempRoot, "my-repo.worktrees"), { recursive: true });

    runGit(["init"], mainRepo);
    runGit(["config", "user.name", "Test User"], mainRepo);
    runGit(["config", "user.email", "test@example.com"], mainRepo);
    writeFileSync(join(mainRepo, "README.md"), "# My Repo\n", "utf-8");
    runGit(["add", "README.md"], mainRepo);
    runGit(["commit", "-m", "initial commit"], mainRepo);
    runGit(["worktree", "add", worktreeDir, "-b", "feat-x"], mainRepo);

    const worktreeDocs = join(worktreeDir, "docs");
    mkdirSync(worktreeDocs, { recursive: true });

    expect(resolveBundleName(worktreeDocs)).toBe("My-repo");

    const worktreeNestedDocs = join(worktreeDir, "packages", "billing", "docs");
    mkdirSync(worktreeNestedDocs, { recursive: true });
    expect(resolveBundleName(worktreeNestedDocs)).toBe("Billing");
  });

  it("preserves nested subpackage name inside a normal git repo instead of normalizing to repo root", () => {
    const monoRepo = join(tempRoot, "monorepo");
    mkdirSync(monoRepo, { recursive: true });

    runGit(["init"], monoRepo);
    runGit(["config", "user.name", "Test User"], monoRepo);
    runGit(["config", "user.email", "test@example.com"], monoRepo);
    writeFileSync(join(monoRepo, "README.md"), "# Monorepo\n", "utf-8");
    runGit(["add", "README.md"], monoRepo);
    runGit(["commit", "-m", "initial commit"], monoRepo);

    const nestedDocs = join(monoRepo, "packages", "billing", "docs");
    mkdirSync(nestedDocs, { recursive: true });

    expect(resolveBundleName(nestedDocs)).toBe("Billing");
  });
});

describe("okf Slice 1: normalization, determinism, escaping, and stage index", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "thinker-okf-test-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("coerces scalars safely without throwing on non-string YAML values (R2)", () => {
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

  it("aligns normalizeStatus, getTrustTier, and validateConcept on mixed-case, padded, and numeric statuses (R2, R4)", () => {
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

  it("compares deterministically by UTF-16 code units and computes POSIX relative paths (R2)", () => {
    expect(compareDeterministic("a", "b")).toBe(-1);
    expect(compareDeterministic("b", "a")).toBe(1);
    expect(compareDeterministic("a", "a")).toBe(0);
    expect(compareDeterministic("Z", "a")).toBe(-1);
    expect(toPosixRelative("/tmp/docs/architecture", "/tmp/docs/architecture/net/runtime.md")).toBe(
      "net/runtime.md"
    );
  });

  it("scans concepts deterministically in POSIX relativePath order (R2)", async () => {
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

  it("formats stage index with nested POSIX links, R1 escaping, dynamic code spans, and non-empty metadata tags (R1, R5)", () => {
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

    const md = formatStageIndex("Layer 2b: Architecture <Arch>\nTitle", "Desc <tag>\nline2", concepts, stageDir);
    const parsed = parseFrontmatter(md);
    expect(parsed.frontmatter).not.toBeNull();
    expect(parsed.frontmatter?.okf_version).toBe("0.2");
    expect(parsed.frontmatter?.title).toBe("Layer 2b: Architecture <Arch> Title");
    expect(parsed.frontmatter?.description).toBe("Desc <tag> line2");

    expect(parsed.body).toContain("# Layer 2b: Architecture \\<Arch\\> Title");
    expect(parsed.body).toContain("Desc \\<tag\\> line2");
    expect(parsed.body).not.toContain("<script>");

    expect(parsed.body).toContain("[A \\[B\\] \\\\](net/my%20doc%20%281%29.md)");
    expect(parsed.body).toContain("``[draft`x | unverified]``");
    const lineA = parsed.body.split("\n").find((l) => l.includes("net/my%20doc"));
    expect(lineA).toBeDefined();
    expect(lineA).not.toContain("superseded_by:");
    expect(lineA).not.toContain("stale_after:");

    expect(parsed.body).toContain("`[superseded | human-reviewed]`");
    expect(parsed.body).toContain("superseded_by: ADR-002 \\<next\\>");
    expect(parsed.body).toContain("stale_after: 2027-01-01");
  });

  it("executes CLI okf index for stage directories with nested links and empty stage fallback (R1, R5)", () => {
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
    expect(archIndex).toContain("[Runtime](net/runtime.md)");
    expect(archIndex).toContain("`[accepted | machine-confirmed]`");

    const decIndex = readFileSync(join(tempDir, "decisions", "index.md"), "utf-8");
    expect(decIndex).toContain("`[superseded | human-reviewed]`");
    expect(decIndex).toContain("superseded_by: ADR-002");
    const adr2Line = decIndex.split("\n").find((l) => l.includes("adr-002.md"));
    expect(adr2Line).not.toContain("superseded_by:");

    const contractsIndex = readFileSync(join(tempDir, "contracts", "index.md"), "utf-8");
    expect(contractsIndex).toContain("_No active concept documents recorded in this stage._");
  });
});

describe("okf Slice 2: corpus overview, master index, lifecycle health, determinism, and immutability", () => {
  let tempDir: string;
  let tempDirB: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "thinker-okf-s2-a-"));
    tempDirB = mkdtempSync(join(tmpdir(), "thinker-okf-s2-b-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
    if (tempDirB && existsSync(tempDirB)) {
      rmSync(tempDirB, { recursive: true, force: true });
    }
  });

  it("partitions concepts into 4-layer STAGE_CONFIGS rows, conditional Other row, and Total row in both overview and master index (R3)", () => {
    const concepts: ConceptDocument[] = [
      makeConcept("proposals/prop-1.md", {
        type: "Proposal",
        title: "Prop 1",
        description: "Desc",
        status: "proposed",
      }),
      makeConcept("decisions/adr-1.md", {
        type: "ADR",
        title: "ADR 1",
        description: "Desc",
        status: "accepted",
        verified: { by: "human:sirius" },
      }),
      makeConcept("decisions/adr-2.md", {
        type: "ADR",
        title: "ADR 2",
        description: "Desc",
        status: "accepted",
        verified: { by: "human:sirius" },
      }),
      makeConcept("requirements/req-1.md", {
        type: "Requirement",
        title: "Req 1",
        description: "Desc",
        status: "draft",
      }),
      makeConcept("other.md", {
        type: "Guide",
        title: "Other",
        description: "Desc",
        status: "accepted",
        verified: { by: "process:ci" },
      }),
    ];

    const overviewWithOther = buildCorpusOverview(concepts, ["proposals", "requirements", "decisions"]);

    // 1. formatCorpusOverview: pure markdown without YAML frontmatter and without index.md links
    const overviewMd = formatCorpusOverview(overviewWithOther, "Demo");
    expect(overviewMd.startsWith("---")).toBe(false);
    expect(parseFrontmatter(overviewMd).frontmatter).toBeNull();
    expect(overviewMd).toContain("# Demo Knowledge Bundle Overview (OKF v0.2)");
    expect(overviewMd).toContain("| Stage | Concepts | Human-Reviewed | Machine-Confirmed | Unverified |");
    expect(overviewMd).toContain(
      "| [Layer 1: Proposals (Intent & RFCs)](proposals/) | 1 | 0 | 0 | 1 |"
    );
    expect(overviewMd).toContain(
      "| [Layer 2a: Requirements (Living Prescriptive Specs)](requirements/) | 1 | 0 | 0 | 1 |"
    );
    expect(overviewMd).toContain(
      "| [Layer 3: Decisions (Architecture Decision Records)](decisions/) | 2 | 2 | 0 | 0 |"
    );
    expect(overviewMd).toContain("| Other | 1 | 0 | 1 | 0 |");
    expect(overviewMd).toContain("| **Total** | 5 | 2 | 1 | 2 |");
    expect(overviewMd).not.toContain("index.md");
    expect(overviewMd).not.toContain("## Progressive Disclosure & Navigation");
    expect(overviewMd).toContain("## Trust Tiers");

    // 2. formatMasterIndex: includes frontmatter, index.md links, and Progressive Disclosure & Navigation
    const mdWithOther = formatMasterIndex(overviewWithOther, "Demo");
    expect(parseFrontmatter(mdWithOther).frontmatter?.okf_version).toBe("0.2");
    expect(mdWithOther).toContain(
      "| [Layer 1: Proposals (Intent & RFCs)](proposals/index.md) | 1 | 0 | 0 | 1 |"
    );
    expect(mdWithOther).toContain(
      "| [Layer 2a: Requirements (Living Prescriptive Specs)](requirements/index.md) | 1 | 0 | 0 | 1 |"
    );
    expect(mdWithOther).toContain(
      "| [Layer 3: Decisions (Architecture Decision Records)](decisions/index.md) | 2 | 2 | 0 | 0 |"
    );
    expect(mdWithOther).toContain("| Other | 1 | 0 | 1 | 0 |");
    expect(mdWithOther).toContain("| **Total** | 5 | 2 | 1 | 2 |");
    expect(mdWithOther).toContain("## Progressive Disclosure & Navigation");

    // Omit Other when no non-stage concepts exist
    const stageOnlyOverview = buildCorpusOverview(concepts.slice(0, 4), [
      "proposals",
      "requirements",
      "decisions",
    ]);
    const overviewStageOnly = formatCorpusOverview(stageOnlyOverview, "Demo");
    expect(overviewStageOnly).not.toContain("| Other |");
    expect(overviewStageOnly).toContain("| **Total** | 4 | 2 | 0 | 2 |");

    const mdStageOnly = formatMasterIndex(stageOnlyOverview, "Demo");
    expect(mdStageOnly).not.toContain("| Other |");
    expect(mdStageOnly).toContain("| **Total** | 4 | 2 | 0 | 2 |");
  });

  it("reports lifecycle counts and singular/plural validation health with affected files (R4)", () => {
    const concepts: ConceptDocument[] = [
      makeConcept("requirements/a.md", {
        type: "Requirement",
        title: "A",
        description: "Desc",
        status: "Accepted",
        verified: { by: "human:sirius" },
      }),
      makeConcept("requirements/b.md", {
        type: "Requirement",
        title: "B",
        description: "Desc",
        status: "accepted",
        verified: { by: "human:sirius" },
      }),
      makeConcept("requirements/c.md", {
        type: "Requirement",
        title: "C",
        status: " Draft ",
        verified: { by: "human:sirius" },
      }),
      makeConcept("decisions/d.md", {
        type: "ADR",
        title: "D",
        description: "Desc",
        status: " Superseded ",
      }),
    ];

    const overview = buildCorpusOverview(concepts, ["requirements", "decisions"]);
    for (const md of [formatCorpusOverview(overview, "Demo"), formatMasterIndex(overview, "Demo")]) {
      expect(md).toContain("## Lifecycle & Compliance");
      expect(md).toContain("accepted: 2, draft: 1, superseded: 1");
      expect(md).toContain("0 errors, 2 warnings across 4 concepts");
      expect(md).toContain("decisions/d.md");
      expect(md).toContain("requirements/c.md");
      expect(md).toContain("0 errors, 1 warning");
    }
  });

  it("produces byte-for-byte identical output across shuffled inputs, non-string YAML scalars, and separate dirs for both overview and index (R2)", () => {
    const makeDocs = (): ConceptDocument[] => [
      makeConcept("requirements/z.md", {
        type: "Requirement",
        id: 42 as unknown as string,
        title: ["a", "b"] as unknown as string,
        description: "Desc",
        status: 2024 as unknown as string,
      }),
      makeConcept("requirements/a.md", {
        type: "Requirement",
        title: "Same Title",
        description: "Desc",
        status: "accepted",
        verified: { by: "human:sirius" },
      }),
      makeConcept("requirements/b.md", {
        type: "Requirement",
        title: "Same Title",
        description: "Desc",
        status: "accepted",
        verified: { by: "process:ci" },
      }),
    ];

    const forwardOverview = formatCorpusOverview(buildCorpusOverview(makeDocs(), ["requirements"]), "Demo");
    const reversedOverview = formatCorpusOverview(
      buildCorpusOverview([...makeDocs()].reverse(), ["requirements"]),
      "Demo"
    );
    expect(sha256(forwardOverview)).toBe(sha256(reversedOverview));

    const forwardMaster = formatMasterIndex(buildCorpusOverview(makeDocs(), ["requirements"]), "Demo");
    const reversedMaster = formatMasterIndex(
      buildCorpusOverview([...makeDocs()].reverse(), ["requirements"]),
      "Demo"
    );
    expect(sha256(forwardMaster)).toBe(sha256(reversedMaster));

    // Two separate temporary directories with identical files produce identical CLI output
    for (const dir of [tempDir, tempDirB]) {
      mkdirSync(join(dir, "proposals"), { recursive: true });
      mkdirSync(join(dir, "requirements"), { recursive: true });
      writeFileSync(
        join(dir, "proposals", "prop-1.md"),
        `---\ntype: "Proposal"\ntitle: "Prop 1"\ndescription: "Desc"\nstatus: "deferred"\n---\nBody\n`
      );
      writeFileSync(
        join(dir, "requirements", "req-1.md"),
        `---\ntype: "Requirement"\ntitle: "Req 1"\ndescription: "Desc"\nstatus: "accepted"\nverified: { by: "human:sirius" }\n---\nBody\n`
      );
      writeFileSync(
        join(dir, "requirements", "req-2.md"),
        `---\ntype: "Requirement"\ntitle: "Req 2"\ndescription: "Desc"\nstatus: "draft"\n---\nBody\n`
      );
    }

    const overviewA = runOkfCli(["overview", tempDir, "-b", "Demo"]);
    const overviewB = runOkfCli(["overview", tempDirB, "--bundle=Demo"]);
    expect(overviewA.exitCode).toBe(0);
    expect(overviewB.exitCode).toBe(0);
    expect(sha256(overviewA.stdout)).toBe(sha256(overviewB.stdout));

    expect(runOkfCli(["index", tempDir, "-b", "Demo"]).exitCode).toBe(0);
    expect(runOkfCli(["index", tempDirB, "-b", "Demo"]).exitCode).toBe(0);

    expect(sha256(readFileSync(join(tempDir, "index.md"), "utf-8"))).toBe(
      sha256(readFileSync(join(tempDirB, "index.md"), "utf-8"))
    );
    expect(sha256(readFileSync(join(tempDir, "requirements", "index.md"), "utf-8"))).toBe(
      sha256(readFileSync(join(tempDirB, "requirements", "index.md"), "utf-8"))
    );
  });

  it("handles non-directory stage paths, -b escaping, zero raw HTML, no body/mermaid leaks, zero disk writes in overview, and source immutability (R1, R3, R7)", () => {
    mkdirSync(join(tempDir, "proposals"), { recursive: true });
    mkdirSync(join(tempDir, "requirements"), { recursive: true });
    // Regular file sharing stage name 'contracts' must be ignored without error
    writeFileSync(join(tempDir, "contracts"), "not a directory");

    const proposalContent = [
      "---",
      'type: "Proposal"',
      'kind: "intent"',
      'title: "Deferred Prop"',
      'description: "Deferred intent"',
      'status: "deferred"',
      "---",
      "PROPOSAL_PROSE_MUST_NOT_LEAK",
    ].join("\n");
    const propPath = join(tempDir, "proposals", "prop-1.md");
    writeFileSync(propPath, proposalContent);

    const conceptContent = [
      "---",
      'type: "Requirement"',
      'title: "Diagram Req"',
      'description: "Req with diagram"',
      'status: "accepted"',
      'verified: { by: "human:sirius" }',
      "---",
      "",
      "# Diagram Req",
      "",
      "PROSE_MUST_NOT_LEAK_INTO_INDEX",
      "",
      "```mermaid",
      "flowchart LR",
      "  A --> B",
      "```",
      "",
    ].join("\n");
    const reqPath = join(tempDir, "requirements", "req-diagram.md");
    writeFileSync(reqPath, conceptContent);

    const filesBefore = collectFilesRecursive(tempDir);

    // 1. Read-only okf overview writes ZERO files and leaks ZERO body/mermaid/raw HTML
    const overviewRes = runOkfCli(["overview", tempDir, "-b", 'Team | <script>\nLine2 "v2"']);
    expect(overviewRes.exitCode).toBe(0);
    expect(collectFilesRecursive(tempDir)).toEqual(filesBefore);
    expect(readFileSync(propPath, "utf-8")).toBe(proposalContent);
    expect(readFileSync(reqPath, "utf-8")).toBe(conceptContent);

    expect(overviewRes.stdout.startsWith("---")).toBe(false);
    expect(overviewRes.stdout).not.toContain("index.md");
    expect(overviewRes.stdout).not.toMatch(/(?<!\\)<(?:div|span|style|script|details)\b/i);
    expect(overviewRes.stdout).toContain(
      '# Team | \\<script\\> Line2 "v2" Knowledge Bundle Overview (OKF v0.2)'
    );
    expect(overviewRes.stdout).toContain(
      "| [Layer 1: Proposals (Intent & RFCs)](proposals/) | 1 | 0 | 0 | 1 |"
    );
    expect(overviewRes.stdout).toContain("deferred: 1");
    expect(overviewRes.stdout).not.toContain("PROPOSAL_PROSE_MUST_NOT_LEAK");
    expect(overviewRes.stdout).not.toContain("PROSE_MUST_NOT_LEAK_INTO_INDEX");
    expect(overviewRes.stdout).not.toContain("```mermaid");
    expect(overviewRes.stdout).not.toContain("flowchart LR");

    // 2. Optional okf index produces valid YAML frontmatter & safe body
    const res = runOkfCli(["index", tempDir, "-b", 'Team | <script>\nLine2 "v2"']);
    expect(res.exitCode).toBe(0);

    // Source concept files must remain byte-for-byte unchanged
    expect(readFileSync(propPath, "utf-8")).toBe(proposalContent);
    expect(readFileSync(reqPath, "utf-8")).toBe(conceptContent);

    const masterMd = readFileSync(join(tempDir, "index.md"), "utf-8");
    const parsedMaster = parseFrontmatter(masterMd);
    expect(parsedMaster.frontmatter).not.toBeNull();
    expect(parsedMaster.frontmatter?.okf_version).toBe("0.2");
    expect(String(parsedMaster.frontmatter?.title).length).toBeGreaterThan(0);
    expect(String(parsedMaster.frontmatter?.description).length).toBeGreaterThan(0);
    expect(parsedMaster.frontmatter?.title).toContain('Team | <script> Line2 "v2"');

    expect(parsedMaster.body).not.toMatch(/(?<!\\)<(?:div|span|style|script|details)\b/i);
    expect(parsedMaster.body).toContain('# Team | \\<script\\> Line2 "v2" Knowledge Bundle (OKF v0.2)');
    expect(parsedMaster.body).not.toContain("PROSE_MUST_NOT_LEAK_INTO_INDEX");
    expect(parsedMaster.body).not.toContain("```mermaid");
    expect(parsedMaster.body).not.toContain("flowchart LR");

    const stageMd = readFileSync(join(tempDir, "requirements", "index.md"), "utf-8");
    const parsedStage = parseFrontmatter(stageMd);
    expect(parsedStage.frontmatter?.okf_version).toBe("0.2");
    expect(String(parsedStage.frontmatter?.title).length).toBeGreaterThan(0);
    expect(String(parsedStage.frontmatter?.description).length).toBeGreaterThan(0);
  });
});

describe("okf Slice 3: Attention Needed, Conformance Summary, and read-only okf overview CLI", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "thinker-okf-s3-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("parses conformance tables with deduplication, escaped pipes, inline formatting, and code/comment immunity (R6)", () => {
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

  it("applies Attention Needed inclusion/exclusion rules and reason ordering (R6)", () => {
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

  it("renders Conformance Summary and omits empty sections in read-only okf overview and optional okf index (R6)", () => {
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

    // 1. Read-only okf overview writes zero files and omits Attention Needed while rendering Conformance Summary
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

    // 2. Optional okf index produces matching Conformance Summary
    const res = runOkfCli(["index", tempDir, "-b", "Demo"]);
    expect(res.exitCode).toBe(0);
    const masterMd = readFileSync(join(tempDir, "index.md"), "utf-8");
    expect(masterMd).not.toContain("## Attention Needed");
    expect(masterMd).toContain("## Conformance Summary");
    expect(masterMd).toContain("| **Total** | 1 | 1 | 1 | 0 |");

    // 3. Clean fixture without conformance files omits both sections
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

  it("documents overview, ls, validate, stats, and optional index in CLI help", () => {
    const res = runOkfCli(["help"]);
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain("overview [dir]");
    expect(res.stdout).toContain("ls [dir]");
    expect(res.stdout).toContain("validate [dir]");
    expect(res.stdout).toContain("stats [dir]");
    expect(res.stdout).toContain("index [dir]");
  });
});

describe("okf Gate 2 remediation regressions", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "thinker-okf-remed-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it("neutralizes backslash-prefixed HTML delimiters in --bundle, stage descriptions, concept descriptions, and superseded_by (Must-Fix #1)", () => {
    const payloads = ["\\<script>", "\\<img src=x\\>", "\\\\<script>"];
    const unescapedDelimiterPattern = /(?<!\\)(?:\\\\)*[<>]/;

    const stageDir = join(tempDir, "decisions");
    const concepts: ConceptDocument[] = payloads.map((payload, idx) => ({
      filePath: join(stageDir, `adr-${idx}.md`),
      relativePath: `adr-${idx}.md`,
      frontmatter: {
        type: "ADR",
        id: `ADR-00${idx}`,
        title: `Title ${idx}`,
        description: `Desc ${payload}`,
        status: "superseded",
        superseded_by: `Successor ${payload}`,
        verified: { by: "human:sirius" },
      },
      rawContent: "",
      body: "",
    }));

    const stageMd = formatStageIndex(
      "Decisions \\<script>",
      "Stage desc \\<script> \\<img src=x\\> \\\\<script>",
      concepts,
      stageDir
    );
    const parsedStage = parseFrontmatter(stageMd);
    expect(parsedStage.frontmatter).not.toBeNull();

    const stripInlineCode = (md: string): string => md.replace(/`[^`]+`/g, "");
    expect(stripInlineCode(parsedStage.body)).not.toMatch(unescapedDelimiterPattern);
    expect(parsedStage.body).toContain("# Decisions \\\\\\<script\\>");
    expect(parsedStage.body).toContain(
      "Stage desc \\\\\\<script\\> \\\\\\<img src=x\\\\\\> \\\\\\\\\\<script\\>"
    );
    expect(parsedStage.body).toContain("Desc \\\\\\<script\\>");
    expect(parsedStage.body).toContain("superseded_by: Successor \\\\\\<script\\>");
    expect(parsedStage.body).toContain("Desc \\\\\\<img src=x\\\\\\>");
    expect(parsedStage.body).toContain("superseded_by: Successor \\\\\\<img src=x\\\\\\>");
    expect(parsedStage.body).toContain("Desc \\\\\\\\\\<script\\>");
    expect(parsedStage.body).toContain("superseded_by: Successor \\\\\\\\\\<script\\>");

    mkdirSync(join(tempDir, "requirements"), { recursive: true });
    writeFileSync(
      join(tempDir, "requirements", "req-1.md"),
      `---\ntype: "Requirement"\ntitle: "Req 1"\ndescription: "Valid"\nstatus: "accepted"\nverified: { by: "human:sirius" }\n---\nBody\n`
    );

    const expectedBundleEscapes = [
      "Team \\\\\\<script\\>",
      "Team \\\\\\<img src=x\\\\\\>",
      "Team \\\\\\\\\\<script\\>",
    ];
    for (let i = 0; i < payloads.length; i++) {
      const overviewRes = runOkfCli(["overview", tempDir, "-b", `Team ${payloads[i]}`]);
      expect(overviewRes.exitCode).toBe(0);
      expect(stripInlineCode(overviewRes.stdout)).not.toMatch(unescapedDelimiterPattern);
      expect(overviewRes.stdout).toContain(
        `# ${expectedBundleEscapes[i]} Knowledge Bundle Overview (OKF v0.2)`
      );

      const res = runOkfCli(["index", tempDir, "-b", `Team ${payloads[i]}`]);
      expect(res.exitCode).toBe(0);
      const masterMd = readFileSync(join(tempDir, "index.md"), "utf-8");
      const parsedMaster = parseFrontmatter(masterMd);
      expect(parsedMaster.frontmatter).not.toBeNull();
      expect(stripInlineCode(parsedMaster.body)).not.toMatch(unescapedDelimiterPattern);
      expect(parsedMaster.body).toContain(`# ${expectedBundleEscapes[i]} Knowledge Bundle (OKF v0.2)`);
      expect(parsedMaster.body).toContain(`for ${expectedBundleEscapes[i]}, structured according to`);
    }

    const overview = buildCorpusOverview([], []);
    const overviewCombined = formatCorpusOverview(
      overview,
      "Bundle \\<script> \\<img src=x\\> \\\\<script>"
    );
    expect(stripInlineCode(overviewCombined)).not.toMatch(unescapedDelimiterPattern);
    expect(overviewCombined).toContain(
      "# Bundle \\\\\\<script\\> \\\\\\<img src=x\\\\\\> \\\\\\\\\\<script\\> Knowledge Bundle Overview (OKF v0.2)"
    );

    const masterCombined = formatMasterIndex(
      overview,
      "Bundle \\<script> \\<img src=x\\> \\\\<script>"
    );
    const parsedCombined = parseFrontmatter(masterCombined);
    expect(stripInlineCode(parsedCombined.body)).not.toMatch(unescapedDelimiterPattern);
    expect(parsedCombined.body).toContain(
      "# Bundle \\\\\\<script\\> \\\\\\<img src=x\\\\\\> \\\\\\\\\\<script\\> Knowledge Bundle (OKF v0.2)"
    );
  });

  it("rejects malformed or empty verified actors in getTrustTier and buildCorpusOverview (Should-Fix #1)", () => {
    const malformedShapes: unknown[] = [
      true,
      "invalid",
      {},
      { by: "" },
      { by: "bad actor" },
      [null],
      { by: "human:" },
      { by: "human:bad actor" },
      [],
    ];

    const malformedDocs: ConceptDocument[] = malformedShapes.map((verified, idx) => {
      const fm: OkfFrontmatter = {
        type: "Requirement",
        title: `Malformed ${idx}`,
        description: "Desc",
        status: "accepted",
        verified: verified as OkfFrontmatter["verified"],
      };
      expect(getTrustTier(fm)).toBe("unverified");
      return makeConcept(`requirements/malformed-${idx}.md`, fm);
    });

    const processFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Process Verified",
      description: "Desc",
      status: "accepted",
      verified: { by: "process:ci-1" },
    };
    const modelFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Model Verified",
      description: "Desc",
      status: "accepted",
      verified: { by: "google/gemini-2.5-pro" },
    };
    const humanFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Human Verified",
      description: "Desc",
      status: "accepted",
      verified: { by: "human:sirius" },
    };
    const mixedProcessFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Mixed Process",
      description: "Desc",
      status: "accepted",
      verified: [{ by: "bad actor" }, { by: "process:ci" }],
    };
    const mixedHumanFm: OkfFrontmatter = {
      type: "Requirement",
      title: "Mixed Human",
      description: "Desc",
      status: "accepted",
      verified: [{ by: "bad actor" }, { by: "human:sirius" }],
    };

    expect(getTrustTier(processFm)).toBe("machine-confirmed");
    expect(getTrustTier(modelFm)).toBe("machine-confirmed");
    expect(getTrustTier(humanFm)).toBe("human-reviewed");
    expect(getTrustTier(mixedProcessFm)).toBe("machine-confirmed");
    expect(getTrustTier(mixedHumanFm)).toBe("human-reviewed");

    const validDocs: ConceptDocument[] = [
      makeConcept("requirements/valid-process.md", processFm),
      makeConcept("requirements/valid-model.md", modelFm),
      makeConcept("requirements/valid-human.md", humanFm),
    ];

    const overview = buildCorpusOverview([...malformedDocs, ...validDocs], ["requirements"]);
    expect(overview.totals).toEqual({
      concepts: malformedDocs.length + validDocs.length,
      humanReviewed: 1,
      machineConfirmed: 2,
      unverified: malformedDocs.length,
    });
    expect(overview.stages[0]).toMatchObject({
      dir: "requirements",
      concepts: malformedDocs.length + validDocs.length,
      humanReviewed: 1,
      machineConfirmed: 2,
      unverified: malformedDocs.length,
    });

    mkdirSync(join(tempDir, "requirements"), { recursive: true });
    writeFileSync(
      join(tempDir, "requirements", "bad.md"),
      `---\ntype: "Requirement"\ntitle: "Bad"\ndescription: "Desc"\nstatus: "accepted"\nverified: { by: "bad actor" }\n---\nBody\n`
    );
    writeFileSync(
      join(tempDir, "requirements", "good.md"),
      `---\ntype: "Requirement"\ntitle: "Good"\ndescription: "Desc"\nstatus: "accepted"\nverified: "google/gemini-2.5"\n---\nBody\n`
    );
    writeFileSync(
      join(tempDir, "requirements", "model.md"),
      `---\ntype: "Requirement"\ntitle: "Model"\ndescription: "Desc"\nstatus: "accepted"\nverified: { by: "google/gemini-2.5" }\n---\nBody\n`
    );
    const statsRes = runOkfCli(["stats", tempDir]);
    expect(statsRes.exitCode).toBe(0);
    expect(statsRes.stdout).toContain("- unverified: 2");
    expect(statsRes.stdout).toContain("- machine-confirmed: 1");
  });
});
