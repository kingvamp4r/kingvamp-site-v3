import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  FIXTURE_ID_MIN,
  isSafeUrl,
  isValidIsoDate,
  parseArchiveNumericId,
  RETIRED_PLACEHOLDER_SLUGS,
} from './lib/archive-contracts.mjs';

const isoDateString = z
  .string()
  .refine((val) => isValidIsoDate(val), 'Date must be a valid YYYY-MM-DD calendar date');

const safeUrlString = z
  .string()
  .refine((val) => isSafeUrl(val), 'URL must be a safe single-slash relative path or http(s) URL');

const safeAssetUrlString = z
  .string()
  .refine((val) => isSafeUrl(val, { kind: 'asset' }), 'Asset path must be a safe public/ asset or http(s) URL');

const safeHttpUrlString = z
  .string()
  .refine((val) => isSafeUrl(val, { kind: 'http' }), 'Repository URL must be a valid http(s) URL');

const MEANINGLESS_ALT_REGEX =
  /^(image|img|photo|picture|cover|placeholder|thumbnail|screenshot|graphic|diagram|图|图片|照片|封面|插图|示意图|占位|占位图|todo)$/i;

const baseFields = {
  archiveId: z.string().regex(/^[NP]-\d{4,}$/, 'archiveId must match N-0001 or P-0001 format'),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase kebab-case')
    .refine((val) => !RETIRED_PLACEHOLDER_SLUGS.has(val), 'slug uses a retired placeholder slug'),
  aliases: z
    .array(
      z
        .string()
        .min(1)
        .refine((val) => !/\s|\//.test(val) && !RETIRED_PLACEHOLDER_SLUGS.has(val), 'invalid alias')
    )
    .default([]),
  title: z.string().min(1),
  summary: z.string().min(1),
  lang: z.enum(['zh-CN', 'en']).default('zh-CN'),
  publishedAt: isoDateString,
  updatedAt: isoDateString.optional(),
  category: z.enum(['mathematics', 'computing', 'architecture', 'research', 'tools']),
  tags: z.array(z.string().min(1)).default([]),
  visibility: z.enum(['public', 'draft']).default('draft'),
  featured: z.boolean().default(false),
  featuredOrder: z.number().int().positive().optional(),
  fixture: z.boolean().default(false),
  relatedIds: z.array(z.string().min(1)).default([]),
  cover: z
    .object({
      src: safeAssetUrlString.optional(),
      alt: z
        .string()
        .min(1)
        .refine((val) => !MEANINGLESS_ALT_REGEX.test(val.trim()), 'cover.alt must be descriptive'),
      aspect: z.enum(['landscape', 'portrait']).default('landscape'),
      width: z.number().int().positive().optional(),
      height: z.number().int().positive().optional(),
      fixturePlate: z.enum(['landscape-grid', 'portrait-arch']).optional(),
    })
    .refine(
      (cov) => {
        if (cov.width === undefined || cov.height === undefined) return true;
        return cov.aspect === 'landscape' ? cov.width >= cov.height : cov.height >= cov.width;
      },
      { message: 'cover dimensions must match cover.aspect orientation' }
    )
    .optional(),
};

function validateEntryContracts<
  T extends {
    archiveId: string;
    publishedAt: string;
    updatedAt?: string;
    fixture: boolean;
    cover?: {
      src?: string;
      width?: number;
      height?: number;
      fixturePlate?: string;
    };
  },
>(data: T, ctx: z.RefinementCtx) {
  if (data.updatedAt && data.updatedAt < data.publishedAt) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'updatedAt cannot be earlier than publishedAt',
      path: ['updatedAt'],
    });
  }

  const numId = parseArchiveNumericId(data.archiveId);
  if (numId !== null) {
    if (data.fixture && numId < FIXTURE_ID_MIN) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Dev fixture archiveId must be >= ${FIXTURE_ID_MIN} (reserved fixture band)`,
        path: ['archiveId'],
      });
    } else if (!data.fixture && numId >= FIXTURE_ID_MIN) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Production archiveId must be < ${FIXTURE_ID_MIN} (${FIXTURE_ID_MIN}+ reserved for fixtures)`,
        path: ['archiveId'],
      });
    }
  }

  if (data.cover) {
    if (!data.fixture && data.cover.fixturePlate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Production entries cannot use cover.fixturePlate',
        path: ['cover', 'fixturePlate'],
      });
    }
    if (!data.fixture && !data.cover.src) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Production cover requires cover.src',
        path: ['cover', 'src'],
      });
    }
    if (!data.fixture && data.cover.src && (!data.cover.width || !data.cover.height)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Production cover.src requires explicit width and height',
        path: ['cover'],
      });
    }
  }
}

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z
    .object({
      ...baseFields,
      archiveId: z.string().regex(/^N-\d{4,}$/, 'Notes archiveId must use prefix N-'),
      series: z.string().min(1).optional(),
      course: z.string().min(1).optional(),
      chapter: z.number().int().positive().optional(),
      chapterTitle: z.string().min(1).optional(),
      order: z.number().int().positive().optional(),
      formula: z.string().optional(),
      pdfUrl: safeAssetUrlString.optional(),
    })
    .superRefine(validateEntryContracts),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z
    .object({
      ...baseFields,
      archiveId: z.string().regex(/^P-\d{4,}$/, 'Projects archiveId must use prefix P-'),
      status: z.enum(['active', 'experimental', 'maintenance', 'archived']).default('active'),
      stack: z.array(z.string().min(1)).default([]),
      repoUrl: safeHttpUrlString.optional(),
      demoUrl: safeUrlString.optional(),
    })
    .superRefine(validateEntryContracts),
});

export const collections = { notes, projects };
