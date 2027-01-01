import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const yearMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

// Title, description and body text of each top-level page.
// The file name is the URL: about.md -> /about/, index.md -> /
const pages = defineCollection({
  loader: glob({ base: "./src/content/pages", pattern: "*.md" }),
  schema: z.object({
    description: z.string(),
    title: z.string(),
  }),
});

const thoughts = defineCollection({
  loader: glob({ base: "./src/content/thoughts", pattern: "**/[^_]*.md" }),
  schema: z.object({
    date: z.coerce.date(),
    excerpt: z.string(),
    title: z.string(),
    updatedDate: z.coerce.date().optional(),
  }),
});

const works = defineCollection({
  loader: glob({ base: "./src/content/works", pattern: "**/[^_]*.md" }),
  schema: ({ image }) =>
    z.object({
      cover: image().optional(),
      endDate: z.coerce.date().optional(),
      excerpt: z.string(),
      keywords: z.string().array(),
      startDate: z.coerce.date(),
      title: z.string(),
    }),
});

// One file per year. `id` is the title of the talk.
const talks = defineCollection({
  loader: glob({ base: "./src/content/talks", pattern: "[^_]*.json" }),
  schema: z.array(
    z.object({
      date: z.coerce.date(),
      id: z.string(),
      url: z.url().optional(),
    }),
  ),
});

// A single file, career.json. Arrays keep the order they are written in.
const career = defineCollection({
  loader: glob({ base: "./src/content/career", pattern: "career.json" }),
  schema: z.object({
    affiliations: z.array(
      z.object({
        company: z.string(),
        // "primary" is the main employer, "concurrent" is 兼務 within the
        // group, "external" is a role outside it
        kind: z.enum(["primary", "concurrent", "external"]),
        role: z.string().optional(),
        url: z.url().optional(),
      }),
    ),
    history: z.array(z.object({ date: yearMonth, event: z.string() })),
    skills: z.array(
      z.object({ category: z.string(), items: z.array(z.string()) }),
    ),
  }),
});

export const collections = { career, pages, talks, thoughts, works };
