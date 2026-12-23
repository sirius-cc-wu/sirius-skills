import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildCorpusOverview,
  formatCatalogListing,
  formatStageIndex,
  getTrustTier,
  isValidActor,
  parseFrontmatter,
  scanConcepts,
  toStringList,
  validateConcept,
  type ConceptDocument,
  type OkfFrontmatter,
} from "../../scripts/okf";
import { makeConcept } from "./helpers";

describe("OKF Frontmatter Parser", () => {
  test("parses valid YAML frontmatter and separates body", () => {
    const raw = `---
type: "Architecture Decision"
title: "Test ADR"
status: "accepted"
date: "2026-10-02"
tags: [test, okf]
---
# Body content
This is the body.`;

    const { frontmatter, body } = parseFrontmatter(raw);
    expect(frontmatter).not.toBeNull();
    expect(frontmatter?.type).toBe("Architecture Decision");
    expect(frontmatter?.title).toBe("Test ADR");
    expect(frontmatter?.status).toBe("accepted");
    expect(frontmatter?.tags).toEqual(["test", "okf"]);
    expect(body.trim()).toBe("# Body content\nThis is the body.");
  });

  test("returns null frontmatter when delimiters are missing", () => {
    const raw = `# Just Markdown
No frontmatter here.`;
    const { frontmatter, body } = parseFrontmatter(raw);
    expect(frontmatter).toBeNull();
    expect(body).toBe(raw);
  });

  test("handles malformed YAML gracefully", () => {
    const raw = `---
type: [unclosed array
---
# Malformed`;
    const { frontmatter, body } = parseFrontmatter(raw);
    expect(frontmatter).toBeNull();
    expect(body).toBe(raw);
  });
});

describe("OKF Actor Convention & Validation", () => {
  test("accepts human actors", () => {
    expect(isValidActor("human:sirius")).toBe(true);
    expect(isValidActor("human:ccwu")).toBe(true);
    expect(isValidActor("human:john.doe")).toBe(true);
  });

  test("accepts agent / model actors", () => {
    expect(isValidActor("agent/thinker")).toBe(true);
    expect(isValidActor("agent/builder")).toBe(true);
    expect(isValidActor("copilot-cli/gemini-3.8-flash")).toBe(true);
  });

  test("accepts process actors", () => {
    expect(isValidActor("process:ci-qualification")).toBe(true);
    expect(isValidActor("process:bun-test")).toBe(true);
  });

  test("rejects invalid actor strings", () => {
    expect(isValidActor("")).toBe(false);
    expect(isValidActor("   ")).toBe(false);
    expect(isValidActor("anonymous")).toBe(false);
    expect(isValidActor("just a name")).toBe(false);
    expect(isValidActor("human:")).toBe(false);
    expect(isValidActor("/model")).toBe(false);
  });
});

describe("OKF Trust Tiers", () => {
  test("classifies draft documents as unverified even if verified field exists", () => {
    const fm: OkfFrontmatter = {
      type: "Requirement",
      status: "draft",
      verified: { by: "human:sirius", at: "2026-10-02" },
    };
    expect(getTrustTier(fm)).toBe("unverified");
  });

  test("classifies unverified when verified field is missing", () => {
    const fm: OkfFrontmatter = {
      type: "Architecture Decision",
      status: "accepted",
    };
    expect(getTrustTier(fm)).toBe("unverified");
  });

  test("classifies human-reviewed when verified by a human", () => {
    const fm: OkfFrontmatter = {
      type: "Architecture Decision",
      status: "accepted",
      verified: { by: "human:sirius", at: "2026-10-02" },
    };
    expect(getTrustTier(fm)).toBe("human-reviewed");
  });

  test("classifies machine-confirmed when verified by an automated process or agent", () => {
    const fm: OkfFrontmatter = {
      type: "Contract",
      status: "stable",
      verified: { by: "process:ci-test-gate", at: "2026-10-02" },
    };
    expect(getTrustTier(fm)).toBe("machine-confirmed");
  });

  test("supports multiple verifications where human overrides machine", () => {
    const fm: OkfFrontmatter = {
      type: "Architecture Decision",
      status: "accepted",
      verified: [
        { by: "process:ci-gate", at: "2026-10-02" },
        { by: "human:sirius", at: "2026-10-02" },
      ],
    };
    expect(getTrustTier(fm)).toBe("human-reviewed");
  });
});

