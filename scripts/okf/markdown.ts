import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { parseFrontmatter } from "./frontmatter";
import {
  toPosixPath,
  toScalarString,
  type ArchitectureAdrLinkValidationOptions,
  type ConceptDocument,
  type ConformanceCounts,
  type ValidationIssue,
} from "./types";

const ARCHITECTURE_ADR_PATH_PATTERN = /\/decisions\/adr-[^/]+\.md$/i;
const RULE_ID_HEADERS = new Set(["rule", "id", "rule #", "rule id"]);

function isArchitectureDocument(doc: ConceptDocument, scopedArchitectureDir: boolean = false): boolean {
  const relPosix = toPosixPath(doc.relativePath);
  return (
    scopedArchitectureDir ||
    relPosix.startsWith("architecture/") ||
    relPosix.includes("/architecture/")
  );
}

function matchOpeningFence(line: string): { char: "`" | "~"; len: number } | null {
  const fenceMatch = line.match(/^[ ]{0,3}(`{3,}|~{3,})(.*)$/);
  if (!fenceMatch) return null;
  const marker = fenceMatch[1];
  const info = fenceMatch[2];
  if (marker[0] === "~" || !info.includes("`")) {
    return { char: marker[0] as "`" | "~", len: marker.length };
  }
  return null;
}

function isClosingFence(line: string, fenceChar: "`" | "~", fenceLen: number): boolean {
  const closeMatch = line.match(/^[ ]{0,3}(`+|~+)[ \t]*$/);
  return Boolean(closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen);
}

function stripFencedCodeBlocks(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const kept: string[] = [];
  let fenceChar: "`" | "~" | null = null;
  let fenceLen = 0;

  for (const line of lines) {
    if (fenceChar !== null) {
      if (isClosingFence(line, fenceChar, fenceLen)) {
        fenceChar = null;
        fenceLen = 0;
      }
      continue;
    }

    const opened = matchOpeningFence(line);
    if (opened) {
      fenceChar = opened.char;
      fenceLen = opened.len;
      continue;
    }

    kept.push(line);
  }

  return kept.join("\n");
}

function stripInlineCodeSpans(text: string): string {
  let result = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "`") {
      result += text[i];
      i += 1;
      continue;
    }

    let runLen = 0;
    while (i + runLen < text.length && text[i + runLen] === "`") {
      runLen += 1;
    }

    let j = i + runLen;
    let closeStart = -1;
    while (j < text.length) {
      if (
        (text[j] === "\n" && (text[j + 1] === "\n" || (text[j + 1] === "\r" && text[j + 2] === "\n"))) ||
        (text[j] === "\r" && text[j + 1] === "\n" && text[j + 2] === "\r" && text[j + 3] === "\n")
      ) {
        break;
      }
      if (text[j] === "`") {
        let closeLen = 0;
        while (j + closeLen < text.length && text[j + closeLen] === "`") {
          closeLen += 1;
        }
        if (closeLen === runLen) {
          closeStart = j;
          break;
        }
        j += closeLen;
        continue;
      }
      j += 1;
    }

    if (closeStart !== -1) {
      result += " ";
      i = closeStart + runLen;
    } else {
      result += text.slice(i, i + runLen);
      i += runLen;
    }
  }
  return result;
}

function extractMarkdownLinkTargets(body: string): string[] {
  const stripped = stripInlineCodeSpans(stripFencedCodeBlocks(body));
  const targets: string[] = [];
  const linkPattern = /\[(?:[^\[\]\\]|\\.)*\]\(([^)\r\n]+)\)/g;
  let match: RegExpExecArray | null;

  while ((match = linkPattern.exec(stripped)) !== null) {
    const rawInner = match[1].trim();
    if (!rawInner) continue;
    if (rawInner.startsWith("<")) {
      const endAngle = rawInner.indexOf(">");
      if (endAngle > 1) {
        targets.push(rawInner.slice(1, endAngle).trim());
      }
      continue;
    }
    const withoutTitle = rawInner.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, "").trim();
    if (withoutTitle) {
      targets.push(withoutTitle);
    }
  }

  return targets;
}

function safeDecodeUriComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function resolveDiskAdrStatus(
  resolvedPosix: string,
  cache: Map<string, { exists: boolean; status: string }>
): { exists: boolean; status: string } {
  const cached = cache.get(resolvedPosix);
  if (cached) {
    return cached;
  }
  try {
    if (!existsSync(resolvedPosix) || !statSync(resolvedPosix).isFile()) {
      const missing = { exists: false, status: "" };
      cache.set(resolvedPosix, missing);
      return missing;
    }
    const rawContent = readFileSync(resolvedPosix, "utf-8");
    const { frontmatter } = parseFrontmatter(rawContent);
    const rawStatus = frontmatter ? toScalarString(frontmatter.status) : "";
    const entry = { exists: true, status: rawStatus ? rawStatus.toLowerCase() : "" };
    cache.set(resolvedPosix, entry);
    return entry;
  } catch {
    const unreadable = { exists: false, status: "" };
    cache.set(resolvedPosix, unreadable);
    return unreadable;
  }
}

function resolveTargetAdrStatus(
  resolvedPosix: string,
  conceptByCanonicalPath: ReadonlyMap<string, ConceptDocument>,
  diskStatusCache: Map<string, { exists: boolean; status: string }>
): { exists: boolean; status: string } {
  const targetConcept = conceptByCanonicalPath.get(resolvedPosix);
  if (targetConcept) {
    const rawStatus = toScalarString(targetConcept.frontmatter.status);
    return { exists: true, status: rawStatus ? rawStatus.toLowerCase() : "" };
  }
  return resolveDiskAdrStatus(resolvedPosix, diskStatusCache);
}

/**
 * Validates that Markdown links from `docs/architecture/` documents to `docs/decisions/adr-*.md`
 * resolve to existing ADRs whose normalized lifecycle status is `accepted`.
 */
export function validateArchitectureAdrLinks(
  concepts: readonly ConceptDocument[],
  options?: ArchitectureAdrLinkValidationOptions
): ValidationIssue[] {
  const scopedArchitectureDir = options?.scopedArchitectureDir === true;
  const conceptByCanonicalPath = new Map<string, ConceptDocument>();
  for (const concept of concepts) {
    conceptByCanonicalPath.set(toPosixPath(resolve(concept.filePath)), concept);
  }

  const diskStatusCache = new Map<string, { exists: boolean; status: string }>();
  const issues: ValidationIssue[] = [];

  for (const doc of concepts) {
    if (!isArchitectureDocument(doc, scopedArchitectureDir)) {
      continue;
    }

    const docDir = dirname(doc.filePath);
    for (const rawTarget of extractMarkdownLinkTargets(doc.body)) {
      if (/^(?:https?:\/\/|mailto:)/i.test(rawTarget) || rawTarget.startsWith("#")) {
        continue;
      }

      const pathPart = rawTarget.replace(/#.*$/, "").replace(/\?.*$/, "").trim();
      if (!pathPart) {
        continue;
      }

      const decodedPath = safeDecodeUriComponent(pathPart);
      const resolvedPosix = toPosixPath(resolve(docDir, decodedPath));
      if (!ARCHITECTURE_ADR_PATH_PATTERN.test(resolvedPosix)) {
        continue;
      }

      const targetStatus = resolveTargetAdrStatus(
        resolvedPosix,
        conceptByCanonicalPath,
        diskStatusCache
      );
      if (!targetStatus.exists) {
        issues.push({
          filePath: doc.filePath,
          field: "adr_link",
          severity: "error",
          message: `Broken ADR link '${rawTarget}': file not found`,
        });
      } else if (targetStatus.status !== "accepted") {
        issues.push({
          filePath: doc.filePath,
          field: "adr_link",
          severity: "error",
          message: `Invalid ADR link '${rawTarget}': target status is '${targetStatus.status || "missing"}' (only 'accepted' ADRs may be linked from docs/architecture/)`,
        });
      }
    }
  }

  return issues;
}

function stripNonTableBlocks(markdownBody: string): string[] {
  const rawLines = markdownBody.split(/\r?\n/);
  const cleanedLines: string[] = [];
  let fenceChar: "`" | "~" | null = null;
  let fenceLen = 0;
  let inComment = false;

  for (const rawLine of rawLines) {
    if (fenceChar !== null) {
      if (isClosingFence(rawLine, fenceChar, fenceLen)) {
        fenceChar = null;
        fenceLen = 0;
      }
      continue;
    }

    let line = rawLine;
    if (inComment) {
      const endIdx = line.indexOf("-->");
      if (endIdx === -1) {
        continue;
      }
      line = line.slice(endIdx + 3);
      inComment = false;
    }

    const opened = matchOpeningFence(line);
    if (opened) {
      fenceChar = opened.char;
      fenceLen = opened.len;
      continue;
    }

    if (/^(?: {4}|\t)/.test(line)) {
      continue;
    }

    while (true) {
      const startIdx = line.indexOf("<!--");
      if (startIdx === -1) break;
      const endIdx = line.indexOf("-->", startIdx + 4);
      if (endIdx === -1) {
        line = line.slice(0, startIdx);
        inComment = true;
        break;
      }
      line = line.slice(0, startIdx) + line.slice(endIdx + 3);
    }

    cleanedLines.push(line);
  }

  return cleanedLines;
}

function splitGfmTableRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const cells: string[] = [];
  let current = "";
  let hasUnescapedPipe = false;
  let endedWithUnescapedPipe = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "\\" && i + 1 < trimmed.length) {
      const next = trimmed[i + 1];
      if (next === "|" || next === "\\") {
        current += next;
        i += 1;
        endedWithUnescapedPipe = false;
        continue;
      }
    }
    if (ch === "|") {
      hasUnescapedPipe = true;
      cells.push(current);
      current = "";
      endedWithUnescapedPipe = true;
      continue;
    }
    current += ch;
    endedWithUnescapedPipe = false;
  }

  if (!hasUnescapedPipe) {
    return null;
  }

  cells.push(current);
  if (trimmed.startsWith("|")) {
    cells.shift();
  }
  if (endedWithUnescapedPipe) {
    cells.pop();
  }

  return cells.map((cell) => cell.trim());
}

