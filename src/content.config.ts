import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * Projects shown on /work.html.
 * - With MDX body  → gets a case-study page at /pages/<slug>.html
 * - With `external` → card links straight to the live site
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      /** Longer title for the case-study page, if different. */
      pageTitle: z.string().optional(),
      teaser: z.string(),
      order: z.number(),
      date: z.string().optional(),
      cover: image(),
      coverAlt: z.string().default(''),
      /** Banner on the case-study page; defaults to `cover`. */
      banner: image().optional(),
      tools: z.array(z.string()).default([]),
      external: z.object({ href: z.url(), label: z.string().default('Zur live Seite') }).optional(),
      document: z.object({ href: z.string(), label: z.string().default('Zum Manuskript') }).optional(),
      draft: z.boolean().default(false),
    }),
});

export const collections = { projects };