describe("Concept Document Validation", () => {
  test("identifies missing required fields", () => {
    const fm: OkfFrontmatter = {};
    const issues = validateConcept("test.md", fm);
    const fields = issues.map((i) => i.field);
    expect(fields).toContain("type");
    expect(fields).toContain("status");
    expect(fields).toContain("title");
    expect(fields).toContain("description");
  });

  test("validates status values", () => {
    const fm: OkfFrontmatter = {
      type: "Requirement",
      status: "invalid_status",
    };
    const issues = validateConcept("test.md", fm);
    expect(issues.some((i) => i.field === "status" && i.message.includes("Invalid status"))).toBe(true);
  });

  test("validates ISO dates and actor formats", () => {
    const fm: OkfFrontmatter = {
      type: "Requirement",
      status: "accepted",
      date: "not-a-date",
      generated: { by: "invalid-actor", at: "bad-date" },
      verified: { by: "invalid-actor-2" },
    };
    const issues = validateConcept("test.md", fm);
    const errors = issues.filter((i) => i.severity === "error");
    expect(errors.some((i) => i.field === "date")).toBe(true);
    expect(errors.some((i) => i.field === "generated.by")).toBe(true);
    expect(errors.some((i) => i.field === "generated.at")).toBe(true);
    expect(errors.some((i) => i.field === "verified.by")).toBe(true);
  });

  test("warns when superseded document lacks superseded_by", () => {
    const fm: OkfFrontmatter = {
      type: "Architecture Decision",
      status: "superseded",
      title: "Old Decision",
      description: "An old superseded decision.",
    };
    const issues = validateConcept("test.md", fm);
    expect(issues.some((i) => i.field === "superseded_by")).toBe(true);
  });

  test("passes valid document with zero errors", () => {
    const fm: OkfFrontmatter = {
      type: "Architecture Decision",
      id: "ADR-008",
      title: "ADR-008: Open Knowledge Format",
      description: "Adopts OKF for progressive disclosure.",
      status: "accepted",
      date: "2026-10-02",
      generated: { by: "human:sirius", at: "2026-10-02" },
      verified: { by: "human:sirius", at: "2026-10-02" },
    };
    const issues = validateConcept("test.md", fm);
    const errors = issues.filter((i) => i.severity === "error");
    expect(errors.length).toBe(0);
  });
});

/**
 * ADR-025: pure-supersession validation warns on any retired `amends` or `amended_by`
 * field on non-retired documents, while listings and stage indexes omit `amended_by`
 * and keep `superseded_by` rendering intact.
 */
