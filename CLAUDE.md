# Project: FuGoethe — Failory-style Startup Catalog

## Goal
Programmatic SEO catalog of failed startups and tech stories, visually and structurally inspired by failory.com (editorial, magazine-like, clean typography, dark/light mode).
100% static output deployed to GitHub Pages at https://fugoethe.github.io/

## Stack (actual)
- Astro 7.5.x, TypeScript, Tailwind CSS v4 via @tailwindcss/vite
- Content Collections (glob loader), Zod schemas
- Pagefind for static search
- Package manager: pnpm (prefer pnpm; don't mix lockfiles)
- Node 24 in CI

## Starting point
Forked from satnaing/astro-paper v7.2.1.
Site config: `astro-paper.config.ts` (NOT src/config.ts — that only applies defaults).
Deploy workflow: `.github/workflows/deploy.yml` (GitHub Actions Pages).
CI workflow: `.github/workflows/ci.yml`.

## Target architecture
- Keep AstroPaper layout, typography, light/dark mode, SEO/OG image infrastructure.
- Replace blog `posts` model progressively with catalog:
  - `startups` collection: name, slug, category, year, status/failure_reason, summary, description, website, founded, closed, featured
  - `categories` collection: title, slug, description
- Programmatic templates:
  - `src/pages/startups/[slug].astro` — one page per startup (JSON-LD Article)
  - `src/pages/categories/[slug].astro` — category listing (JSON-LD CollectionPage)
- Landing page (`src/pages/index.astro`) — editorial showcase: featured startups, latest additions, category links.
- Raw data in `src/data/*.csv`, import script `scripts/import-data.ts` -> markdown/MDX entries in content collections.
- Internal linking: startup <-> category <-> related startups. Breadcrumbs.

## Conventions
- Slugs: kebab-case, lowercase ASCII
- Tailwind v4 utilities/CSS variables only — do not create legacy tailwind.config.js unless required
- No client-side JS/frameworks unless explicitly requested
- Every page: unique title, meta description, canonical, OG tags, JSON-LD
- Update `astro-paper.config.ts` for site-wide metadata; do not hardcode site URL

## Commands
- `pnpm run dev`
- `pnpm run build` (must pass before commit)
- `pnpm run lint`
- `pnpm run format:check`

## Do NOT
- Modify `.github/workflows/deploy.yml` without confirmation
- Add React/Vue/Svelte/Next/Nuxt
- Change Astro output from static
- Delete existing content or configs without confirming first