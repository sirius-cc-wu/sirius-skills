#!/usr/bin/env bun
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const root = resolve(__dirname, "..");

const skillCatalog = join(root, "catalog/skills.md");
const sourceCatalog = join(root, "catalog/sources.md");
const relationshipGuide = join(root, "catalog/skill-relationships.md");
const relationshipSvg = join(root, "catalog/skill-relationships.svg");
const trackDirectory = join(root, "catalog/tracks");
const skillsDir = join(root, "skills");

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// 1. Core file existence checks
if (!existsSync(join(root, "README.md"))) fail("missing README.md");
if (!existsSync(join(root, "AGENTS.md"))) fail("missing AGENTS.md");
if (!existsSync(skillCatalog)) fail(`missing ${skillCatalog}`);
if (!existsSync(sourceCatalog)) fail(`missing ${sourceCatalog}`);
if (!existsSync(relationshipGuide)) fail(`missing ${relationshipGuide}`);
if (!existsSync(relationshipSvg)) fail(`missing ${relationshipSvg}`);
if (!existsSync(trackDirectory) || !statSync(trackDirectory).isDirectory()) {
  fail(`missing ${trackDirectory}`);
}

// 2. Directory-driven skill discovery
const discovered: string[] = [];
for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
  if (entry.isDirectory() && existsSync(join(skillsDir, entry.name, "SKILL.md"))) {
    discovered.push(entry.name);
  }
}
discovered.sort();
if (discovered.length === 0) fail("no deployable skills found under skills/");

// 3. Workflow tracks existence
const requiredTracks = [
  "repository-workflow",
  "client-to-code",
  "reverse-engineering",
  "iterative-analysis-design",
  "implementation-evolution",
];
for (const name of requiredTracks) {
  const trackFile = join(trackDirectory, `${name}.md`);
  if (!existsSync(trackFile)) fail(`missing workflow track ${name}`);
}

// 4. Universal skill structure checks
const catalogContent = readFileSync(skillCatalog, "utf-8");
for (const name of discovered) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) fail(`invalid skill name: ${name}`);
  const skillFile = join(skillsDir, name, "SKILL.md");
  const content = readFileSync(skillFile, "utf-8");

  if (!new RegExp(`^name:\\s*${name}$`, "m").test(content)) {
    fail(`bad or missing name in ${skillFile}`);
  }
  if (!/^description:\s*.+/m.test(content)) {
    fail(`bad or missing description in ${skillFile}`);
  }

  // Description format check
  const descMatch = content.match(/^description:\s*(.+)$/m);
  if (descMatch) {
    const desc = descMatch[1].trim();
    if (desc.includes(": ") && !desc.startsWith('"') && !desc.startsWith("'") && !desc.startsWith(">-") && !desc.startsWith("|")) {
      fail(`description containing ': ' must be YAML-quoted in ${skillFile}`);
    }
  }

  if (!catalogContent.includes(`| \`${name}\` |`)) {
    fail(`skill catalog missing ${name}`);
  }
}

// 5. Embedded reference check
const configSurfaceRef = join(
  root,
  "skills/behavior-preserving-refactoring/references/config-surface-governance.md"
);
if (!existsSync(configSurfaceRef)) fail(`missing ${configSurfaceRef}`);

// 6. Documentation specialist skills checks
const specialistSkills = [
  "select-technical-artifacts",
  "design-repository-artifact-layout",
  "vision",
  "specify-quality-constraints",
  "software-design-language-adaptation",
  "design-rust-lifecycles",
  "behavior-preserving-refactoring",
  "architecture-decision-records",
  "type-anchored-spec",
  "design-smell",
  "code-smell",
  "recover-specification",
];

