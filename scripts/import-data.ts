import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join, basename, extname } from "node:path";
import kebabCase from "lodash.kebabcase";

const CONTENT_DIR = join(process.cwd(), "src", "content");
const DATA_DIR = join(process.cwd(), "src", "data");
const STARTUPS_DIR = join(CONTENT_DIR, "startups");
const CATEGORIES_DIR = join(CONTENT_DIR, "categories");

/** Minimal CSV parser: handles quoted fields with embedded commas/newlines. */
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          inQuotes = false;
          i++;
        }
      } else {
        field += ch;
        i++;
      }
    } else if (ch === '"') {
      inQuotes = true;
      i++;
    } else if (ch === ",") {
      row.push(field);
      field = "";
      i++;
    } else if (ch === "\r") {
      i++; // skip \r, handle \n or \r\n below
    } else if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
      i++;
    } else {
      field += ch;
      i++;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function toDateStr(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (isNaN(d.getTime())) return undefined;
  return d.toISOString().slice(0, 10);
}

function escapeYamlScalar(value: string): string {
  // If the value contains characters that need quoting in YAML, wrap in double quotes
  // and escape any double quotes and backslashes inside.
  if (/[:\n\r\{\}\[\]&*!|>'"%@`]/.test(value) || value.startsWith("- ")) {
    return '"' + value.replace(/\\/g, "\\\\").replace(/"/g, '\\"') + '"';
  }
  return value;
}

function yamlString(value: string | undefined): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return escapeYamlScalar(String(value));
}

function yamlArray(values: string[] | undefined): string | undefined {
  if (!values || values.length === 0) return undefined;
  const items = values.map(v => `  - ${escapeYamlScalar(v.trim())}`).join("\n");
  return items;
}

function writeFrontmatterFile(
  dir: string,
  slug: string,
  frontmatter: Record<string, unknown>,
  body: string
): void {
  mkdirSync(dir, { recursive: true });
  const lines: string[] = ["---"];
  for (const [key, val] of Object.entries(frontmatter)) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      lines.push(`${key}:`);
      lines.push(yamlArray(val as string[]) || "");
    } else if (typeof val === "boolean") {
      lines.push(`${key}: ${val}`);
    } else if (typeof val === "number") {
      lines.push(`${key}: ${val}`);
    } else {
      const s = yamlString(String(val));
      if (s !== undefined) lines.push(`${key}: ${s}`);
    }
  }
  lines.push("---");
  lines.push("");
  lines.push(body.trim());
  lines.push("");
  writeFileSync(join(dir, `${slug}.md`), lines.join("\n") + "\n");
}

function importCategories(): { imported: number; skipped: string[] } {
  const path = join(DATA_DIR, "categories.csv");
  if (!existsSync(path)) {
    return { imported: 0, skipped: [] };
  }

  const text = readFileSync(path, "utf8");
  const rows = parseCSV(text);
  if (rows.length < 2) return { imported: 0, skipped: [] };

  const header = rows[0];
  const titleIdx = header.indexOf("title");
  const slugIdx = header.indexOf("slug");
  const descIdx = header.indexOf("description");

  let imported = 0;
  const skipped: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every(c => !c || !c.trim())) continue;

    const title = row[titleIdx]?.trim();
    if (!title) {
      skipped.push(`row ${r + 1}: missing title`);
      continue;
    }

    const slug = (row[slugIdx]?.trim() || kebabCase(title));
    const description = row[descIdx]?.trim();

    const frontmatter: Record<string, unknown> = {
      title,
      description: yamlString(description),
    };

    const body = `# ${title}\n\n${description || ""}`;

    writeFrontmatterFile(CATEGORIES_DIR, slug, frontmatter, body);
    imported++;
  }

  return { imported, skipped };
}