function stripCellMarkers(raw: string): string {
  let value = raw.trim();
  let previous: string;
  do {
    previous = value;
    if (value.startsWith("**") && value.endsWith("**") && value.length >= 4) {
      value = value.slice(2, -2).trim();
    } else if (value.startsWith("`") && value.endsWith("`") && value.length >= 2) {
      value = value.slice(1, -1).trim();
    }
  } while (value !== previous);
  return value;
}

function isGfmSeparatorRow(cells: string[], expectedLength: number): boolean {
  if (cells.length !== expectedLength || cells.length === 0) {
    return false;
  }
  return cells.every((cell) => /^:?-{1,}:?$/.test(cell));
}

function matchConformanceStatus(rawStatus: string): keyof ConformanceCounts | null {
  const normalized = stripCellMarkers(rawStatus).replace(/\s+/g, " ").toLowerCase();
  switch (normalized) {
    case "conforms":
      return "conforms";
    case "partial":
      return "partial";
    case "gap":
      return "gap";
    case "not verified":
      return "notVerified";
    default:
      return null;
  }
}

/**
 * Parses ADR-004 conformance status counts from a verification document's Markdown body,
 * ignoring fenced/indented code blocks, HTML comments, and non-conformance tables,
 * and deduplicating unique normalized rule IDs across the document.
 */
export function parseConformanceCounts(markdownBody: string): ConformanceCounts {
  const counts: ConformanceCounts = {
    conforms: 0,
    partial: 0,
    gap: 0,
    notVerified: 0,
  };
  const seenRuleIds = new Set<string>();
  const lines = stripNonTableBlocks(markdownBody);

  let i = 0;
  while (i + 1 < lines.length) {
    const headerCells = splitGfmTableRow(lines[i]);
    if (!headerCells) {
      i += 1;
      continue;
    }

    const sepCells = splitGfmTableRow(lines[i + 1]);
    if (!sepCells || !isGfmSeparatorRow(sepCells, headerCells.length)) {
      i += 1;
      continue;
    }

    const normalizedHeaders = headerCells.map((h) => stripCellMarkers(h).toLowerCase());
    const statusColIdx = normalizedHeaders.findIndex((h) => h === "status");
    const ruleColIdx = normalizedHeaders.findIndex((h) => RULE_ID_HEADERS.has(h));

    i += 2;
    if (statusColIdx === -1 || ruleColIdx === -1) {
      continue;
    }

    while (i < lines.length) {
      const rowLine = lines[i];
      if (!rowLine.trim()) break;
      const rowCells = splitGfmTableRow(rowLine);
      if (!rowCells) break;

      const rawRuleId = stripCellMarkers(rowCells[ruleColIdx] ?? "");
      const normalizedRuleId = rawRuleId.replace(/\s+/g, " ").trim().toLowerCase();
      const matchedStatus = matchConformanceStatus(rowCells[statusColIdx] ?? "");

      if (normalizedRuleId && matchedStatus && !seenRuleIds.has(normalizedRuleId)) {
        seenRuleIds.add(normalizedRuleId);
        counts[matchedStatus] += 1;
      }
      i += 1;
    }
  }

  return counts;
}
