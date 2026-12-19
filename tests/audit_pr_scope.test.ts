import { describe, expect, test } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";

const REPO_ROOT = path.resolve(__dirname, "..");

function read(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), "utf-8");
}

describe("audit-pr-scope", () => {
  test("audit_pr_scope skill preserves boundaries and structure", () => {
    const skill = read("skills/audit-pr-scope/SKILL.md").replace(/\s+/g, " ");

    const requiredPhrases = [
      "Audits whether a pull request's scope matches its motivating problem.",
      "Motivating Problem",
      "Over-engineering",
      "Under-engineering",
      "Slice A",
      "Slice B",
      "flowchart",
      "Maintains strict read-only boundaries.",
    ];

    for (const phrase of requiredPhrases) {
      expect(skill).toContain(phrase);
    }
  });

  test("audit_pr_scope skill is active and routable", () => {
    const name = "audit-pr-scope";

    expect(fs.existsSync(path.join(REPO_ROOT, `skills/${name}/SKILL.md`))).toBe(true);
    expect(read(`skills/${name}/SKILL.md`)).toMatch(new RegExp(`^name:\\s*${name}$`, "m"));
  });
});
