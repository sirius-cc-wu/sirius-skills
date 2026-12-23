import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildCorpusOverview,
  formatCorpusOverview,
  formatMasterIndex,
  formatStageIndex,
  getTrustTier,
  parseFrontmatter,
  type ConceptDocument,
  type OkfFrontmatter,
} from "../../scripts/okf";
import { collectFilesRecursive, makeConcept, runOkfCli, sha256 } from "./helpers";

describe("okf Phase 2: corpus overview, master index, lifecycle health, determinism, and immutability", () => {
  let tempDir: string;
  let tempDirB: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "sirius-okf-s2-a-"));
    tempDirB = mkdtempSync(join(tmpdir(), "sirius-okf-s2-b-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
    if (tempDirB && existsSync(tempDirB)) {
      rmSync(tempDirB, { recursive: true, force: true });
    }
  });

  test("partitions concepts into 4-layer STAGE_CONFIGS rows, conditional Other row, and Total row in both overview and master index", () => {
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
    expect(mdWithOther).toContain("(proposals/index.md) (1 concept)");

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

  test("reports lifecycle counts and singular/plural validation health with affected files", () => {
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

  test("produces byte-for-byte identical output across shuffled inputs, non-string YAML scalars, and separate dirs for both overview and index", () => {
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

  test("handles non-directory stage paths, -b escaping, zero raw HTML, no body/mermaid leaks, zero disk writes in overview, and source immutability", () => {
    mkdirSync(join(tempDir, "proposals"), { recursive: true });
    mkdirSync(join(tempDir, "requirements"), { recursive: true });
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

    const res = runOkfCli(["index", tempDir, "-b", 'Team | <script>\nLine2 "v2"']);
    expect(res.exitCode).toBe(0);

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
    expect(parseFrontmatter(stageMd).frontmatter).toBeNull();
    expect(stageMd.startsWith("# Layer 2a: Requirements")).toBe(true);
  });

  test("CLI overview uses worktree-safe resolveBundleName inside linked git worktrees", () => {
    const mainRepo = join(tempDir, "thinker");
    const worktreeDir = join(tempDir, "thinker.worktrees", "agent-overview-wt");
    mkdirSync(join(mainRepo, "docs", "proposals"), { recursive: true });
    writeFileSync(join(mainRepo, "README.md"), "# Test\n");
    execSync("git init -b main", { cwd: mainRepo, stdio: "ignore" });
    execSync('git config user.email "test@example.com"', { cwd: mainRepo, stdio: "ignore" });
    execSync('git config user.name "Test User"', { cwd: mainRepo, stdio: "ignore" });
    execSync("git add README.md && git commit -m 'init'", { cwd: mainRepo, stdio: "ignore" });
    execSync(`git worktree add -b agent-overview-wt "${worktreeDir}"`, { cwd: mainRepo, stdio: "ignore" });

    const wtDocs = join(worktreeDir, "docs");
    mkdirSync(join(wtDocs, "proposals"), { recursive: true });
    writeFileSync(
      join(wtDocs, "proposals", "p1.md"),
      `---\ntype: "Proposal"\ntitle: "Prop 1"\ndescription: "Desc"\nstatus: "proposed"\n---\nBody\n`
    );

    const res = runOkfCli(["overview", wtDocs]);
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain("# Thinker Knowledge Bundle Overview (OKF v0.2)");
    expect(existsSync(join(wtDocs, "index.md"))).toBe(false);
  });
});

describe("okf Phase 2: escaping and trust-tier hardening regressions", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "sirius-okf-remed-"));
  });

  afterEach(() => {
    if (tempDir && existsSync(tempDir)) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  });

  test("neutralizes backslash-prefixed HTML delimiters in --bundle, stage descriptions, concept descriptions, and superseded_by", () => {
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
      stageDir,
      "Decision Records"
    );
    expect(parseFrontmatter(stageMd).frontmatter).toBeNull();

    const stripInlineCode = (md: string): string => md.replace(/`[^`]+`/g, "");
    expect(stripInlineCode(stageMd)).not.toMatch(unescapedDelimiterPattern);
    expect(stageMd).toContain("# Decisions \\\\\\<script\\>");
    expect(stageMd).toContain(
      "Stage desc \\\\\\<script\\> \\\\\\<img src=x\\\\\\> \\\\\\\\\\<script\\>"
    );
    expect(stageMd).toContain("Desc \\\\\\<script\\>");
    expect(stageMd).toContain("superseded_by: Successor \\\\\\<script\\>");
    expect(stageMd).toContain("Desc \\\\\\<img src=x\\\\\\>");
    expect(stageMd).toContain("superseded_by: Successor \\\\\\<img src=x\\\\\\>");
    expect(stageMd).toContain("Desc \\\\\\\\\\<script\\>");
    expect(stageMd).toContain("superseded_by: Successor \\\\\\\\\\<script\\>");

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

  test("rejects malformed or empty verified actors in getTrustTier, buildCorpusOverview, and stats CLI", () => {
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
