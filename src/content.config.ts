import { defineCollection, reference } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";
import config from "@/config";

export const BLOG_PATH = "src/content/posts";

const posts = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: `./${BLOG_PATH}` }),
  schema: ({ image }) =>
    z.object({
      author: z.string().default(config.site.author),
      pubDatetime: z.date(),
      modDatetime: z.date().optional().nullable(),
      title: z.string(),
      featured: z.boolean().optional(),
      draft: z.boolean().optional(),
      tags: z.array(z.string()).default(["others"]),
      ogImage: image().or(z.string()).optional(),
      description: z.string(),
      canonicalURL: z.string().optional(),
      hideEditPost: z.boolean().optional(),
      hideToc: z.boolean().optional(),
      // An empty value means "not set", so the site timezone applies.
      timezone: z
        .string()
        .optional()
        .transform(tz => tz || undefined),
    }),
});

const pages = defineCollection({
  loader: glob({ pattern: "**/[^_]*.{md,mdx}", base: "./src/content/pages" }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    ogImage: z.string().optional(),
    canonicalURL: z.string().optional(),
  }),
});

const startups = defineCollection({
  loader: glob({
    pattern: "**/[^_]*.{md,mdx}",
    base: "./src/content/startups",
  }),
  schema: ({ image }) =>
    z.object({
      name: z.string().min(1),
      category: reference("categories"),
      year: z.number().int().min(1900).max(new Date().getFullYear()),
      status: z
        .enum(["failed", "acquired", "pivoted", "dormant", "unknown"])
        .default("failed"),
      failureReason: z.array(z.string()).optional(),
      summary: z.string().min(1),
      description: z.string().optional(),
      website: z.string().url().optional().nullable(),
      founded: z.coerce.date().optional().nullable(),
      closed: z.coerce.date().optional().nullable(),
      featured: z.boolean().default(false),
      ogImage: image().or(z.string()).optional(),
      canonicalURL: z.string().url().optional(),
    }),
});

const categories = defineCollection({
  loader: glob({
    pattern: "**/[^_]*.{md,mdx}",
    base: "./src/content/categories",
  }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    ogImage: z.string().optional(),
    canonicalURL: z.string().url().optional(),
  }),
});

export const collections = { posts, pages, startups, categories };
