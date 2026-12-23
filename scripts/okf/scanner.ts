import type { Dirent } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { basename, dirname, join, resolve } from "node:path";
import { parseFrontmatter } from "./frontmatter";
import {
  STAGE_CONFIGS,
  compareDeterministic,
  toPosixRelative,
  type ConceptDocument,
} from "./types";

/**
 * Scans a directory recursively for markdown concept documents (skipping README.md and index.md)
 * in deterministic POSIX relative-path order.
 */
export async function scanConcepts(dirPath: string): Promise<ConceptDocument[]> {
  const documents: ConceptDocument[] = [];

  async function walk(currentDir: string): Promise<void> {
    let entries: Dirent[];
    try {
      entries = await readdir(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    entries.sort((a: Dirent, b: Dirent): number => compareDeterministic(a.name, b.name));

    for (const entry of entries) {
      const fullPath = join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        await walk(fullPath);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        const lower = entry.name.toLowerCase();
        if (lower === "readme.md" || lower === "index.md") continue;

        const rawContent = await readFile(fullPath, "utf-8");
        const { frontmatter, body } = parseFrontmatter(rawContent);
        if (frontmatter) {
          documents.push({
            filePath: fullPath,
            relativePath: toPosixRelative(dirPath, fullPath),
            frontmatter,
            rawContent,
            body,
          });
        }
      }
    }
  }

  await walk(dirPath);
  documents.sort((a: ConceptDocument, b: ConceptDocument): number =>
    compareDeterministic(a.relativePath, b.relativePath)
  );
  return documents;
}

/**
 * Formats a display-friendly bundle name from raw repository/directory name.
 */
export function formatBundleName(raw: string): string {
  if (!raw || raw === ".") return "Knowledge Bundle";
    if (raw.toLowerCase() === "thinker") return "Thinker";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/**
 * Resolves the canonical knowledge bundle name, using `git rev-parse --git-common-dir`
 * when inspecting a `docs` directory inside a linked git worktree so worktree paths
 * resolve to the main repository name (e.g. "Thinker") instead of the branch dir.
 */
export function resolveBundleName(targetDir: string, bundleOverride?: string | null): string {
  if (bundleOverride && bundleOverride.trim()) {
    return bundleOverride.trim();
  }

  const resolvedTarget = resolve(targetDir);
  const parentDir = dirname(resolvedTarget);

  if (basename(resolvedTarget) === "docs") {
    const gitRes = spawnSync("git", ["-C", parentDir, "rev-parse", "--git-common-dir"], {
      encoding: "utf-8",
    });
    if (gitRes.status === 0 && gitRes.stdout) {
      const gitCommonDir = gitRes.stdout.trim();
      if (gitCommonDir) {
        const resolvedCommonDir = resolve(parentDir, gitCommonDir);
        if (basename(resolvedCommonDir) === ".git") {
          return formatBundleName(basename(dirname(resolvedCommonDir)));
        }
      }
    }
    return formatBundleName(basename(parentDir));
  }

  return formatBundleName(basename(resolvedTarget));
}

export async function detectExistingStageDirs(targetDir: string): Promise<string[]> {
  const existingStageDirs: string[] = [];
  for (const stage of STAGE_CONFIGS) {
    const fullStageDir = join(targetDir, stage.dir);
    try {
      if ((await stat(fullStageDir)).isDirectory()) {
        existingStageDirs.push(stage.dir);
      }
    } catch {
      continue;
    }
  }
  return existingStageDirs;
}
