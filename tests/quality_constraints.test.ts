import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";

const REPO_ROOT = path.resolve(__dirname, "..");

function read(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
}

describe("quality-constraints", () => {
  test("quality_constraint skill preserves requirements and design boundary", () => {
    const skill = read("skills/specify-quality-constraints/SKILL.md").replace(/\s+/g, " ");

    const requiredPhrases = [
      "stimulus, operating condition, affected scope, required response, and measure",
      "candidate, approved, contested, inferred, and unknown",
      'type: "Supplementary Specification"',
      "design-software-architecture",
      "responsible external product or portfolio process",
      "External `idea-refine` can prepare a candidate direction, not approve it",
    ];

    for (const phrase of requiredPhrases) {
      expect(skill).toContain(phrase);
    }
  });

  test("quality_constraint skill is active and routable", () => {
    const name = "specify-quality-constraints";

    expect(fs.existsSync(path.join(REPO_ROOT, "skills/specify-quality-constraints/SKILL.md"))).toBe(true);
    expect(read("skills/specify-quality-constraints/SKILL.md")).toMatch(
      /^name:\s*specify-quality-constraints$/m
    );
    expect(read("catalog/skill-relationships.md")).toContain(name);
  });
});