describe("Pure-Supersession Metadata Validation", () => {
  test("normalizes single strings, comma-separated strings, arrays, and empty inputs in toStringList", () => {
    expect(toStringList("ADR-019")).toEqual(["ADR-019"]);
    expect(toStringList(" ADR-019 , ADR-020 , ")).toEqual(["ADR-019", "ADR-020"]);
    expect(toStringList("")).toEqual([]);
    expect(toStringList("   ,  ")).toEqual([]);
    expect(toStringList(["ADR-019", " ", 20, null, undefined])).toEqual(["ADR-019", "20"]);
    expect(toStringList([])).toEqual([]);
    expect(toStringList(null)).toEqual([]);
    expect(toStringList(undefined)).toEqual([]);
    expect(toStringList(42)).toEqual([]);
    expect(toStringList({ id: "ADR-019" })).toEqual([]);
  });

  test("parses inline and block YAML arrays for amends and amended_by in frontmatter", () => {
    const inlineRaw = `---
type: "Architecture Decision"
status: "accepted"
amends: ["ADR-015", "ADR-016"]
amended_by: ["ADR-019"]
---
Body
`;
    const inlineParsed = parseFrontmatter(inlineRaw);
    expect(inlineParsed.frontmatter?.amends).toEqual(["ADR-015", "ADR-016"]);
    expect(toStringList(inlineParsed.frontmatter?.amends)).toEqual(["ADR-015", "ADR-016"]);
    expect(toStringList(inlineParsed.frontmatter?.amended_by)).toEqual(["ADR-019"]);

    const blockRaw = `---
type: "Architecture Decision"
status: "accepted"
amended_by:
  - ADR-019
  - ADR-020
---
Body
`;
    const blockParsed = parseFrontmatter(blockRaw);
    expect(toStringList(blockParsed.frontmatter?.amended_by)).toEqual(["ADR-019", "ADR-020"]);
  });

  test("warns on any non-empty amends or amended_by entry on non-retired documents and deduplicates case-insensitively", () => {
    const baseFm: OkfFrontmatter = {
      type: "Architecture Decision",
      title: "Base ADR",
      description: "Governing decision.",
      status: "accepted",
      verified: { by: "human:sirius", at: "2026-12-21" },
    };

    for (const activeStatus of ["accepted", "draft", "proposed"]) {
      const scalarAmends = validateConcept("decisions/adr-019.md", {
        ...baseFm,
        status: activeStatus,
        amends: "ADR-015",
      });
      expect(scalarAmends).toHaveLength(1);
      expect(scalarAmends[0]).toMatchObject({
        field: "amends",
        severity: "warning",
        message:
          "Document uses retired 'amends' field (ADR-015); use pure supersession (status: 'superseded', superseded_by: '<ADR-ID>') on the replaced ADR instead",
      });

      const arrayAmendedBy = validateConcept("decisions/adr-015.md", {
        ...baseFm,
        status: activeStatus,
        amended_by: ["ADR-019"],
      });
      expect(arrayAmendedBy).toHaveLength(1);
      expect(arrayAmendedBy[0]).toMatchObject({
        field: "amended_by",
        severity: "warning",
        message:
          "Document uses retired 'amended_by' field (ADR-019); use pure supersession (status: 'superseded', superseded_by: '<ADR-ID>') on the replaced ADR instead",
      });
    }

    const commaSeparatedAmends = validateConcept("decisions/adr-019.md", {
      ...baseFm,
      amends: "ADR-015, adr-015, ADR-016",
    });
    expect(commaSeparatedAmends).toHaveLength(1);
    expect(commaSeparatedAmends[0]).toMatchObject({
      field: "amends",
      severity: "warning",
      message:
        "Document uses retired 'amends' field (ADR-015, ADR-016); use pure supersession (status: 'superseded', superseded_by: '<ADR-ID>') on the replaced ADR instead",
    });

    const dupAmendedBy = validateConcept("decisions/adr-010.md", {
      ...baseFm,
      amended_by: ["adr-019", "ADR-019", "ADR-020"],
    });
    expect(dupAmendedBy).toHaveLength(1);
    expect(dupAmendedBy[0]).toMatchObject({
      field: "amended_by",
      severity: "warning",
      message:
        "Document uses retired 'amended_by' field (adr-019, ADR-020); use pure supersession (status: 'superseded', superseded_by: '<ADR-ID>') on the replaced ADR instead",
    });

    const bothFields = validateConcept("decisions/adr-016.md", {
      ...baseFm,
      amends: "ADR-015",
      amended_by: "ADR-019, ADR-020",
    });
    expect(bothFields.map((i) => i.field)).toEqual(["amends", "amended_by"]);
    expect(bothFields.every((i) => i.severity === "warning")).toBe(true);

    const emptyActiveFields = validateConcept("decisions/adr-025.md", {
      ...baseFm,
      status: "accepted",
      amends: " , ",
      amended_by: [],
    });
    expect(emptyActiveFields.some((i) => i.field === "amends" || i.field === "amended_by")).toBe(false);

    for (const retiredStatus of ["superseded", "deprecated"]) {
      const retiredIssues = validateConcept("decisions/adr-010.md", {
        ...baseFm,
        status: retiredStatus,
        superseded_by: "ADR-021",
        amends: ["ADR-008"],
        amended_by: ["ADR-019", "ADR-020"],
      });
      expect(retiredIssues.some((i) => i.field === "amends" || i.field === "amended_by")).toBe(false);
    }
  });

  test("omits amended_by in catalog listings and stage indexes while preserving superseded_by", () => {
    const docs: ConceptDocument[] = [
      makeConcept("decisions/adr-015.md", {
        type: "Architecture Decision",
        id: "ADR-015",
        title: "ADR-015: Taxonomy",
        description: "Four-layer taxonomy.",
        status: "accepted",
        amended_by: ["ADR-019", "ADR-020"],
        verified: { by: "human:sirius" },
      }),
      makeConcept("decisions/adr-016.md", {
        type: "Architecture Decision",
        id: "ADR-016",
        title: "ADR-016: Sign-off",
        description: "PR-backed sign-off.",
        status: "accepted",
        verified: { by: "human:sirius" },
      }),
      makeConcept("decisions/adr-019.md", {
        type: "Architecture Decision",
        id: "ADR-019",
        title: "ADR-019: ADR Dependency Direction",
        description: "Retired amendment rule.",
        status: "superseded",
        superseded_by: "ADR-025",
        amended_by: ["ADR-025"],
        verified: { by: "human:sirius" },
      }),
    ];

    const listing = formatCatalogListing(docs);
    const listingLines = listing.trim().split("\n");
    expect(listingLines[0]).toBe(
      "* [ADR-015: Taxonomy](decisions/adr-015.md) `[accepted | human-reviewed]` - Four-layer taxonomy."
    );
    expect(listingLines[1]).toBe(
      "* [ADR-016: Sign-off](decisions/adr-016.md) `[accepted | human-reviewed]` - PR-backed sign-off."
    );
    expect(listingLines[2]).not.toContain("amended_by:");

    const stageIndex = formatStageIndex(
      "Layer 3: Decisions",
      "Decision records",
      docs,
      "/tmp/docs/decisions",
      "Decision Records"
    );
    const indexLines = stageIndex.split("\n");
    const adr15Line = indexLines.find((line) => line.includes("adr-015.md"));
    const adr16Line = indexLines.find((line) => line.includes("adr-016.md"));
    const adr19Line = indexLines.find((line) => line.includes("adr-019.md"));
    expect(adr15Line).not.toContain("amended_by:");
    expect(adr15Line).toBe(
      "* [ADR-015: Taxonomy](adr-015.md) - Four-layer taxonomy. `[accepted | human-reviewed]`"
    );
    expect(adr16Line).not.toContain("amended_by:");
    expect(adr16Line).toBe(
      "* [ADR-016: Sign-off](adr-016.md) - PR-backed sign-off. `[accepted | human-reviewed]`"
    );
    expect(adr19Line).toContain("superseded_by: ADR-025");
    expect(adr19Line).not.toContain("amended_by:");
  });
});

