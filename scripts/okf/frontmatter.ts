import {
  ACTOR_PATTERN,
  ALLOWED_STATUSES,
  ISO_DATE_PATTERN,
  normalizeStatus,
  toScalarString,
  toStringList,
  type OkfFrontmatter,
  type TrustTier,
  type ValidationIssue,
} from "./types";

/**
 * Extracts frontmatter and body from markdown content.
 */
export function parseFrontmatter(rawContent: string): { frontmatter: OkfFrontmatter | null; body: string } {
  const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { frontmatter: null, body: rawContent };
  }

  try {
    const parsed = Bun.YAML.parse(match[1]);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { frontmatter: null, body: rawContent };
    }
    return { frontmatter: parsed as OkfFrontmatter, body: match[2] };
  } catch {
    return { frontmatter: null, body: rawContent };
  }
}

/**
 * Validates an actor string adhering to OKF v0.2 conventions:
 * - human:<id>
 * - <producer>/<model>
 * - process:<id>
 */
export function isValidActor(actor: string): boolean {
  if (typeof actor !== "string" || !actor.trim()) return false;
  return ACTOR_PATTERN.test(actor.trim());
}

/**
 * Computes the trust tier of an OKF concept document.
 */
export function getTrustTier(frontmatter: OkfFrontmatter): TrustTier {
  const status = normalizeStatus(frontmatter.status);
  if (!frontmatter.verified || status === "draft") {
    return "unverified";
  }

  const verifications = Array.isArray(frontmatter.verified)
    ? frontmatter.verified
    : [frontmatter.verified];

  if (verifications.length === 0) {
    return "unverified";
  }

  let hasValidVerifier = false;

  for (const v of verifications) {
    if (v && typeof v === "object" && "by" in v) {
      const by = toScalarString((v as { by?: unknown }).by);
      if (isValidActor(by)) {
        if (by.startsWith("human:")) {
          return "human-reviewed";
        }
        hasValidVerifier = true;
      }
    }
  }

  return hasValidVerifier ? "machine-confirmed" : "unverified";
}

function deduplicateIds(value: unknown): string[] {
  const unique = new Map<string, string>();
  for (const id of toStringList(value)) {
    const key = id.toLowerCase();
    if (!unique.has(key)) {
      unique.set(key, id);
    }
  }
  return Array.from(unique.values());
}

/**
 * Validates a single concept document against OKF v0.2 invariants.
 */
export function validateConcept(filePath: string, frontmatter: OkfFrontmatter | null): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!frontmatter) {
    issues.push({
      filePath,
      field: "frontmatter",
      message: "Missing or unparseable YAML frontmatter",
      severity: "error",
    });
    return issues;
  }

  if (!frontmatter.type || typeof frontmatter.type !== "string" || !frontmatter.type.trim()) {
    issues.push({
      filePath,
      field: "type",
      message: "Missing required frontmatter field 'type'",
      severity: "error",
    });
  }

  const rawStatus = toScalarString(frontmatter.status);
  const normalizedStatus = normalizeStatus(frontmatter.status);
  if (!rawStatus) {
    issues.push({
      filePath,
      field: "status",
      message: "Missing required frontmatter field 'status'",
      severity: "error",
    });
  } else if (!ALLOWED_STATUSES.has(normalizedStatus)) {
    issues.push({
      filePath,
      field: "status",
      message: `Invalid status '${rawStatus}'. Must be one of: ${Array.from(ALLOWED_STATUSES).join(", ")}`,
      severity: "error",
    });
  }

  if (!frontmatter.title || typeof frontmatter.title !== "string" || !frontmatter.title.trim()) {
    issues.push({
      filePath,
      field: "title",
      message: "Missing recommended frontmatter field 'title'",
      severity: "warning",
    });
  }

  if (!frontmatter.description || typeof frontmatter.description !== "string" || !frontmatter.description.trim()) {
    issues.push({
      filePath,
      field: "description",
      message: "Missing recommended frontmatter field 'description' (needed for progressive disclosure via okf ls)",
      severity: "warning",
    });
  }

  const dateVal = toScalarString(frontmatter.date);
  if (dateVal && !ISO_DATE_PATTERN.test(dateVal)) {
    issues.push({
      filePath,
      field: "date",
      message: `Invalid date format '${dateVal}'. Must be ISO-8601 (YYYY-MM-DD or full timestamp)`,
      severity: "error",
    });
  }

  const staleAfterVal = toScalarString(frontmatter.stale_after);
  if (staleAfterVal && !ISO_DATE_PATTERN.test(staleAfterVal)) {
    issues.push({
      filePath,
      field: "stale_after",
      message: `Invalid stale_after format '${staleAfterVal}'. Must be ISO-8601`,
      severity: "error",
    });
  }

  if (frontmatter.generated) {
    if (typeof frontmatter.generated !== "object") {
      issues.push({
        filePath,
        field: "generated",
        message: "'generated' must be an object with 'by' and optional 'at'",
        severity: "error",
      });
    } else {
      const genBy = toScalarString((frontmatter.generated as { by?: unknown }).by);
      if (!genBy || !isValidActor(genBy)) {
        issues.push({
          filePath,
          field: "generated.by",
          message: `Invalid actor format '${genBy}'. Expected human:<id>, <producer>/<model>, or process:<id>`,
          severity: "error",
        });
      }
      const genAt = toScalarString((frontmatter.generated as { at?: unknown }).at);
      if (genAt && !ISO_DATE_PATTERN.test(genAt)) {
        issues.push({
          filePath,
          field: "generated.at",
          message: `Invalid timestamp '${genAt}' in generated.at`,
          severity: "error",
        });
      }
    }
  }

  if (frontmatter.verified) {
    const list = Array.isArray(frontmatter.verified) ? frontmatter.verified : [frontmatter.verified];
    for (const v of list) {
      if (typeof v !== "object" || v === null) {
        issues.push({
          filePath,
          field: "verified",
          message: "Verification entry must be an object with 'by' and optional 'at'",
          severity: "error",
        });
      } else {
        const verBy = toScalarString((v as { by?: unknown }).by);
        if (!verBy || !isValidActor(verBy)) {
          issues.push({
            filePath,
            field: "verified.by",
            message: `Invalid actor format '${verBy}'. Expected human:<id>, <producer>/<model>, or process:<id>`,
            severity: "error",
          });
        }
        const verAt = toScalarString((v as { at?: unknown }).at);
        if (verAt && !ISO_DATE_PATTERN.test(verAt)) {
          issues.push({
            filePath,
            field: "verified.at",
            message: `Invalid timestamp '${verAt}' in verified.at`,
            severity: "error",
          });
        }
      }
    }
  }

  if (
    rawStatus !== "" &&
    (normalizedStatus === "superseded" || normalizedStatus === "deprecated") &&
    !toScalarString(frontmatter.superseded_by)
  ) {
    issues.push({
      filePath,
      field: "superseded_by",
      message: `Document has status '${normalizedStatus}' but does not specify 'superseded_by'`,
      severity: "warning",
    });
  }

  if (normalizedStatus !== "superseded" && normalizedStatus !== "deprecated") {
    for (const field of ["amends", "amended_by"] as const) {
      const ids = deduplicateIds(frontmatter[field]);
      if (ids.length > 0) {
        issues.push({
          filePath,
          field,
          message: `Document uses retired '${field}' field (${ids.join(", ")}); use pure supersession (status: 'superseded', superseded_by: '<ADR-ID>') on the replaced ADR instead`,
          severity: "warning",
        });
      }
    }
  }

  return issues;
}
