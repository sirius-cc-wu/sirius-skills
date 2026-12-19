import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";

const REPO_ROOT = path.resolve(__dirname, "..");

function read(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
}

describe("vision", () => {
  test("vision skill preserves evidence and approval boundaries", () => {
    const skill = read("skills/vision/SKILL.md").replace(/\s+/g, " ");

    const requiredPhrases = [
      "Treat history as evidence, not approval.",
      "existing vision",
      "accept-or-resist criteria",
      "External `idea-refine` owns candidate-direction exploration.",
      "business-case, feasibility, funding, and investment approval",
      'type: "Vision"',
      "Intended Users",
      "Scope",
      "Integration Boundary",
      "Boundary Cases",
      "Source revision",
    ];

    for (const phrase of requiredPhrases) {
      expect(skill).toContain(phrase);
    }
  });

  test("vision skill is active and routable", () => {
    const name = "vision";

    expect(fs.existsSync(path.join(REPO_ROOT, "skills/vision/SKILL.md"))).toBe(true);
    expect(read("skills/vision/SKILL.md")).toMatch(/^name:\s*vision$/m);
    expect(read("catalog/skill-relationships.md")).toContain(name);
  });
});