describe("OKF Glossary Lifecycle & Overview Classification", () => {
  test("classifies proposed glossary without verified as unverified with zero validation errors", async () => {
    const baseTmp = mkdtempSync(join(tmpdir(), "okf-glossary-proposed-"));
    try {
      const docsDir = join(baseTmp, "docs");
      mkdirSync(docsDir, { recursive: true });
      writeFileSync(
        join(docsDir, "glossary.md"),
        `---
type: "Glossary"
title: "Domain Glossary"
description: "Shared canonical domain vocabulary."
status: "proposed"
generated: { by: "agent/thinker", at: "2026-12-11" }
---
# Domain Glossary

**Vehicle Gateway**: Central routing node bridging CAN and Ethernet domains.
`
      );

      const concepts = await scanConcepts(docsDir);
      expect(concepts).toHaveLength(1);
      const issues = validateConcept(concepts[0].filePath, concepts[0].frontmatter);
      expect(issues.filter((i) => i.severity === "error")).toEqual([]);

      const overview = buildCorpusOverview(concepts, []);
      expect(overview.other.concepts).toBe(1);
      expect(overview.other.unverified).toBe(1);
      expect(
        overview.attentionItems.some(
          (item) => item.relativePath === "glossary.md" && item.reasons.includes("unverified")
        )
      ).toBe(true);
    } finally {
      rmSync(baseTmp, { recursive: true, force: true });
    }
  });

  test("classifies accepted root and per-context glossaries with human verification as human-reviewed", async () => {
    const baseTmp = mkdtempSync(join(tmpdir(), "okf-glossary-accepted-"));
    try {
      const docsDir = join(baseTmp, "docs");
      mkdirSync(join(docsDir, "glossary"), { recursive: true });
      writeFileSync(
        join(docsDir, "glossary.md"),
        `---
type: "Glossary"
title: "Shared Domain Glossary"
description: "Cross-cutting domain vocabulary."
status: "accepted"
generated: { by: "agent/thinker", at: "2026-12-11" }
verified: { by: "human:sirius", at: "2026-12-11" }
---
# Shared Domain Glossary

**Diagnostic Session**: Active stateful DoIP/UDS communication mode with an ECU.
`
      );
      writeFileSync(
        join(docsDir, "glossary", "can.md"),
        `---
type: "Glossary"
title: "CAN Context Glossary"
description: "CAN bus context vocabulary."
status: "accepted"
generated: { by: "agent/thinker", at: "2026-12-11" }
verified: { by: "human:sirius", at: "2026-12-11" }
---
# CAN Context Glossary

**Arbitration Frame**: Classic CAN or CAN-FD frame competing for bus access using **Diagnostic Session** identifiers.
`
      );

      const concepts = await scanConcepts(docsDir);
      expect(concepts).toHaveLength(2);
      for (const doc of concepts) {
        const issues = validateConcept(doc.filePath, doc.frontmatter);
        expect(issues).toEqual([]);
      }

      const listing = formatCatalogListing(concepts);
      expect(listing).toContain("glossary.md");
      expect(listing).toContain("glossary/can.md");

      const overview = buildCorpusOverview(concepts, []);
      expect(overview.other.concepts).toBe(2);
      expect(overview.other.humanReviewed).toBe(2);
      expect(overview.other.unverified).toBe(0);
      expect(overview.attentionItems).toEqual([]);
    } finally {
      rmSync(baseTmp, { recursive: true, force: true });
    }
  });
});