for (const name of specialistSkills) {
  const skillFile = join(skillsDir, name, "SKILL.md");
  const content = readFileSync(skillFile, "utf-8");
  if (!/^## When to Use/m.test(content)) fail(`missing When to Use in ${skillFile}`);
  if (!content.includes("artifact-selection-budget.md")) {
    fail(`missing artifact selection budget guidance in ${skillFile}`);
  }
  if (name !== "select-technical-artifacts") {
    if (!content.includes("markdown-artifact-frontmatter.md")) {
      fail(`missing Markdown artifact frontmatter guidance in ${skillFile}`);
    }
  }
  if (!/^## Verification/m.test(content)) fail(`missing Verification in ${skillFile}`);
}

// 7. Specific references & metadata checks
const selectionSkill = join(skillsDir, "select-technical-artifacts/SKILL.md");
const selectionMetadata = join(skillsDir, "select-technical-artifacts/agents/openai.yaml");
const layoutSkill = join(skillsDir, "design-repository-artifact-layout/SKILL.md");
const layoutReference = join(skillsDir, "design-repository-artifact-layout/references/artifact-layouts.md");
const budgetReference = join(skillsDir, "select-technical-artifacts/references/artifact-selection-budget.md");
const frontmatterReference = join(skillsDir, "design-repository-artifact-layout/references/markdown-artifact-frontmatter.md");
const rustLifecycleSkill = join(skillsDir, "design-rust-lifecycles/SKILL.md");
const rustLifecycleTemplate = join(skillsDir, "design-rust-lifecycles/assets/rust-lifecycle-design.md");
const refactoringSkill = join(skillsDir, "behavior-preserving-refactoring/SKILL.md");

if (!existsSync(layoutReference)) fail(`missing ${layoutReference}`);
if (!existsSync(budgetReference)) fail(`missing ${budgetReference}`);
if (!existsSync(frontmatterReference)) fail(`missing ${frontmatterReference}`);

if (!readFileSync(rustLifecycleSkill, "utf-8").includes("representative scenario")) {
  fail("Rust lifecycle skill missing system-context input");
}
if (!/^## Design Context and Responsibility Inputs$/m.test(readFileSync(rustLifecycleTemplate, "utf-8"))) {
  fail("Rust lifecycle template missing responsibility inputs");
}
if (!/^## Completion Boundary$/m.test(readFileSync(rustLifecycleTemplate, "utf-8"))) {
  fail("Rust lifecycle template missing completion boundary");
}
if (!readFileSync(refactoringSkill, "utf-8").includes("Classify boundary impact")) {
  fail("refactoring skill missing boundary-impact classification");
}
if (!/^## Creation Gate$/m.test(readFileSync(budgetReference, "utf-8"))) {
  fail("artifact budget missing creation gate");
}
if (!/^## Disposition Order$/m.test(readFileSync(budgetReference, "utf-8"))) {
  fail("artifact budget missing disposition guidance");
}

if (!existsSync(selectionMetadata)) fail("select-technical-artifacts missing agents/openai.yaml");
if (!readFileSync(selectionMetadata, "utf-8").includes("$select-technical-artifacts")) {
  fail("artifact selection metadata missing skill invocation");
}
if (!/^## Output$/m.test(readFileSync(selectionSkill, "utf-8"))) {
  fail("artifact selection skill missing output guidance");
}
if (!/^## Boundaries$/m.test(readFileSync(selectionSkill, "utf-8"))) {
  fail("artifact selection skill missing boundary guidance");
}
if (!readFileSync(selectionSkill, "utf-8").includes("keep with implementation")) {
  fail("artifact selection skill missing executable disposition");
}
if (!readFileSync(selectionSkill, "utf-8").includes("authorizes updating an existing artifact budget or plan")) {
  fail("artifact selection skill missing authorized budget-update mode");
}
if (!/^## Output$/m.test(readFileSync(layoutSkill, "utf-8"))) {
  fail("artifact layout skill missing output guidance");
}
if (!/^## Artifact Lifecycles$/m.test(readFileSync(layoutReference, "utf-8"))) {
  fail("artifact layout reference missing lifecycle guidance");
}
if (!/^## Layout Options$/m.test(readFileSync(layoutReference, "utf-8"))) {
  fail("artifact layout reference missing layout options");
}
if (!/^## Idea Placement$/m.test(readFileSync(layoutReference, "utf-8"))) {
  fail("artifact layout reference missing idea placement guidance");
}
if (!/^## Linking Rules$/m.test(readFileSync(layoutReference, "utf-8"))) {
  fail("artifact layout reference missing linking rules");
}
if (!/^type:\s*"\[Descriptive artifact type\]"$/m.test(readFileSync(frontmatterReference, "utf-8"))) {
  fail("frontmatter reference missing base type field");
}

const layoutMetadata = join(skillsDir, "design-repository-artifact-layout/agents/openai.yaml");
if (!existsSync(layoutMetadata)) fail("design-repository-artifact-layout missing agents/openai.yaml");
if (!readFileSync(layoutMetadata, "utf-8").includes("$design-repository-artifact-layout")) {
  fail("artifact layout metadata missing skill invocation");
}

// 8. Template types frontmatter check
const templateTypes = [
  ["vision", "Vision"],
  ["specify-quality-constraints", "Supplementary Specification"],
  ["design-rust-lifecycles", "Rust Lifecycle Design"],
  ["behavior-preserving-refactoring", "Refactoring Record"],
];

for (const [name, type] of templateTypes) {
  const files = [join(skillsDir, name, "SKILL.md")];
  const refDir = join(skillsDir, name, "references");
  if (existsSync(refDir) && statSync(refDir).isDirectory()) {
    for (const ref of readdirSync(refDir)) {
      if (ref.endsWith(".md")) {
        files.push(join(refDir, ref));
      }
    }
  }
  const typeRegex = new RegExp(`^type:\\s*"${type}"$`, "m");
  const found = files.some((f) => existsSync(f) && typeRegex.test(readFileSync(f, "utf-8")));
  if (!found) fail(`${name} template missing type: ${type}`);
}

// 9. Catalog & documentation content checks
if (!/^# Skill Catalog$/m.test(catalogContent)) fail("skill catalog missing title");
if (!/^# Source Catalog$/m.test(readFileSync(sourceCatalog, "utf-8"))) {
  fail("source catalog missing title");
}
const relGuideContent = readFileSync(relationshipGuide, "utf-8");
if (!/^@startuml sirius-skills-birds-eye$/m.test(relGuideContent)) {
  fail("relationship guide missing embedded overview PlantUML");
}
const plantumlCount = (relGuideContent.match(/^```plantuml$/gm) || []).length;
if (plantumlCount !== 4) {
  fail("relationship guide must retain four embedded PlantUML views");
}
if (!readFileSync(relationshipSvg, "utf-8").includes("<svg ")) {
  fail("relationship overview is not SVG");
}

const readmeContent = readFileSync(join(root, "README.md"), "utf-8");
if (!readmeContent.includes("catalog/skills.md")) {
  fail("README missing catalog/skills.md link");
}
if (!readmeContent.includes("catalog/sources.md")) {
  fail("README missing catalog/sources.md link");
}
for (const name of discovered) {
  if (!readmeContent.includes(`skills/${name}/SKILL.md`)) {
    fail(`README missing link to skills/${name}/SKILL.md`);
  }
}

// 10. Playbook-, model-, and host-path-agnostic coupling guardrails (zero legacy allowlist)
function collectMarkdownFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectMarkdownFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

const playbookRefPattern = /\b(PB-\d+|Playbook\s+\d+)\b/;
const modelRefPattern =
  /\b(gemini-[0-9a-z-]+|claude-(opus|sonnet|haiku)-[0-9a-z-]+|gpt-[0-9][0-9a-z.-]*)\b|config\/thinker/;
const personalHomePathPattern = /\/home\/(?!user\/)[a-zA-Z0-9._-]+\//;
const hostRunnerPattern = /\bgoldfish-runner\.ts\b/;

for (const name of discovered) {
  for (const mdFile of collectMarkdownFiles(join(skillsDir, name))) {
    const content = readFileSync(mdFile, "utf-8");
    if (name !== "tech-lead" && playbookRefPattern.test(content)) {
      fail(`playbook coupling forbidden outside skills/tech-lead/: ${mdFile}`);
    }
    if (modelRefPattern.test(content)) {
      fail(`hardcoded model or thinker config path forbidden in ${mdFile}`);
    }
    if (personalHomePathPattern.test(content)) {
      fail(`personal home path forbidden in ${mdFile}`);
    }
    if (name !== "tech-lead" && hostRunnerPattern.test(content)) {
      fail(`host runner path forbidden outside skills/tech-lead/: ${mdFile}`);
    }
  }
}

console.log(`Validated ${discovered.length} skills.`);
