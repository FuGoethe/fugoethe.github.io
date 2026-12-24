import fs from "fs";
import path from "path";

const RAW_DIR = path.join(process.cwd(), "raw", "failory");
const OUT_FILE = path.join(RAW_DIR, "failory-inventory.json");

function listFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".DS_Store") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full));
    } else if (entry.name.endsWith(".md") || entry.name.endsWith(".json")) {
      results.push(full);
    }
  }
  return results.sort();
}

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return { data: {}, body: content };
  const data = {};
  for (const line of match[1].split("\n")) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    let val = line.slice(colonIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    data[key] = val;
  }
  return { data, body: content.slice(match[0].length) };
}

function extractSummary(body, maxChars = 300) {
  const lines = body
    .split("\n")
    .filter(l => l.trim() && !l.startsWith("#") && !l.startsWith("!"));
  const text = lines.slice(0, 5).join(" ").replace(/\s+/g, " ").trim();
  return text.length > maxChars ? text.slice(0, maxChars).trim() + "…" : text;
}

function extractImageUrls(body) {
  const urls = [];
  const re = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    urls.push(m[2]);
  }
  return urls;
}

function determineType(url, fileName) {
  const u = (url || "").toLowerCase();
  if (u.includes("/cemetery/")) return "cemetery";
  if (u.includes("/startups/")) return "category";
  if (u.includes("/interview/")) return "interview";
  if (u.includes("/vc-firm/")) return "vc-firm";
  if (u.includes("/pitch-deck/")) return "pitch-deck";
  if (u.includes("/blog/")) return "blog";
  const fn = fileName.toLowerCase();
  if (fn.includes("_cemetery_")) return "cemetery";
  if (fn.includes("_startups_")) return "category";
  if (fn.includes("_interview_")) return "interview";
  if (fn.includes("_vc-firm_")) return "vc-firm";
  if (fn.includes("_pitch-deck_")) return "pitch-deck";
  return "other";
}

function extractSlug(url) {
  const m = url.match(/failory\.com\/(?:cemetery|startups|interview|blog)\/([^/?#]+)/);
  return m ? m[1] : null;
}

function main() {
  const files = listFiles(RAW_DIR);
  const inventory = {
    generatedAt: new Date().toISOString(),
    totalFiles: files.length,
    byType: {},
    startups: [],
    categories: [],
    files: [],
  };

  for (const file of files) {
    const content = fs.readFileSync(file, "utf-8");
    const { data, body } = parseFrontmatter(content);
    const url = data.url || "";
    const type = determineType(url, path.basename(file));
    const slug = extractSlug(url) || path.basename(file, path.extname(file));

    inventory.byType[type] = (inventory.byType[type] || 0) + 1;

    inventory.files.push({
      file: path.basename(file),
      type,
      url,
      title: data.title || "",
      slug,
    });

    if (type === "cemetery") {
      inventory.startups.push({
        name: data.title || "",
        slug: slug || "",
        category: data.category || "",
        year: data.year || "",
        closed: data.closed || "",
        summary: extractSummary(body),
        source_url: url,
        image_urls: extractImageUrls(body),
      });
    } else if (type === "category") {
      inventory.categories.push({
        title: data.title || "",
        slug: slug || "",
        source_url: url,
        file: path.basename(file),
      });
    }
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify(inventory, null, 2));

  console.log(`Inventory: ${inventory.totalFiles} files`);
  console.log("By type:");
  for (const [type, count] of Object.entries(inventory.byType).sort(([, a], [, b]) => b - a)) {
    console.log(`  ${type}: ${count}`);
  }
  console.log(`Startups (cemetery): ${inventory.startups.length}`);
  console.log(`Categories: ${inventory.categories.length}`);
  console.log(`Saved to: ${OUT_FILE}`);
}

main();
