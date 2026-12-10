import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    id: z.string(),
    title: z.string(),
    zhTitle: z.string(),
    date: z.string(),
    category: z.enum(['Mathematics', 'Infrastructure', 'Computing']),
    readingTime: z.string(),
    excerpt: z.string(),
    formula: z.string().optional(),
    featured: z.boolean().default(false),
  }),
});

export const collections = { notes };
