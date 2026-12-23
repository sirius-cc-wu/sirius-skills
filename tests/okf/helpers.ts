import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ConceptDocument } from "../../scripts/okf";

export const REPO_ROOT = join(import.meta.dir, "..", "..");
export const OKF_SCRIPT = join(REPO_ROOT, "scripts", "okf.ts");

export function runOkfCli(args: string[]): { exitCode: number; stdout: string; stderr: string } {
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

export function sha256(text: string): string {
  return createHash("sha256").update(text, "utf-8").digest("hex");
}

export function collectFilesRecursive(dir: string, base: string = dir): string[] {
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

export function makeConcept(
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

export interface MarkdownDocSpec {
  relPath: string;
  status?: string;
  type?: string;
  body?: string;
}

export async function withTempDocs(run: (docsDir: string) => Promise<void> | void): Promise<void> {
  const baseTmp = mkdtempSync(join(tmpdir(), "okf-adr-links-"));
  const docsDir = join(baseTmp, "docs");
  mkdirSync(docsDir, { recursive: true });
  try {
    await run(docsDir);
  } finally {
    rmSync(baseTmp, { recursive: true, force: true });
  }
}

export function writeMarkdownDoc(docsDir: string, spec: MarkdownDocSpec): string {
  const fullPath = join(docsDir, spec.relPath);
  mkdirSync(join(fullPath, ".."), { recursive: true });
  const frontmatterLines = [
    "---",
    `type: "${spec.type ?? "Architecture"}"`,
    `title: "${spec.relPath}"`,
    `description: "Fixture doc"`,
    ...(spec.status !== undefined ? [`status: "${spec.status}"`] : []),
    'verified: { by: "human:sirius", at: "2026-12-21" }',
    "---",
  ];
  writeFileSync(fullPath, `${frontmatterLines.join("\n")}\n${spec.body ?? ""}\n`, "utf-8");
  return fullPath;
}