function importStartups(): { imported: number; skipped: string[] } {
  const path = join(DATA_DIR, "startups.csv");
  if (!existsSync(path)) {
    return { imported: 0, skipped: [] };
  }

  const text = readFileSync(path, "utf8");
  const rows = parseCSV(text);
  if (rows.length < 2) return { imported: 0, skipped: [] };

  const header = rows[0];
  const idx = (name: string) => header.indexOf(name);

  const nameIdx = idx("name");
  const slugIdx = idx("slug");
  const categoryIdx = idx("category");
  const yearIdx = idx("year");
  const statusIdx = idx("status");
  const failureReasonIdx = idx("failure_reason");
  const summaryIdx = idx("summary");
  const descriptionIdx = idx("description");
  const websiteIdx = idx("website");
  const foundedIdx = idx("founded");
  const closedIdx = idx("closed");
  const featuredIdx = idx("featured");

  const validStatuses = new Set(["failed", "acquired", "pivoted", "dormant", "unknown"]);

  let imported = 0;
  const skipped: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every(c => !c || !c.trim())) continue;

    const name = row[nameIdx]?.trim();
    if (!name) {
      skipped.push(`row ${r + 1}: missing name`);
      continue;
    }

    const slug = (row[slugIdx]?.trim() || kebabCase(name));
    const category = row[categoryIdx]?.trim(); // referenced by slug
    const yearStr = row[yearIdx]?.trim();
    const status = row[statusIdx]?.trim() || "failed";
    const failureReason = row[failureReasonIdx]?.trim();
    const summary = row[summaryIdx]?.trim();
    const description = row[descriptionIdx]?.trim();
    const website = row[websiteIdx]?.trim();
    const founded = toDateStr(row[foundedIdx]?.trim());
    const closed = toDateStr(row[closedIdx]?.trim());
    const featured = row[featuredIdx]?.trim().toLowerCase() === "true";

    if (!summary) {
      skipped.push(`row ${r + 1} (${name}): missing summary`);
      continue;
    }
    if (!validStatuses.has(status)) {
      skipped.push(`row ${r + 1} (${name}): invalid status "${status}"`);
      continue;
    }
    const year = yearStr ? parseInt(yearStr, 10) : new Date().getFullYear();
    if (isNaN(year) || year < 1900 || year > new Date().getFullYear()) {
      skipped.push(`row ${r + 1} (${name}): invalid year "${yearStr}"`);
      continue;
    }

    const frontmatter: Record<string, unknown> = {
      name,
      category: yamlString(category),
      year,
      status,
      summary: yamlString(summary),
      description: yamlString(description),
      website: yamlString(website),
      founded,
      closed,
      featured,
    };

    const failureReasons = failureReason
      ? failureReason.split(";").map(s => s.trim()).filter(Boolean)
      : [];
    if (failureReasons.length > 0) {
      frontmatter["failureReason"] = failureReasons;
    }

    const body = `# ${name}\n\n${description || ""}`;

    writeFrontmatterFile(STARTUPS_DIR, slug, frontmatter, body);
    imported++;
  }

  return { imported, skipped };
}

function main(): void {
  if (!existsSync(DATA_DIR)) {
    process.stdout.write(`No ${DATA_DIR} directory — nothing to import. Create src/data/startups.csv and/or src/data/categories.csv first.\n`);
    process.exit(0);
  }

  const { imported: catsImported, skipped: catsSkipped } = importCategories();
  const { imported: startupsImported, skipped: startupsSkipped } = importStartups();

  const lines: string[] = [];
  lines.push("Import complete:");
  lines.push(`  categories: ${catsImported} imported${catsSkipped.length ? `, ${catsSkipped.length} skipped` : ""}`);
  catsSkipped.forEach(s => lines.push(`    - ${s}`));
  lines.push(`  startups:   ${startupsImported} imported${startupsSkipped.length ? `, ${startupsSkipped.length} skipped` : ""}`);
  startupsSkipped.forEach(s => lines.push(`    - ${s}`));
  process.stdout.write(lines.join("\n") + "\n");
}

main();
